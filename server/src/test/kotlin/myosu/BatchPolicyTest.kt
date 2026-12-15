package myosu

import myosu.snapshot.PERMANENT
import myosu.snapshot.TRANSIENT
import myosu.snapshot.classifySignal
import myosu.snapshot.runDay
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import java.time.LocalTime

class BatchPolicyTest {
    private val order = listOf("prices", "flows", "tags")

    @Test
    fun `timeouts and server errors are transient, validation is permanent`() {
        assertEquals(TRANSIENT, classifySignal(timedOut = true))
        assertEquals(TRANSIENT, classifySignal(httpStatus = 429))
        assertEquals(TRANSIENT, classifySignal(httpStatus = 503))
        assertEquals(PERMANENT, classifySignal(httpStatus = 422))
        assertEquals(PERMANENT, classifySignal(invalidPayload = true))
        assertEquals(null, classifySignal(httpStatus = 200))
    }

    @Test
    fun `three transient failures skip later stages and do not publish`() {
        val result =
            runDay(order, LocalTime.of(16, 0)) { step, _, _ ->
                if (step == "prices") TRANSIENT else null
            }
        val prices = result.steps.first { it.step == "prices" }
        assertEquals("transient_failed", prices.status)
        assertEquals(3, prices.attempts)
        assertEquals("skipped", result.steps.first { it.step == "flows" }.status)
        assertEquals(0, result.steps.first { it.step == "flows" }.attempts)
        assertEquals(listOf("retries_exhausted"), result.notices.map { it.kind })
        assertFalse(result.publish)
    }

    @Test
    fun `a permanent failure is not retried and is excluded from the rerun window`() {
        var reruns = 0
        val result =
            runDay(order, LocalTime.of(17, 10)) { step, _, rerun ->
                if (rerun) reruns += 1
                if (step == "prices") PERMANENT else null
            }
        assertEquals(1, result.steps.first { it.step == "prices" }.attempts)
        assertEquals(0, reruns)
        assertEquals("permanent_failure", result.notices.single().kind)
        assertFalse(result.publish)
    }

    @Test
    fun `the 17_00 rerun recovers the failed stage and then runs what it skipped`() {
        val result =
            runDay(order, LocalTime.of(17, 10)) { step, _, rerun ->
                if (step == "prices" && !rerun) TRANSIENT else null
            }
        assertTrue(result.steps.all { it.status == "succeeded" })
        assertEquals(4, result.steps.first { it.step == "prices" }.attempts)
        assertEquals(1, result.steps.first { it.step == "flows" }.attempts)
        assertEquals(listOf("retries_exhausted", "rerun_result", "rerun_result", "rerun_result"), result.notices.map { it.kind })
        assertTrue(result.publish)
    }

    @Test
    fun `a failed 17_00 rerun keeps the previous public snapshot`() {
        val result =
            runDay(order, LocalTime.of(17, 30)) { step, _, _ ->
                if (step == "prices") TRANSIENT else null
            }
        assertEquals("transient_failed", result.steps.first { it.step == "prices" }.status)
        assertTrue(result.notices.any { it.kind == "retries_exhausted" })
        assertTrue(result.notices.any { it.kind == "rerun_result" && it.step == "prices" })
        assertFalse(result.publish)
    }

    @Test
    fun `past 18_00 a finished run still does not publish`() {
        val result = runDay(order, LocalTime.of(18, 0)) { _, _, _ -> null }
        assertTrue(result.steps.all { it.status == "succeeded" })
        assertTrue(result.notices.isEmpty())
        assertFalse(result.publish)
    }
}
