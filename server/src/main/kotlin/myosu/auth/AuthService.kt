package myosu.auth

import myosu.api.MeBody
import myosu.api.OnboardingRequest
import myosu.api.SessionBody
import myosu.common.ApiException
import myosu.common.randomToken
import myosu.common.sha256
import myosu.security.JwtService
import org.springframework.beans.factory.annotation.Value
import org.springframework.security.crypto.password.PasswordEncoder
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import java.math.BigDecimal
import java.time.Clock
import java.time.OffsetDateTime
import java.util.UUID

interface ThemeCatalog {
    fun activeIds(ids: Set<UUID>): Set<UUID>
}

@Service
class AuthService(
    private val users: UserRepository,
    private val identities: AuthIdentityRepository,
    private val refreshTokens: RefreshTokenRepository,
    private val resetTokens: PasswordResetTokenRepository,
    private val profiles: UserProfileRepository,
    private val interests: UserThemeInterestRepository,
    private val watchlists: WatchlistRepository,
    private val accounts: MockAccountRepository,
    private val cashEntries: MockCashEntryRepository,
    private val themes: ThemeCatalog,
    private val encoder: PasswordEncoder,
    private val jwt: JwtService,
    private val delivery: PasswordResetDelivery,
    private val clock: Clock,
    @Value("\${myosu.auth.access-ttl-seconds}") private val accessTtlSeconds: Long,
    @Value("\${myosu.auth.refresh-ttl-days}") private val refreshTtlDays: Long,
    @Value("\${myosu.auth.reset-ttl-minutes}") private val resetTtlMinutes: Long,
    @Value("\${myosu.mock-account.opening-cash}") openingCash: String,
) {
    private val openingCash = BigDecimal(openingCash)
    private val dummyHash = encoder.encode("not-a-user-password")

    @Transactional
    fun signup(
        email: String,
        password: String,
        displayName: String?,
    ): SessionBody {
        val normalized = normalizeEmail(email)
        requirePassword(password)
        if (users.findByEmail(normalized) != null) {
            throw ApiException.conflict("이미 가입한 이메일입니다.")
        }
        val now = now()
        val user =
            users.save(
                UserAccount(
                    email = normalized,
                    displayName = normalizeDisplayName(displayName),
                    status = "active",
                    createdAt = now,
                    updatedAt = now,
                ),
            )
        identities.save(
            AuthIdentity(
                userId = user.id,
                provider = "email",
                providerSubject = normalized,
                passwordHash = encoder.encode(password),
                createdAt = now,
            ),
        )
        watchlists.save(
            Watchlist(
                userId = user.id,
                name = "관심종목",
                primaryList = true,
                createdAt = now,
            ),
        )
        return issue(user.id, now)
    }

    @Transactional
    fun login(
        email: String,
        password: String,
    ): SessionBody {
        val normalized = normalizeEmail(email)
        val identity = identities.findByProviderAndProviderSubject("email", normalized)
        val hash = identity?.passwordHash ?: dummyHash
        if (identity == null || !encoder.matches(password, hash)) {
            throw ApiException.unauthorized("이메일 또는 비밀번호가 올바르지 않습니다.")
        }
        val user = users.findById(identity.userId).orElseThrow { ApiException.unauthorized("이메일 또는 비밀번호가 올바르지 않습니다.") }
        if (user.status != "active") throw ApiException.forbidden()
        return issue(user.id, now())
    }

    @Transactional
    fun refresh(rawToken: String): SessionBody {
        if (rawToken.isBlank()) throw ApiException.unauthorized("세션이 유효하지 않습니다.")
        val row = refreshTokens.findByTokenHash(sha256(rawToken)) ?: throw ApiException.unauthorized("세션이 유효하지 않습니다.")
        val now = now()
        if (row.revokedAt != null || !row.expiresAt.isAfter(now)) {
            throw ApiException.unauthorized("세션이 유효하지 않습니다.")
        }
        val user = users.findById(row.userId).orElseThrow { ApiException.unauthorized("세션이 유효하지 않습니다.") }
        if (user.status != "active") throw ApiException.forbidden()
        row.revokedAt = now
        return issue(user.id, now)
    }

    @Transactional
    fun logout(sessionId: UUID) {
        val row = refreshTokens.findById(sessionId).orElseThrow { ApiException.unauthorized() }
        if (row.revokedAt != null) throw ApiException.unauthorized("이미 로그아웃한 세션입니다.")
        row.revokedAt = now()
    }

    @Transactional
    fun requestPasswordReset(email: String) {
        val normalized =
            try {
                normalizeEmail(email)
            } catch (_: ApiException) {
                throw ApiException.validation("이메일이 올바르지 않습니다.")
            }
        val user = users.findByEmail(normalized) ?: return
        val raw = randomToken()
        val now = now()
        resetTokens.save(
            PasswordResetToken(
                userId = user.id,
                tokenHash = sha256(raw),
                expiresAt = now.plusMinutes(resetTtlMinutes),
                usedAt = null,
                createdAt = now,
            ),
        )
        delivery.deliver(normalized, raw)
    }

    @Transactional
    fun confirmPasswordReset(
        token: String,
        password: String,
    ) {
        requirePassword(password)
        if (token.length < 20) throw ApiException.validation("재설정 링크가 유효하지 않습니다.")
        val row = resetTokens.findByTokenHash(sha256(token)) ?: throw ApiException.validation("재설정 링크가 유효하지 않습니다.")
        val now = now()
        if (row.usedAt != null || !row.expiresAt.isAfter(now)) {
            throw ApiException.validation("재설정 링크가 유효하지 않습니다.")
        }
        val identity =
            identities.findByProviderAndProviderSubject(
                "email",
                users.findById(row.userId).orElseThrow { ApiException.validation("재설정 링크가 유효하지 않습니다.") }.email,
            ) ?: throw ApiException.validation("재설정 링크가 유효하지 않습니다.")
        identity.passwordHash = encoder.encode(password)
        resetTokens.findByUserIdAndUsedAtIsNull(row.userId).forEach { it.usedAt = now }
        refreshTokens.revokeActive(row.userId, now)
        val user = users.findById(row.userId).orElseThrow { ApiException.validation("재설정 링크가 유효하지 않습니다.") }
        user.updatedAt = now
    }

    @Transactional(readOnly = true)
    fun me(userId: UUID): MeBody {
        val user = users.findById(userId).orElseThrow { ApiException.unauthorized() }
        val profile = profiles.findById(userId).orElse(null)
        val themeIds = interests.findByIdUserId(userId).map { it.id.themeId }
        return MeBody(
            id = user.id,
            email = user.email,
            displayName = user.displayName,
            onboarded = profile?.onboardedAt != null,
            investmentStyle = profile?.investmentStyle,
            themeIds = themeIds,
        )
    }

    @Transactional
    fun onboard(
        userId: UUID,
        request: OnboardingRequest,
    ): MeBody {
        val requested = request.themeIds.toSet()
        val active = themes.activeIds(requested)
        if (active.size != requested.size) throw ApiException.validation("관심 테마를 찾을 수 없습니다.")
        val style = normalizeStyle(request.investmentStyle)
        val now = now()
        val profile = profiles.findById(userId).orElse(null)
        if (profile == null) {
            profiles.save(UserProfile(userId = userId, investmentStyle = style, onboardedAt = now))
        } else {
            profile.investmentStyle = style
            profile.onboardedAt = profile.onboardedAt ?: now
        }
        interests.deleteAll(interests.findByIdUserId(userId))
        interests.flush()
        requested.forEach { themeId ->
            interests.save(UserThemeInterest(UserThemeKey(userId, themeId), now))
        }
        openMockAccount(userId, now)
        return me(userId)
    }

    private fun openMockAccount(
        userId: UUID,
        now: OffsetDateTime,
    ) {
        if (accounts.findByUserId(userId) != null) return
        val account =
            accounts.save(
                MockAccount(
                    userId = userId,
                    currency = "KRW",
                    cashBalance = openingCash,
                    createdAt = now,
                    updatedAt = now,
                ),
            )
        cashEntries.save(
            MockCashEntry(
                accountId = account.id,
                orderId = null,
                fillId = null,
                amount = openingCash,
                balanceAfter = openingCash,
                reason = "opening",
                createdAt = now,
            ),
        )
    }

    private fun issue(
        userId: UUID,
        now: OffsetDateTime,
    ): SessionBody {
        val raw = randomToken()
        val row =
            refreshTokens.save(
                RefreshToken(
                    userId = userId,
                    tokenHash = sha256(raw),
                    expiresAt = now.plusDays(refreshTtlDays),
                    revokedAt = null,
                    createdAt = now,
                ),
            )
        return SessionBody(
            accessToken = jwt.accessToken(userId, row.id, accessTtlSeconds),
            refreshToken = raw,
            expiresIn = accessTtlSeconds,
            sessionId = row.id,
        )
    }

    private fun now(): OffsetDateTime = OffsetDateTime.now(clock)

    private fun normalizeEmail(raw: String): String {
        val email = raw.trim().lowercase()
        if (!EMAIL.matches(email)) throw ApiException.validation("이메일이 올바르지 않습니다.")
        return email
    }

    private fun requirePassword(password: String) {
        if (password.length < 8 || password.toByteArray(Charsets.UTF_8).size > 72) {
            throw ApiException.validation("비밀번호는 8자 이상이어야 합니다.")
        }
    }

    private fun normalizeDisplayName(raw: String?): String? {
        val name = raw?.trim().orEmpty()
        if (name.isEmpty()) return null
        if (name.length > 40) throw ApiException.validation("이름은 40자 이하입니다.")
        return name
    }

    private fun normalizeStyle(raw: String?): String? {
        val style = raw?.trim().orEmpty()
        if (style.isEmpty()) return null
        if (style.length > 40) throw ApiException.validation("투자 성향은 40자 이하입니다.")
        return style
    }

    companion object {
        private val EMAIL = Regex("^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$")
    }
}
