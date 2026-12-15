package myosu

import myosu.market.MockMarketSeeder
import myosu.snapshot.BackfillService
import myosu.snapshot.BatchSteps
import myosu.snapshot.CorrectedTag
import myosu.snapshot.PublishPointerStore
import myosu.snapshot.SnapshotNotReady
import myosu.snapshot.SnapshotRun
import myosu.snapshot.TRANSIENT
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Assertions.assertThrows
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import org.springframework.batch.core.Job
import org.springframework.batch.core.JobParametersBuilder
import org.springframework.batch.core.launch.JobLauncher
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.beans.factory.annotation.Qualifier
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc
import org.springframework.boot.test.context.SpringBootTest
import org.springframework.http.MediaType
import org.springframework.jdbc.core.JdbcTemplate
import org.springframework.test.context.ActiveProfiles
import org.springframework.test.web.servlet.MockMvc
import org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post
import java.time.LocalDate
import java.time.LocalTime
import java.util.UUID

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class SnapshotPublishTest(
    @Autowired private val mvc: MockMvc,
    @Autowired private val jdbc: JdbcTemplate,
    @Autowired private val pointer: PublishPointerStore,
    @Autowired private val launcher: JobLauncher,
    @Autowired @Qualifier("dailySnapshotJob") private val job: Job,
    @Autowired private val runs: SnapshotRun,
    @Autowired private val backfill: BackfillService,
) {
    @Test
    fun `rows dated after the pointer stay invisible`() {
        val before = pointer.current()
        assertEquals(MockMarketSeeder.LAST, before.asOfDate)
        jdbc.update(
            """
            insert into daily_candles
                (stock_id, bucket, open, high, low, close, volume, amount, price_basis, source, ingested_at)
            select id, date '2026-12-01', 1, 1, 1, 9, 1, 1, 'raw', 'mock', now()
            from stocks where symbol = '005930'
            """.trimIndent(),
        )
        try {
            val access = token()
            val home =
                mvc
                    .perform(
                        org.springframework.test.web.servlet.request.MockMvcRequestBuilders
                            .get(
                                "/v1/home",
                            ).header("Authorization", "Bearer $access"),
                    ).andReturn()
            assertTrue(home.response.contentAsString.contains("2026-11-27T07:30"))
            assertFalse(home.response.contentAsString.contains("2026-12-01"))
            val id =
                jdbc.queryForObject(
                    "select id from stocks where symbol = '005930'",
                    UUID::class.java,
                )
            val candles =
                mvc
                    .perform(
                        org.springframework.test.web.servlet.request.MockMvcRequestBuilders
                            .get("/v1/stocks/$id/candles")
                            .param("interval", "1d")
                            .param("range", "1D")
                            .header("Authorization", "Bearer $access"),
                    ).andReturn()
            assertFalse(candles.response.contentAsString.contains("2026-12-01"))
            assertEquals(before, pointer.current())
        } finally {
            jdbc.update("delete from daily_candles where bucket = date '2026-12-01'")
        }
    }

    @Test
    fun `publish waits until every stage has succeeded`() {
        val before = pointer.current()
        val asOf = LocalDate.of(2026, 11, 28)
        try {
            val version = pointer.begin(asOf)
            pointer.mark(asOf, version, BatchSteps.PRICES, "succeeded", 1)
            assertThrows(SnapshotNotReady::class.java) { pointer.publish(asOf, version) }
            assertEquals(before, pointer.current())
            BatchSteps.required.forEach { step ->
                pointer.mark(asOf, version, step, "succeeded", 1)
            }
            pointer.publish(asOf, version)
            assertEquals(asOf, pointer.current().asOfDate)
            assertEquals(version, pointer.current().version)
        } finally {
            pointer.ensureSeedPublished(MockMarketSeeder.LAST)
        }
    }

    @Test
    fun `the batch job moves the pointer in one publish step`() {
        val asOf = LocalDate.of(2026, 11, 30)
        val params =
            JobParametersBuilder()
                .addLocalDate("asOf", asOf)
                .addLong("minuteOfDay", 16L * 60)
                .addString("runId", UUID.randomUUID().toString())
                .toJobParameters()
        val execution = launcher.run(job, params)
        try {
            assertEquals("COMPLETED", execution.exitStatus.exitCode)
            assertEquals(asOf, pointer.current().asOfDate)
            val stages =
                jdbc.queryForObject(
                    """
                    select count(*) from batch_step_results
                    where as_of_date = ? and status = 'succeeded'
                      and snapshot_version = (
                        select max(snapshot_version) from batch_step_results where as_of_date = ?
                      )
                    """.trimIndent(),
                    Int::class.java,
                    asOf,
                    asOf,
                )
            assertEquals(BatchSteps.required.size, stages)
        } finally {
            pointer.ensureSeedPublished(MockMarketSeeder.LAST)
        }
    }

    @Test
    fun `a transient collection failure keeps yesterday and writes one notice`() {
        val before = pointer.current()
        val asOf = LocalDate.of(2026, 12, 2)
        val result =
            runs.execute(asOf, LocalTime.of(16, 0)) { step, _, _ ->
                if (step == BatchSteps.PRICES) TRANSIENT else null
            }
        assertFalse(result.publish)
        assertEquals(before, pointer.current())
        val notices =
            jdbc.queryForObject(
                """
                select count(*) from operator_notices
                where as_of_date = ? and kind = 'retries_exhausted'
                  and snapshot_version = (select max(snapshot_version) from operator_notices where as_of_date = ?)
                """.trimIndent(),
                Int::class.java,
                asOf,
                asOf,
            )
        assertEquals(1, notices)
        val stored =
            jdbc.queryForObject(
                """
                select count(*) from batch_step_results
                where as_of_date = ? and step = 'prices'
                  and snapshot_version = (select max(snapshot_version) from batch_step_results where as_of_date = ?)
                """.trimIndent(),
                Int::class.java,
                asOf,
                asOf,
            )
        assertEquals(1, stored)
    }

    @Test
    fun `backfill stores a new generation and does not rewrite the published explanation`() {
        val stockId =
            jdbc.queryForObject(
                "select id from stocks where symbol = '005930'",
                UUID::class.java,
            ) ?: error("삼성전자가 없습니다.")
        val before =
            jdbc.queryForObject(
                """
                select explanation from tag_explanations
                where stock_id = ? and tag_code = 'foreign_net_buy_5d' and valid_to is null
                """.trimIndent(),
                String::class.java,
                stockId,
            )
        val publishedVersion =
            jdbc.queryForObject("select snapshot_version from published_pointer where id = 1", Int::class.java)
        try {
            backfill.apply(
                MockMarketSeeder.LAST,
                listOf(
                    CorrectedTag(
                        stockId = stockId,
                        tagCode = "foreign_net_buy_5d",
                        tradeDate = MockMarketSeeder.LAST,
                        label = "외국인 5일 연속 순매수",
                        explanation = "정정됨. 외국인이 3일 연속 순매수했어요.",
                        ruleVersion = 1,
                        evidenceJson = """{"streakDays":3}""",
                    ),
                ),
            )
            val body =
                mvc
                    .perform(
                        org.springframework.test.web.servlet.request.MockMvcRequestBuilders
                            .get("/v1/stocks/$stockId/tags")
                            .header("Authorization", "Bearer ${token()}"),
                    ).andReturn()
                    .response.contentAsString
            assertTrue(body.contains("정정됨"))
            assertTrue(body.contains("\"corrected\":true"))
            val after =
                jdbc.queryForObject(
                    """
                    select explanation from tag_explanations
                    where stock_id = ? and tag_code = 'foreign_net_buy_5d' and valid_to is null
                    """.trimIndent(),
                    String::class.java,
                    stockId,
                )
            assertEquals(before, after)
            val corrected =
                jdbc.queryForObject(
                    "select corrected from snapshot_generations where as_of_date = ? and snapshot_version = ?",
                    Boolean::class.java,
                    MockMarketSeeder.LAST,
                    pointer.current().version,
                )
            assertEquals(true, corrected)
        } finally {
            jdbc.update(
                "update published_pointer set as_of_date = date '2026-11-27', snapshot_version = ?, published_at = now() where id = 1",
                publishedVersion,
            )
        }
    }

    private fun token(): String {
        val email = "snap-${UUID.randomUUID()}@example.com"
        val body = """{"email":"$email","password":"password12","displayName":"스냅"}"""
        val created =
            mvc
                .perform(post("/v1/auth/signups").contentType(MediaType.APPLICATION_JSON).content(body))
                .andReturn()
        val tree =
            com.fasterxml.jackson.databind
                .ObjectMapper()
                .readTree(created.response.contentAsString)
        return tree.get("accessToken").asText()
    }
}
