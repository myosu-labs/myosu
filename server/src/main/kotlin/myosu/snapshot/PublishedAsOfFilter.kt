package myosu.snapshot

import jakarta.servlet.FilterChain
import jakarta.servlet.http.HttpServletRequest
import jakarta.servlet.http.HttpServletResponse
import org.springframework.core.Ordered
import org.springframework.core.annotation.Order
import org.springframework.stereotype.Component
import org.springframework.web.filter.OncePerRequestFilter

@Component
@Order(Ordered.HIGHEST_PRECEDENCE)
class PublishedAsOfFilter(
    private val pointer: PublishPointerStore,
) : OncePerRequestFilter() {
    override fun doFilterInternal(
        request: HttpServletRequest,
        response: HttpServletResponse,
        chain: FilterChain,
    ) {
        val snapshot = pointer.current()
        PublishedAsOf.bind(snapshot)
        try {
            chain.doFilter(request, response)
        } finally {
            PublishedAsOf.clear()
        }
    }
}
