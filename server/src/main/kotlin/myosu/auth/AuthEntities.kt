package myosu.auth

import jakarta.persistence.Column
import jakarta.persistence.Embeddable
import jakarta.persistence.EmbeddedId
import jakarta.persistence.Entity
import jakarta.persistence.Id
import jakarta.persistence.Table
import org.springframework.data.jpa.repository.JpaRepository
import org.springframework.data.jpa.repository.Modifying
import org.springframework.data.jpa.repository.Query
import java.io.Serializable
import java.math.BigDecimal
import java.time.OffsetDateTime
import java.util.Objects
import java.util.UUID

@Entity
@Table(name = "users")
class UserAccount(
    @Id
    val id: UUID = UUID.randomUUID(),
    @Column(name = "email", nullable = false)
    var email: String,
    @Column(name = "display_name")
    var displayName: String?,
    @Column(name = "status", nullable = false)
    var status: String,
    @Column(name = "created_at", nullable = false)
    var createdAt: OffsetDateTime,
    @Column(name = "updated_at", nullable = false)
    var updatedAt: OffsetDateTime,
)

interface UserRepository : JpaRepository<UserAccount, UUID> {
    fun findByEmail(email: String): UserAccount?
}

@Entity
@Table(name = "auth_identities")
class AuthIdentity(
    @Id
    val id: UUID = UUID.randomUUID(),
    @Column(name = "user_id", nullable = false)
    val userId: UUID,
    @Column(name = "provider", nullable = false)
    val provider: String,
    @Column(name = "provider_subject", nullable = false)
    val providerSubject: String,
    @Column(name = "password_hash")
    var passwordHash: String?,
    @Column(name = "created_at", nullable = false)
    val createdAt: OffsetDateTime,
)

interface AuthIdentityRepository : JpaRepository<AuthIdentity, UUID> {
    fun findByProviderAndProviderSubject(
        provider: String,
        providerSubject: String,
    ): AuthIdentity?
}

@Entity
@Table(name = "refresh_tokens")
class RefreshToken(
    @Id
    val id: UUID = UUID.randomUUID(),
    @Column(name = "user_id", nullable = false)
    val userId: UUID,
    @Column(name = "token_hash", nullable = false)
    val tokenHash: String,
    @Column(name = "expires_at", nullable = false)
    val expiresAt: OffsetDateTime,
    @Column(name = "revoked_at")
    var revokedAt: OffsetDateTime?,
    @Column(name = "created_at", nullable = false)
    val createdAt: OffsetDateTime,
)

interface RefreshTokenRepository : JpaRepository<RefreshToken, UUID> {
    fun findByTokenHash(tokenHash: String): RefreshToken?

    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("update RefreshToken t set t.revokedAt = :now where t.userId = :userId and t.revokedAt is null")
    fun revokeActive(
        userId: UUID,
        now: OffsetDateTime,
    ): Int
}

@Entity
@Table(name = "password_reset_tokens")
class PasswordResetToken(
    @Id
    val id: UUID = UUID.randomUUID(),
    @Column(name = "user_id", nullable = false)
    val userId: UUID,
    @Column(name = "token_hash", nullable = false)
    val tokenHash: String,
    @Column(name = "expires_at", nullable = false)
    val expiresAt: OffsetDateTime,
    @Column(name = "used_at")
    var usedAt: OffsetDateTime?,
    @Column(name = "created_at", nullable = false)
    val createdAt: OffsetDateTime,
)

interface PasswordResetTokenRepository : JpaRepository<PasswordResetToken, UUID> {
    fun findByTokenHash(tokenHash: String): PasswordResetToken?

    fun findByUserIdAndUsedAtIsNull(userId: UUID): List<PasswordResetToken>
}

@Entity
@Table(name = "user_profiles")
class UserProfile(
    @Id
    @Column(name = "user_id")
    val userId: UUID,
    @Column(name = "investment_style")
    var investmentStyle: String?,
    @Column(name = "onboarded_at")
    var onboardedAt: OffsetDateTime?,
)

interface UserProfileRepository : JpaRepository<UserProfile, UUID>

@Embeddable
class UserThemeKey(
    @Column(name = "user_id", nullable = false)
    var userId: UUID = UUID(0, 0),
    @Column(name = "theme_id", nullable = false)
    var themeId: UUID = UUID(0, 0),
) : Serializable {
    override fun equals(other: Any?): Boolean = other is UserThemeKey && userId == other.userId && themeId == other.themeId

    override fun hashCode(): Int = Objects.hash(userId, themeId)
}

@Entity
@Table(name = "user_theme_interests")
class UserThemeInterest(
    @EmbeddedId
    val id: UserThemeKey,
    @Column(name = "created_at", nullable = false)
    val createdAt: OffsetDateTime,
)

interface UserThemeInterestRepository : JpaRepository<UserThemeInterest, UserThemeKey> {
    fun findByIdUserId(userId: UUID): List<UserThemeInterest>

    fun deleteByIdUserId(userId: UUID)
}

@Entity
@Table(name = "watchlists")
class Watchlist(
    @Id
    val id: UUID = UUID.randomUUID(),
    @Column(name = "user_id", nullable = false)
    val userId: UUID,
    @Column(name = "name", nullable = false)
    var name: String,
    @Column(name = "is_primary", nullable = false)
    var primaryList: Boolean,
    @Column(name = "created_at", nullable = false)
    val createdAt: OffsetDateTime,
)

interface WatchlistRepository : JpaRepository<Watchlist, UUID> {
    fun findByUserIdOrderByCreatedAtAsc(userId: UUID): List<Watchlist>

    fun findByUserIdAndPrimaryListTrue(userId: UUID): Watchlist?
}

@Embeddable
class WatchlistItemKey(
    @Column(name = "watchlist_id", nullable = false)
    var watchlistId: UUID = UUID(0, 0),
    @Column(name = "stock_id", nullable = false)
    var stockId: UUID = UUID(0, 0),
) : Serializable {
    override fun equals(other: Any?): Boolean = other is WatchlistItemKey && watchlistId == other.watchlistId && stockId == other.stockId

    override fun hashCode(): Int = Objects.hash(watchlistId, stockId)
}

@Entity
@Table(name = "watchlist_items")
class WatchlistItem(
    @EmbeddedId
    val id: WatchlistItemKey,
    @Column(name = "position", nullable = false)
    var position: Int,
    @Column(name = "created_at", nullable = false)
    val createdAt: OffsetDateTime,
)

interface WatchlistItemRepository : JpaRepository<WatchlistItem, WatchlistItemKey> {
    fun findByIdWatchlistIdOrderByPositionAsc(watchlistId: UUID): List<WatchlistItem>

    fun findByIdWatchlistIdAndIdStockId(
        watchlistId: UUID,
        stockId: UUID,
    ): WatchlistItem?
}

@Entity
@Table(name = "mock_accounts")
class MockAccount(
    @Id
    val id: UUID = UUID.randomUUID(),
    @Column(name = "user_id", nullable = false)
    val userId: UUID,
    @Column(name = "currency", nullable = false)
    val currency: String,
    @Column(name = "cash_balance", nullable = false, precision = 19, scale = 4)
    var cashBalance: BigDecimal,
    @Column(name = "created_at", nullable = false)
    val createdAt: OffsetDateTime,
    @Column(name = "updated_at", nullable = false)
    var updatedAt: OffsetDateTime,
)

interface MockAccountRepository : JpaRepository<MockAccount, UUID> {
    fun findByUserId(userId: UUID): MockAccount?
}

@Entity
@Table(name = "mock_cash_entries")
class MockCashEntry(
    @Id
    val id: UUID = UUID.randomUUID(),
    @Column(name = "account_id", nullable = false)
    val accountId: UUID,
    @Column(name = "order_id")
    val orderId: UUID?,
    @Column(name = "fill_id")
    val fillId: UUID?,
    @Column(name = "amount", nullable = false, precision = 19, scale = 4)
    val amount: BigDecimal,
    @Column(name = "balance_after", nullable = false, precision = 19, scale = 4)
    val balanceAfter: BigDecimal,
    @Column(name = "reason", nullable = false)
    val reason: String,
    @Column(name = "created_at", nullable = false)
    val createdAt: OffsetDateTime,
)

interface MockCashEntryRepository : JpaRepository<MockCashEntry, UUID> {
    fun countByAccountId(accountId: UUID): Long
}
