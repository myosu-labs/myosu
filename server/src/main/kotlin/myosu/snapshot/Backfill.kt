package myosu.snapshot

import org.jooq.DSLContext
import org.jooq.JSONB
import org.jooq.impl.DSL
import org.springframework.stereotype.Component
import java.time.DayOfWeek
import java.time.LocalDate
import java.util.UUID

fun missedDates(
    candidates: List<LocalDate>,
    today: LocalDate,
    weekend: Boolean,
    weekdayCap: Int = 2,
): List<LocalDate> {
    val ordered = candidates.filter { it.isBefore(today) }.distinct().sorted()
    return if (weekend) ordered else ordered.take(weekdayCap)
}

fun isWeekend(day: LocalDate): Boolean = day.dayOfWeek == DayOfWeek.SATURDAY || day.dayOfWeek == DayOfWeek.SUNDAY

fun datesToRecalculate(
    filled: List<LocalDate>,
    lookbackDays: Int,
    through: LocalDate,
): List<LocalDate> {
    if (filled.isEmpty() || lookbackDays < 1) return emptyList()
    val start = filled.min().minusDays((lookbackDays - 1).toLong())
    val dates = mutableListOf<LocalDate>()
    var cursor = start
    while (!cursor.isAfter(through)) {
        dates += cursor
        cursor = cursor.plusDays(1)
    }
    return dates
}

data class CorrectedTag(
    val stockId: UUID,
    val tagCode: String,
    val tradeDate: LocalDate,
    val label: String,
    val explanation: String,
    val ruleVersion: Int,
    val evidenceJson: String,
)

@Component
class BackfillService(
    private val pointer: PublishPointerStore,
    private val dsl: DSLContext,
) {
    fun apply(
        publicDate: LocalDate,
        tags: List<CorrectedTag>,
    ) {
        val version = pointer.begin(publicDate)
        dsl
            .update(DSL.table("snapshot_generations"))
            .set(DSL.field("corrected"), true)
            .where(DSL.field("as_of_date", LocalDate::class.java).eq(publicDate))
            .and(DSL.field("snapshot_version", Int::class.java).eq(version))
            .execute()
        tags.forEach { tag ->
            dsl
                .insertInto(DSL.table("snapshot_tag_facts"))
                .set(DSL.field("as_of_date"), publicDate)
                .set(DSL.field("snapshot_version"), version)
                .set(DSL.field("stock_id"), tag.stockId)
                .set(DSL.field("tag_code"), tag.tagCode)
                .set(DSL.field("trade_date"), tag.tradeDate)
                .set(DSL.field("label"), tag.label)
                .set(DSL.field("explanation"), tag.explanation)
                .set(DSL.field("rule_version"), tag.ruleVersion)
                .set(DSL.field("evidence"), JSONB.jsonb(tag.evidenceJson))
                .set(DSL.field("corrected"), true)
                .execute()
        }
        BatchSteps.required.forEach { step ->
            pointer.mark(publicDate, version, step, "succeeded", 1)
        }
        pointer.publish(publicDate, version)
    }
}
