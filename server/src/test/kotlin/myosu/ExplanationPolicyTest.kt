package myosu

import myosu.snapshot.explanationAccepted
import myosu.snapshot.llmMassFailureNotice
import myosu.snapshot.llmPublishDecision
import myosu.snapshot.resolveExplanation
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test

class ExplanationPolicyTest {
    private val required = setOf("days", "net_buy")
    private val values = mapOf("days" to "3", "net_buy" to "+1,240억")
    private val fallback = "외국인이 3일 연속 순매수했어요 (+1,240억)"

    @Test
    fun `a missing placeholder or a handwritten number is rejected`() {
        assertFalse(explanationAccepted("외국인이 {net_buy} 매수했다", required))
        assertFalse(explanationAccepted("외국인이 1,240억 원어치를 사들였다", required))
        assertTrue(explanationAccepted("외국인이 {days}일 연속 {net_buy} 순매수했어요", required))
    }

    @Test
    fun `one regenerate is allowed and the template is what gets stored`() {
        val attempts = ArrayDeque(listOf("외국인이 1,240억 원을 샀다", "외국인이 {days}일 연속 {net_buy} 순매수했어요"))
        val resolved =
            resolveExplanation(required, values, fallback) {
                attempts.removeFirst()
            }
        assertEquals("외국인이 3일 연속 +1,240억 순매수했어요", resolved)

        val exhausted =
            resolveExplanation(required, values, fallback) {
                "숫자가 1,240인 문장"
            }
        assertEquals(fallback, exhausted)
    }

    @Test
    fun `a mass failure still publishes and only notifies above half`() {
        val mass = llmPublishDecision(failed = 200, total = 300)
        assertTrue(mass.publish)
        assertTrue(mass.notify)
        assertEquals("llm_mass_failure", llmMassFailureNotice(mass)?.kind)
        assertEquals(fallback, resolveExplanation(required, values, fallback) { "1,240억을 직접 쓴 문장" })
        val small = llmPublishDecision(failed = 10, total = 300)
        assertTrue(small.publish)
        assertFalse(small.notify)
    }
}
