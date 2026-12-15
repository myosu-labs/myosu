package myosu.auth

import org.slf4j.LoggerFactory
import org.springframework.beans.factory.annotation.Value
import org.springframework.stereotype.Component
import java.util.concurrent.ConcurrentHashMap

interface PasswordResetDelivery {
    fun deliver(
        email: String,
        token: String,
    )
}

@Component
class PasswordResetMailbox(
    @Value("\${myosu.auth.capture-reset-token:false}") private val capture: Boolean,
    @Value("\${myosu.auth.log-reset-token:false}") private val logToken: Boolean,
) : PasswordResetDelivery {
    private val log = LoggerFactory.getLogger(PasswordResetMailbox::class.java)
    private val tokens = ConcurrentHashMap<String, String>()

    override fun deliver(
        email: String,
        token: String,
    ) {
        if (capture) tokens[email] = token
        if (logToken) {
            log.info("password reset token for {}: {}", email, token)
        } else {
            log.info("password reset requested for {}", email)
        }
    }

    fun take(email: String): String? = tokens.remove(email)
}
