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
}
