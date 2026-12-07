package myosu.snapshot

import org.jooq.DSLContext
import org.jooq.impl.DSL
import org.springframework.stereotype.Component
import org.springframework.transaction.annotation.Transactional
import java.time.LocalDate
import java.time.OffsetDateTime
import java.time.ZoneOffset

class SnapshotNotReady(
    message: String,
) : RuntimeException(message)

@Component
class PublishPointerStore(
    private val dsl: DSLContext,
) {
    fun current(): PublishedSnapshot {
        val row =
            dsl
                .select(
                    DSL.field("as_of_date", LocalDate::class.java),
                    DSL.field("snapshot_version", Int::class.java),
                ).from(DSL.table("published_pointer"))
                .where(DSL.field("id").eq(1))
                .fetchOne()
                ?: error("공개 포인터가 없습니다.")
        return PublishedSnapshot(row.value1(), row.value2())
    }

    @Transactional
    fun begin(asOf: LocalDate): Int {
        val version =
            dsl
                .select(DSL.coalesce(DSL.max(DSL.field("snapshot_version", Int::class.java)), 0))
                .from(DSL.table("snapshot_generations"))
                .where(DSL.field("as_of_date", LocalDate::class.java).eq(asOf))
                .fetchOne(0, Int::class.java) ?: 0
        val next = version + 1
        dsl
            .insertInto(DSL.table("snapshot_generations"))
            .set(DSL.field("as_of_date"), asOf)
            .set(DSL.field("snapshot_version"), next)
            .set(DSL.field("status"), "building")
            .set(DSL.field("corrected"), false)
            .set(DSL.field("created_at"), OffsetDateTime.now(ZoneOffset.UTC))
            .execute()
        return next
    }

    @Transactional
    fun mark(
        asOf: LocalDate,
        version: Int,
        step: String,
        status: String,
        attempts: Int,
        failureClass: String? = null,
        detail: String? = null,
    ) {
        dsl
            .insertInto(DSL.table("batch_step_results"))
            .set(DSL.field("as_of_date"), asOf)
            .set(DSL.field("snapshot_version"), version)
            .set(DSL.field("step"), step)
            .set(DSL.field("status"), status)
            .set(DSL.field("attempts"), attempts)
            .set(DSL.field("failure_class"), failureClass)
            .set(DSL.field("detail"), detail)
            .set(DSL.field("updated_at"), OffsetDateTime.now(ZoneOffset.UTC))
            .onConflict(
                DSL.field("as_of_date"),
                DSL.field("snapshot_version"),
                DSL.field("step"),
            ).doUpdate()
            .set(DSL.field("status"), status)
            .set(DSL.field("attempts"), attempts)
            .set(DSL.field("failure_class"), failureClass)
            .set(DSL.field("detail"), detail)
            .set(DSL.field("updated_at"), OffsetDateTime.now(ZoneOffset.UTC))
            .execute()
    }

    @Transactional
    fun publish(
        asOf: LocalDate,
        version: Int,
    ) {
        val done =
            dsl
                .select(DSL.field("step", String::class.java), DSL.field("status", String::class.java))
                .from(DSL.table("batch_step_results"))
                .where(DSL.field("as_of_date", LocalDate::class.java).eq(asOf))
                .and(DSL.field("snapshot_version", Int::class.java).eq(version))
                .fetch()
                .associate { it.value1() to it.value2() }
        val missing = BatchSteps.required.filter { done[it] != "succeeded" }
        if (missing.isNotEmpty()) {
            throw SnapshotNotReady("공개하지 않습니다. 끝나지 않은 단계: ${missing.joinToString(", ")}")
        }
        val now = OffsetDateTime.now(ZoneOffset.UTC)
        dsl
            .update(DSL.table("snapshot_generations"))
            .set(DSL.field("status"), "published")
            .where(DSL.field("as_of_date", LocalDate::class.java).eq(asOf))
            .and(DSL.field("snapshot_version", Int::class.java).eq(version))
            .execute()
        dsl
            .update(DSL.table("published_pointer"))
            .set(DSL.field("as_of_date"), asOf)
            .set(DSL.field("snapshot_version"), version)
            .set(DSL.field("published_at"), now)
            .where(DSL.field("id").eq(1))
            .execute()
    }

    @Transactional
    fun ensureSeedPublished(asOf: LocalDate) {
        val pointer = current()
        if (pointer.asOfDate == asOf) return
        dsl
            .insertInto(DSL.table("snapshot_generations"))
            .set(DSL.field("as_of_date"), asOf)
            .set(DSL.field("snapshot_version"), 1)
            .set(DSL.field("status"), "published")
            .set(DSL.field("corrected"), false)
            .set(DSL.field("created_at"), OffsetDateTime.now(ZoneOffset.UTC))
            .onConflict(DSL.field("as_of_date"), DSL.field("snapshot_version"))
            .doNothing()
            .execute()
        dsl
            .update(DSL.table("published_pointer"))
            .set(DSL.field("as_of_date"), asOf)
            .set(DSL.field("snapshot_version"), 1)
            .set(DSL.field("published_at"), OffsetDateTime.now(ZoneOffset.UTC))
            .where(DSL.field("id").eq(1))
            .execute()
    }
}
