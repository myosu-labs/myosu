package myosu.security

import com.nimbusds.jose.JWSAlgorithm
import com.nimbusds.jose.JWSHeader
import com.nimbusds.jose.crypto.MACSigner
import com.nimbusds.jose.crypto.MACVerifier
import com.nimbusds.jwt.JWTClaimsSet
import com.nimbusds.jwt.SignedJWT
import myosu.common.ApiException
import org.springframework.beans.factory.annotation.Value
import org.springframework.stereotype.Component
import java.time.Clock
import java.util.Date
import java.util.UUID

data class AuthPrincipal(
    val userId: UUID,
    val sessionId: UUID,
)

@Component
class JwtService(
    @Value("\${myosu.auth.jwt-secret}") secret: String,
    private val clock: Clock,
) {
    private val key = secret.toByteArray(Charsets.UTF_8)
    private val signer = MACSigner(key)
    private val verifier = MACVerifier(key)

    init {
        require(key.size >= 32) { "JWT_SECRET must be at least 32 bytes" }
    }

    fun accessToken(
        userId: UUID,
        sessionId: UUID,
        ttlSeconds: Long,
    ): String {
        val issued = clock.instant()
        val claims =
            JWTClaimsSet
                .Builder()
                .subject(userId.toString())
                .jwtID(UUID.randomUUID().toString())
                .claim("sid", sessionId.toString())
                .issueTime(Date.from(issued))
                .expirationTime(Date.from(issued.plusSeconds(ttlSeconds)))
                .build()
        val jwt = SignedJWT(JWSHeader.Builder(JWSAlgorithm.HS256).build(), claims)
        jwt.sign(signer)
        return jwt.serialize()
    }

    fun parse(token: String): AuthPrincipal {
        val jwt =
            try {
                SignedJWT.parse(token)
            } catch (_: Exception) {
                throw ApiException.unauthorized()
            }
        if (!jwt.verify(verifier)) throw ApiException.unauthorized()
        val claims = jwt.jwtClaimsSet
        val expires = claims.expirationTime?.toInstant()
        if (expires == null || !expires.isAfter(clock.instant())) throw ApiException.unauthorized()
        if (claims.issueTime == null || claims.jwtid.isNullOrBlank()) throw ApiException.unauthorized()
        val session = claims.getStringClaim("sid") ?: throw ApiException.unauthorized()
        val user = claims.subject ?: throw ApiException.unauthorized()
        return try {
            AuthPrincipal(UUID.fromString(user), UUID.fromString(session))
        } catch (_: IllegalArgumentException) {
            throw ApiException.unauthorized()
        }
    }
}

@Component
class ClockConfig {
    @org.springframework.context.annotation.Bean
    fun clock(): Clock = Clock.systemUTC()
}
