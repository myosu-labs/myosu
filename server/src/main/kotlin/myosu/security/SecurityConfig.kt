package myosu.security

import jakarta.servlet.FilterChain
import jakarta.servlet.http.HttpServletRequest
import jakarta.servlet.http.HttpServletResponse
import myosu.auth.UserRepository
import myosu.common.ApiException
import myosu.common.writeApi
import org.springframework.context.annotation.Bean
import org.springframework.context.annotation.Configuration
import org.springframework.http.HttpMethod
import org.springframework.http.HttpStatus
import org.springframework.security.config.annotation.web.builders.HttpSecurity
import org.springframework.security.config.http.SessionCreationPolicy
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder
import org.springframework.security.crypto.password.PasswordEncoder
import org.springframework.security.web.SecurityFilterChain
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter
import org.springframework.web.cors.CorsConfiguration
import org.springframework.web.cors.CorsConfigurationSource
import org.springframework.web.cors.UrlBasedCorsConfigurationSource
import org.springframework.web.filter.OncePerRequestFilter

@Configuration
class SecurityConfig {
    @Bean
    fun passwordEncoder(): PasswordEncoder = BCryptPasswordEncoder()

    @Bean
    fun corsConfigurationSource(): CorsConfigurationSource {
        val config = CorsConfiguration()
        config.allowedOriginPatterns = listOf("http://localhost:*", "http://127.0.0.1:*")
        config.allowedMethods = listOf("GET", "POST", "PUT", "DELETE", "OPTIONS")
        config.allowedHeaders = listOf("*")
        val source = UrlBasedCorsConfigurationSource()
        source.registerCorsConfiguration("/**", config)
        return source
    }

    @Bean
    fun filterChain(
        http: HttpSecurity,
        jwt: JwtService,
        users: UserRepository,
    ): SecurityFilterChain {
        http
            .csrf { it.disable() }
            .cors { }
            .sessionManagement { it.sessionCreationPolicy(SessionCreationPolicy.STATELESS) }
            .authorizeHttpRequests {
                it
                    .requestMatchers(
                        HttpMethod.POST,
                        "/v1/auth/signups",
                        "/v1/auth/sessions",
                        "/v1/auth/sessions/refresh",
                        "/v1/auth/password-resets",
                        "/v1/auth/password-resets/confirm",
                    ).permitAll()
                it.requestMatchers(HttpMethod.OPTIONS, "/**").permitAll()
                it.anyRequest().authenticated()
            }.exceptionHandling {
                it.authenticationEntryPoint { _, response, _ ->
                    response.writeApi(HttpStatus.UNAUTHORIZED, "unauthenticated", "로그인이 필요합니다.")
                }
                it.accessDeniedHandler { _, response, _ ->
                    response.writeApi(HttpStatus.FORBIDDEN, "forbidden", "정지된 계정입니다.")
                }
            }.addFilterBefore(JwtAuthFilter(jwt, users), UsernamePasswordAuthenticationFilter::class.java)
        return http.build()
    }
}

class JwtAuthFilter(
    private val jwt: JwtService,
    private val users: UserRepository,
) : OncePerRequestFilter() {
    override fun doFilterInternal(
        request: HttpServletRequest,
        response: HttpServletResponse,
        chain: FilterChain,
    ) {
        val header = request.getHeader("Authorization")
        if (header == null || !header.startsWith("Bearer ")) {
            chain.doFilter(request, response)
            return
        }
        val principal =
            try {
                jwt.parse(header.removePrefix("Bearer ").trim())
            } catch (_: ApiException) {
                response.writeApi(HttpStatus.UNAUTHORIZED, "unauthenticated", "로그인이 필요합니다.")
                return
            }
        val user = users.findById(principal.userId).orElse(null)
        if (user == null) {
            response.writeApi(HttpStatus.UNAUTHORIZED, "unauthenticated", "로그인이 필요합니다.")
            return
        }
        if (user.status != "active") {
            response.writeApi(HttpStatus.FORBIDDEN, "forbidden", "정지된 계정입니다.")
            return
        }
        val authentication =
            org.springframework.security.authentication.UsernamePasswordAuthenticationToken(
                principal,
                null,
                emptyList(),
            )
        org.springframework.security.core.context.SecurityContextHolder
            .getContext()
            .authentication = authentication
        chain.doFilter(request, response)
    }
}
