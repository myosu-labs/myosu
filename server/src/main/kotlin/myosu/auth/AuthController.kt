package myosu.auth

import myosu.api.AcceptedBody
import myosu.api.MeBody
import myosu.api.OnboardingRequest
import myosu.api.PasswordResetConfirmRequest
import myosu.api.PasswordResetRequest
import myosu.api.RefreshRequest
import myosu.api.SessionBody
import myosu.api.SessionRequest
import myosu.api.SignupRequest
import myosu.common.ApiException
import myosu.security.AuthPrincipal
import org.springframework.http.HttpStatus
import org.springframework.security.core.Authentication
import org.springframework.web.bind.annotation.DeleteMapping
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.PostMapping
import org.springframework.web.bind.annotation.PutMapping
import org.springframework.web.bind.annotation.RequestBody
import org.springframework.web.bind.annotation.ResponseStatus
import org.springframework.web.bind.annotation.RestController
import java.util.UUID

@RestController
class AuthController(
    private val auth: AuthService,
) {
    @PostMapping("/v1/auth/signups")
    @ResponseStatus(HttpStatus.CREATED)
    fun signup(
        @RequestBody body: SignupRequest,
    ): SessionBody = auth.signup(body.email, body.password, body.displayName)

    @PostMapping("/v1/auth/sessions")
    fun login(
        @RequestBody body: SessionRequest,
    ): SessionBody = auth.login(body.email, body.password)

    @PostMapping("/v1/auth/sessions/refresh")
    fun refresh(
        @RequestBody body: RefreshRequest,
    ): SessionBody = auth.refresh(body.refreshToken)

    @DeleteMapping("/v1/auth/sessions/current")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    fun logout(authentication: Authentication) {
        auth.logout(authentication.sessionId())
    }

    @PostMapping("/v1/auth/password-resets")
    @ResponseStatus(HttpStatus.ACCEPTED)
    fun requestReset(
        @RequestBody body: PasswordResetRequest,
    ): AcceptedBody {
        auth.requestPasswordReset(body.email)
        return AcceptedBody(accepted = true)
    }

    @PostMapping("/v1/auth/password-resets/confirm")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    fun confirmReset(
        @RequestBody body: PasswordResetConfirmRequest,
    ) {
        auth.confirmPasswordReset(body.token, body.password)
    }

    @GetMapping("/v1/me")
    fun me(authentication: Authentication): MeBody = auth.me(authentication.userId())

    @PutMapping("/v1/me/onboarding")
    fun onboard(
        authentication: Authentication,
        @RequestBody body: OnboardingRequest,
    ): MeBody = auth.onboard(authentication.userId(), body)
}

fun Authentication.userId(): UUID = authPrincipal().userId

fun Authentication.sessionId(): UUID = authPrincipal().sessionId

private fun Authentication.authPrincipal(): AuthPrincipal {
    val current = principal
    if (current is AuthPrincipal) return current
    throw ApiException.unauthorized()
}
