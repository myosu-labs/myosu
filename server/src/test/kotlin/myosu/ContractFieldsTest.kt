package myosu

import com.fasterxml.jackson.databind.JsonNode
import com.fasterxml.jackson.databind.ObjectMapper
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
import org.springframework.test.web.servlet.MvcResult
import org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get
import org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post
import java.util.UUID

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class ContractFieldsTest(
    @Autowired private val mvc: MockMvc,
    @Autowired private val mapper: ObjectMapper,
    @Autowired private val jdbc: JdbcTemplate,
) {
    @Test
    fun `home trade date is the published date and a watch item carries its candle date`() {
        val access = token()
        val home = json(get("/v1/home", access))
        assertEquals("2026-11-27", home.get("tradeDate").asText())
        assertTrue(home.get("asOf").asText().startsWith("2026-11-27T07:30"))
        val samsung = json(get("/v1/markets/KR/stocks/005930", access))
        val watchlistId = home.get("watchlist").get("id").asText()
        val added =
            json(
                send(
                    "/v1/watchlists/$watchlistId/items",
                    mapOf("stockId" to samsung.get("id").asText()),
                    access,
                ),
            )
        val item = added.get("items").get(0)
        assertEquals("2026-11-27", item.get("tradeDate").asText())
        val candles = json(get("/v1/stocks/${samsung.get("id").asText()}/candles?interval=1d&range=1M", access))
        assertEquals("2026-11-27", candles.get("tradeDate").asText())
        val tags = json(get("/v1/stocks/${samsung.get("id").asText()}/tags", access))
        val evidence = tags.get("items").get(0).get("evidence")
        assertTrue(evidence.has("streakDays"))
        assertFalse(evidence.fieldNames().asSequence().any { it !in setOf("streakDays", "streakWeeks", "lastTradeDate") })
        val weekly = json(get("/v1/stocks/${samsung.get("id").asText()}/indicators?interval=1w", access))
        assertTrue(weekly.get("items").size() > 0)
        val lastWeek = weekly.get("items").last()
        assertFalse(lastWeek.get("ma20").isNull)
        assertFalse(lastWeek.get("ma60").isNull)
        val foundResult =
            mvc
                .perform(
                    get("/v1/stocks/search")
                        .param("q", "삼성")
                        .header("Authorization", "Bearer $access"),
                ).andReturn()
        assertEquals(200, foundResult.response.status, foundResult.response.contentAsString)
        val found = json(foundResult)
        assertEquals(
            "005930",
            found
                .get("items")
                .get(0)
                .get("symbol")
                .asText(),
        )
        assertEquals(
            "2026-11-27",
            found
                .get("items")
                .get(0)
                .get("tradeDate")
                .asText(),
        )
    }

    @Test
    fun `stock search stays on its own route and a stock id still loads`() {
        val access = token()
        val search =
            mvc
                .perform(
                    get("/v1/stocks/search")
                        .param("q", "005930")
                        .header("Authorization", "Bearer $access"),
                ).andReturn()
        assertEquals(200, search.response.status, search.response.contentAsString)
        val hit = json(search).get("items").get(0)
        assertEquals("005930", hit.get("symbol").asText())
        val stockId = hit.get("id").asText()
        val stock =
            mvc
                .perform(
                    get("/v1/stocks/$stockId").header("Authorization", "Bearer $access"),
                ).andReturn()
        assertEquals(200, stock.response.status, stock.response.contentAsString)
        assertEquals(stockId, json(stock).get("id").asText())
        assertEquals("삼성전자", json(stock).get("name").asText())
        assertEquals("2026-11-27", json(stock).get("tradeDate").asText())
    }

    @Test
    fun `a non uuid path is 404 or 422 and never 500`() {
        val access = token()
        assertError(get("/v1/stocks/005930", access), 404, "not_found")
        assertError(get("/v1/stocks/005930/tags", access), 422, "validation")
        assertError(get("/v1/stocks/005930/candles?interval=1d", access), 422, "validation")
        assertError(get("/v1/stocks/005930/indicators", access), 422, "validation")
        assertError(get("/v1/themes/005930/members", access), 422, "validation")
        assertError(get("/v1/sectors/005930/members", access), 422, "validation")
        assertError(get("/v1/filings/005930", access), 422, "validation")
        val session =
            mvc
                .perform(
                    post("/v1/chat/sessions/005930/messages")
                        .header("Authorization", "Bearer $access")
                        .header("Idempotency-Key", "not-a-uuid-key")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""{"text":"안녕"}"""),
                ).andReturn()
        assertError(session, 422, "validation")
        val messageId = "11111111-1111-4111-8111-111111111111"
        assertError(get("/v1/chat/sessions/005930/messages/$messageId", access), 422, "validation")
        assertError(get("/v1/no-such-route", access), 404, "not_found")
    }

    @Test
    fun `the seeded correction is true for shipbuilding foreign net buy`() {
        val before = jdbc.queryForMap("select as_of_date, snapshot_version from published_pointer where id = 1")
        jdbc.update("update published_pointer set as_of_date = date '2026-11-27', snapshot_version = 2 where id = 1")
        try {
            val access = token()
            val home = json(get("/v1/home", access))
            assertEquals("2026-11-27", home.get("tradeDate").asText())
            val chip =
                home.get("newTags").first {
                    it.get("symbol").asText() == "009540" && it.get("tagCode").asText() == "foreign_net_buy_5d"
                }
            assertTrue(chip.get("corrected").asBoolean())
            assertEquals("2026-11-27", chip.get("tradeDate").asText())
            val samsung = home.get("newTags").first { it.get("symbol").asText() == "005930" }
            assertFalse(samsung.get("corrected").asBoolean())
            val detail = json(get("/v1/stocks/${chip.get("stockId").asText()}/tags", access))
            val tag = detail.get("items").first { it.get("tagCode").asText() == "foreign_net_buy_5d" }
            assertTrue(tag.get("corrected").asBoolean())
        } finally {
            jdbc.update(
                "update published_pointer set as_of_date = ?, snapshot_version = ? where id = 1",
                before["as_of_date"],
                before["snapshot_version"],
            )
        }
    }

    private fun token(): String {
        val email = "contract-${UUID.randomUUID()}@example.com"
        return json(send("/v1/auth/signups", mapOf("email" to email, "password" to "password12"), null)).get("accessToken").asText()
    }

    private fun send(
        path: String,
        body: Any,
        token: String?,
    ): MvcResult {
        val request = post(path).contentType(MediaType.APPLICATION_JSON).content(mapper.writeValueAsString(body))
        if (token != null) request.header("Authorization", "Bearer $token")
        return mvc.perform(request).andReturn()
    }

    private fun get(
        path: String,
        token: String,
    ): MvcResult = mvc.perform(get(path).header("Authorization", "Bearer $token")).andReturn()

    private fun json(result: MvcResult): JsonNode = mapper.readTree(result.response.contentAsString)

    private fun assertError(
        result: MvcResult,
        status: Int,
        code: String,
    ) {
        assertEquals(status, result.response.status, result.response.contentAsString)
        assertEquals(code, json(result).get("code").asText())
    }
}
