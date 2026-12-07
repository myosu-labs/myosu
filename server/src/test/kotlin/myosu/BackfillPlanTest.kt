package myosu

import myosu.snapshot.ForeignNetBuyStreakRule
import myosu.snapshot.RuleInput
import myosu.snapshot.datesToRecalculate
import myosu.snapshot.isWeekend
import myosu.snapshot.missedDates
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import java.time.LocalDate

class BackfillPlanTest {
    @Test
    fun `weekdays fill the oldest missed dates first and stop at two`() {
        val today = LocalDate.of(2026, 12, 2)
        val missed =
            missedDates(
                listOf(LocalDate.of(2026, 11, 27), LocalDate.of(2026, 12, 1), LocalDate.of(2026, 11, 26)),
                today,
                weekend = false,
            )
        assertEquals(listOf(LocalDate.of(2026, 11, 26), LocalDate.of(2026, 11, 27)), missed)
        assertTrue(isWeekend(LocalDate.of(2026, 11, 28)))
    }

    @Test
    fun `a weekend fills every missed date`() {
        val missed =
            missedDates(
                listOf(LocalDate.of(2026, 11, 24), LocalDate.of(2026, 11, 25), LocalDate.of(2026, 11, 26)),
                LocalDate.of(2026, 11, 28),
                weekend = true,
            )
        assertEquals(3, missed.size)
    }

    @Test
    fun `recalculation covers the rule lookback and later dates`() {
        val rule = ForeignNetBuyStreakRule()
        val filled = listOf(LocalDate.of(2026, 11, 24))
        val dates = datesToRecalculate(filled, rule.lookbackDays, LocalDate.of(2026, 11, 27))
        assertEquals(LocalDate.of(2026, 11, 20), dates.first())
        assertEquals(LocalDate.of(2026, 11, 27), dates.last())
        assertEquals("큼", rule.evaluate(RuleInput(5, "+1,240억"))?.degree)
        assertNull(rule.evaluate(RuleInput(4, "+1")))
    }
}
