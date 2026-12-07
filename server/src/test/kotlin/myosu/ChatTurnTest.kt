package myosu

import com.fasterxml.jackson.databind.ObjectMapper
import myosu.chat.ScreenRouter
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertFalse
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
