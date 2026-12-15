package myosu

import com.fasterxml.jackson.databind.ObjectMapper
import myosu.chat.PENDING_TIMEOUT_TEXT
import myosu.chat.ScreenRouter
import myosu.market.MockMarketSeeder
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc
import org.springframework.boot.test.context.SpringBootTest
import org.springframework.http.MediaType
import org.springframework.jdbc.core.JdbcTemplate
import org.springframework.test.context.ActiveProfiles
import org.springframework.test.web.servlet.MockMvc
import org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get
import org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post
import java.math.BigDecimal
import java.util.UUID

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class ChatTurnTest(
    @Autowired private val mvc: MockMvc,
    @Autowired private val mapper: ObjectMapper,
    @Autowired private val jdbc: JdbcTemplate,
    @Autowired private val router: ScreenRouter,
) {
    @Test
    fun `an exact symbol does not open a chat session`() {
        val before = sessions()
        val found = router.exact("005930")
        assertEquals("삼성전자", found?.name)
        assertEquals(before, sessions())
        val access = token()
        val session = json(send("/v1/chat/sessions", mapOf("title" to "검색"), access))
        assertEquals("검색", session.get("title").asText())
        val denied =
            send(
                "/v1/chat/sessions/${session.get("id").asText()}/messages",
                mapOf("text" to "005930"),
                access,
                "symbol-key-1",
            )
        assertEquals(422, denied.status)
        assertEquals(
            0,
            jdbc.queryForObject(
                "select count(*) from chat_messages where session_id = ?",
                Int::class.java,
                UUID.fromString(session.get("id").asText()),
            ),
        )
    }

    @Test
    fun `a sentence stores the user row and returns 202 before the answer is visible`() {
        val access = token()
        val session = json(send("/v1/chat/sessions", emptyMap<String, String>(), access))
        val sessionId = session.get("id").asText()
        val sent =
            json(
                send(
                    "/v1/chat/sessions/$sessionId/messages",
                    mapOf("text" to "외국인이 5일 연속 사는 반도체 종목"),
                    access,
                    "sentence-key-1",
                ),
            )
        assertEquals("completed", sent.get("userMessage").get("status").asText())
        assertEquals("pending", sent.get("assistantMessage").get("status").asText())
        assertEquals(
            1,
            jdbc.queryForObject(
                "select count(*) from chat_messages where session_id = ? and role = 'user' and status = 'completed'",
                Int::class.java,
                UUID.fromString(sessionId),
            ),
        )
        val assistantId = sent.get("assistantMessage").get("id").asText()
        val polled = json(get("/v1/chat/sessions/$sessionId/messages/$assistantId", access))
        assertEquals("completed", polled.get("status").asText())
        val component = polled.get("components").get(0)
        assertEquals("StockList", component.get("type").asText())
        assertEquals(1, component.get("version").asInt())
        assertFalse(component.get("props").has("price"))
        assertFalse(component.get("props").has("changePct"))
        val samsung =
            jdbc.queryForObject(
                "select id from stocks where symbol = '005930'",
                String::class.java,
            )
        assertEquals(
            samsung,
            component
                .get("props")
                .get("stockIds")
                .get(0)
                .asText(),
        )
        assertEquals(1, component.get("props").get("stockIds").size())

        val again =
            json(
                send(
                    "/v1/chat/sessions/$sessionId/messages",
                    mapOf("text" to "외국인이 5일 연속 사는 반도체 종목"),
                    access,
                    "sentence-key-1",
                ),
            )
        assertEquals(assistantId, again.get("assistantMessage").get("id").asText())
        assertEquals("pending", again.get("assistantMessage").get("status").asText())
        val conflict =
            send(
                "/v1/chat/sessions/$sessionId/messages",
                mapOf("text" to "다른 문장"),
                access,
                "sentence-key-1",
            )
        assertEquals(409, conflict.status)
    }

    @Test
    fun `an unrecognized sentence adds no list and no tag definition`() {
        val definitions = jdbc.queryForObject("select count(*) from tag_definitions", Int::class.java)
        val access = token()
        val session = json(send("/v1/chat/sessions", emptyMap<String, String>(), access))
        val sent =
            json(
                send(
                    "/v1/chat/sessions/${session.get("id").asText()}/messages",
                    mapOf("text" to "내일 급등"),
                    access,
                    "unknown-phrase-key",
                ),
            )
        val polled =
            json(
                get(
                    "/v1/chat/sessions/${session.get("id").asText()}/messages/${sent.get("assistantMessage").get("id").asText()}",
                    access,
                ),
            )
        assertEquals(0, polled.get("components").size())
        assertEquals("조건에 맞는 종목을 고르지 못했습니다.", polled.get("text").asText())
        assertEquals(definitions, jdbc.queryForObject("select count(*) from tag_definitions", Int::class.java))
    }

    @Test
    fun `a tag dated after the pointer stays out of the list`() {
        val hynix =
            jdbc.queryForObject(
                "select id from stocks where symbol = '000660'",
                UUID::class.java,
            ) ?: error("하이닉스가 없습니다.")
        jdbc.update(
            """
            insert into stock_daily_tags (stock_id, trade_date, tag_code, rule_version, evidence, computed_at)
            values (?, date '2026-12-01', 'foreign_net_buy_5d', 1, '{}'::jsonb, now())
            """.trimIndent(),
            hynix,
        )
        try {
            val access = token()
            val session = json(send("/v1/chat/sessions", emptyMap<String, String>(), access))
            val sent =
                json(
                    send(
                        "/v1/chat/sessions/${session.get("id").asText()}/messages",
                        mapOf("text" to "외국인이 5일 연속 사는 반도체 종목"),
                        access,
                        "future-tag-key",
                    ),
                )
            val polled =
                json(
                    get(
                        "/v1/chat/sessions/${session.get("id").asText()}/messages/${sent.get("assistantMessage").get("id").asText()}",
                        access,
                    ),
                )
            val ids =
                polled
                    .get("components")
                    .get(0)
                    .get("props")
                    .get("stockIds")
                    .map { it.asText() }
            assertFalse(ids.contains(hynix.toString()))
        } finally {
            jdbc.update("delete from stock_daily_tags where trade_date = date '2026-12-01'")
        }
    }

    @Test
    fun `another user's session is not found`() {
        val owner = token()
        val other = token()
        val session = json(send("/v1/chat/sessions", emptyMap<String, String>(), owner))
        val missing =
            send(
                "/v1/chat/sessions/${session.get("id").asText()}/messages",
                mapOf("text" to "외국인이 5일 연속 사는 반도체 종목"),
                other,
                "other-user-key",
            )
        assertEquals(404, missing.status)
    }

    @Test
    fun `an empty json body and a form body both create a session`() {
        val access = token()
        val jsonBody =
            mvc
                .perform(
                    post("/v1/chat/sessions")
                        .header("Authorization", "Bearer $access")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"),
                ).andReturn()
        assertEquals(201, jsonBody.response.status)
        assertTrue(json(jsonBody).get("id").asText().isNotBlank())
        val formBody =
            mvc
                .perform(
                    post("/v1/chat/sessions")
                        .header("Authorization", "Bearer $access")
                        .contentType(MediaType.APPLICATION_FORM_URLENCODED)
                        .content("{}"),
                ).andReturn()
        assertEquals(201, formBody.response.status)
        assertTrue(json(formBody).get("id").asText().isNotBlank())
    }

    @Test
    fun `a pending assistant older than 60 seconds fails on poll`() {
        val access = token()
        val session = json(send("/v1/chat/sessions", emptyMap<String, String>(), access))
        val sessionId = session.get("id").asText()
        val sent =
            json(
                send(
                    "/v1/chat/sessions/$sessionId/messages",
                    mapOf("text" to "내일 급등"),
                    access,
                    "timeout-key-1",
                ),
            )
        val assistantId = sent.get("assistantMessage").get("id").asText()
        jdbc.update(
            """
            update chat_messages
            set status = 'pending', text = '', created_at = now() - interval '61 seconds'
            where id = ?
            """.trimIndent(),
            UUID.fromString(assistantId),
        )
        val expired = json(get("/v1/chat/sessions/$sessionId/messages/$assistantId", access))
        assertEquals("failed", expired.get("status").asText())
        assertEquals(PENDING_TIMEOUT_TEXT, expired.get("text").asText())
        assertEquals(
            1,
            jdbc.queryForObject(
                "select count(*) from chat_messages where session_id = ? and role = 'user' and status = 'completed'",
                Int::class.java,
                UUID.fromString(sessionId),
            ),
        )
        jdbc.update(
            "update chat_messages set status = 'pending', text = '', created_at = now() where id = ?",
            UUID.fromString(assistantId),
        )
        val fresh = json(get("/v1/chat/sessions/$sessionId/messages/$assistantId", access))
        assertEquals("pending", fresh.get("status").asText())
    }

    @Test
    fun `a screener list stops at 50 ids`() {
        val ids = (1..51).map { UUID.randomUUID() }
        ids.forEachIndexed { index, id ->
            val symbol = "T%04d".format(index + 1)
            jdbc.update(
                """
                insert into stocks
                    (id, market_code, symbol, name, name_en, currency, asset_class, status, created_at, updated_at)
                values (?, 'KR', ?, ?, ?, 'KRW', 'equity', 'listed', now(), now())
                """.trimIndent(),
                id,
                symbol,
                "임시$symbol",
                "Temp $symbol",
            )
            jdbc.update(
                """
                insert into sector_memberships (sector_id, stock_id, valid_from, valid_to, source)
                values (?, ?, date '2026-01-01', null, 'manual')
                """.trimIndent(),
                MockMarketSeeder.SECTOR_SEMI,
                id,
            )
        }
        try {
            val access = token()
            val session = json(send("/v1/chat/sessions", emptyMap<String, String>(), access))
            val sent =
                json(
                    send(
                        "/v1/chat/sessions/${session.get("id").asText()}/messages",
                        mapOf("text" to "반도체"),
                        access,
                        "cap-key-1",
                    ),
                )
            val polled =
                json(
                    get(
                        "/v1/chat/sessions/${session.get("id").asText()}/messages/${sent.get("assistantMessage").get("id").asText()}",
                        access,
                    ),
                )
            val component = polled.get("components").get(0)
            val listed = component.get("props").get("stockIds").map { it.asText() }
            assertEquals(50, listed.size)
            assertFalse(listed.contains(ids.last().toString()))
            assertEquals("StockList", component.get("type").asText())
        } finally {
            ids.forEach { jdbc.update("delete from stocks where id = ?", it) }
        }
    }

    @Test
    fun `home tag chips report a corrected generation`() {
        val access = token()
        val home = json(get("/v1/home", access))
        val chip = home.get("newTags").first { it.get("tagCode").asText() == "foreign_net_buy_5d" }
        assertFalse(chip.get("corrected").asBoolean())
        val stockId = UUID.fromString(chip.get("stockId").asText())
        val publishedVersion =
            jdbc.queryForObject("select snapshot_version from published_pointer where id = 1", Int::class.java)
        jdbc.update("delete from snapshot_tag_facts where as_of_date = date '2026-11-27' and snapshot_version = 99")
        jdbc.update("delete from batch_step_results where as_of_date = date '2026-11-27' and snapshot_version = 99")
        jdbc.update("delete from snapshot_generations where as_of_date = date '2026-11-27' and snapshot_version = 99")
        jdbc.update(
            """
            insert into snapshot_generations (as_of_date, snapshot_version, status, corrected, created_at)
            values (date '2026-11-27', 99, 'published', true, now())
            """.trimIndent(),
        )
        jdbc.update(
            """
            insert into snapshot_tag_facts (
                as_of_date, snapshot_version, stock_id, tag_code, trade_date,
                label, explanation, rule_version, evidence, corrected
            )
            values (
                date '2026-11-27', 99, ?, 'foreign_net_buy_5d', date '2026-11-27',
                '외국인 5일 연속 순매수', '정정', 1, '{}'::jsonb, true
            )
            """.trimIndent(),
            stockId,
        )
        jdbc.update("update published_pointer set snapshot_version = 99 where id = 1")
        try {
            val again = json(get("/v1/home", access))
            val corrected =
                again.get("newTags").first {
                    it.get("stockId").asText() == stockId.toString() && it.get("tagCode").asText() == "foreign_net_buy_5d"
                }
            assertTrue(corrected.get("corrected").asBoolean())
        } finally {
            jdbc.update("update published_pointer set snapshot_version = ? where id = 1", publishedVersion)
            jdbc.update("delete from snapshot_tag_facts where as_of_date = date '2026-11-27' and snapshot_version = 99")
            jdbc.update("delete from snapshot_generations where as_of_date = date '2026-11-27' and snapshot_version = 99")
        }
    }

    @Test
    fun `a stock response includes the previous close`() {
        val access = token()
        val stock = json(get("/v1/markets/KR/stocks/005930", access))
        val rows =
            jdbc.query(
                """
                select bucket::text as bucket, close::text as close
                from daily_candles
                where stock_id = ? and bucket <= date '2026-11-27'
                order by bucket desc
                limit 2
                """.trimIndent(),
                { rs, _ -> rs.getString("bucket") to rs.getString("close") },
                UUID.fromString(stock.get("id").asText()),
            )
        assertEquals(rows[0].first, stock.get("tradeDate").asText())
        assertEquals(0, BigDecimal(rows[0].second).compareTo(BigDecimal(stock.get("lastClose").asText())))
        assertEquals(0, BigDecimal(rows[1].second).compareTo(BigDecimal(stock.get("previousClose").asText())))
    }

    private fun sessions(): Int = jdbc.queryForObject("select count(*) from chat_sessions", Int::class.java) ?: 0

    private fun token(): String {
        val email = "chat-${UUID.randomUUID()}@example.com"
        val created = json(send("/v1/auth/signups", mapOf("email" to email, "password" to "password12"), null))
        return created.get("accessToken").asText()
    }

    private fun send(
        path: String,
        body: Any,
        token: String?,
        key: String? = null,
    ): org.springframework.test.web.servlet.MvcResult {
        val request = post(path).contentType(MediaType.APPLICATION_JSON).content(mapper.writeValueAsString(body))
        if (token != null) request.header("Authorization", "Bearer $token")
        if (key != null) request.header("Idempotency-Key", key)
        return mvc.perform(request).andReturn()
    }

    private fun get(
        path: String,
        token: String,
    ) = mvc.perform(get(path).header("Authorization", "Bearer $token")).andReturn()

    private fun json(result: org.springframework.test.web.servlet.MvcResult) = mapper.readTree(result.response.contentAsString)

    private val org.springframework.test.web.servlet.MvcResult.status: Int
        get() = response.status
}
