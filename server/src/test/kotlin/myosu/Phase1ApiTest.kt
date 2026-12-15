package myosu

import com.fasterxml.jackson.databind.JsonNode
import com.fasterxml.jackson.databind.ObjectMapper
import myosu.auth.PasswordResetMailbox
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Assertions.assertNotNull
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
import org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete
import org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get
import org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post
import org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put
import java.math.BigDecimal
import java.util.UUID

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class Phase1ApiTest(
    @Autowired private val mvc: MockMvc,
    @Autowired private val mapper: ObjectMapper,
    @Autowired private val mailbox: PasswordResetMailbox,
    @Autowired private val jdbc: JdbcTemplate,
) {
    @Test
    fun `signup login refresh logout and password reset`() {
        val email = "user-${UUID.randomUUID()}@example.com"
        val created = post("/v1/auth/signups", mapOf("email" to email, "password" to "password12", "displayName" to "시현"))
        assertEquals(201, created.status)
        val session = json(created)
        assertEquals(900, session.get("expiresIn").asInt())
        val access = session.get("accessToken").asText()
        val refresh = session.get("refreshToken").asText()

        val me = json(get("/v1/me", access))
        assertEquals(email, me.get("email").asText())
        assertEquals("시현", me.get("displayName").asText())
        assertFalse(me.get("onboarded").asBoolean())

        val again = post("/v1/auth/signups", mapOf("email" to email, "password" to "password12"))
        assertEquals(409, again.status)
        assertEquals("conflict", json(again).get("code").asText())

        val bad = post("/v1/auth/sessions", mapOf("email" to email, "password" to "wrong-password"))
        assertEquals(401, bad.status)

        val rotated = post("/v1/auth/sessions/refresh", mapOf("refreshToken" to refresh))
        assertEquals(200, rotated.status)
        val nextRefresh = json(rotated).get("refreshToken").asText()
        assertEquals(401, post("/v1/auth/sessions/refresh", mapOf("refreshToken" to refresh)).status)

        val loggedOut = delete("/v1/auth/sessions/current", json(rotated).get("accessToken").asText())
        assertEquals(204, loggedOut.status)
        assertEquals(401, delete("/v1/auth/sessions/current", json(rotated).get("accessToken").asText()).status)
        assertEquals(200, get("/v1/me", json(rotated).get("accessToken").asText()).status)
        assertEquals(401, post("/v1/auth/sessions/refresh", mapOf("refreshToken" to nextRefresh)).status)

        assertEquals(202, post("/v1/auth/password-resets", mapOf("email" to "missing@example.com")).status)
        assertEquals(202, post("/v1/auth/password-resets", mapOf("email" to email)).status)
        val token = mailbox.take(email)
        assertNotNull(token)
        assertEquals(204, post("/v1/auth/password-resets/confirm", mapOf("token" to token, "password" to "new-password")).status)
        assertEquals(401, post("/v1/auth/sessions", mapOf("email" to email, "password" to "password12")).status)
        assertEquals(200, post("/v1/auth/sessions", mapOf("email" to email, "password" to "new-password")).status)
    }

    @Test
    fun `home watchlist stock theme and sector reads`() {
        val email = "reader-${UUID.randomUUID()}@example.com"
        val access = json(post("/v1/auth/signups", mapOf("email" to email, "password" to "password12"))).get("accessToken").asText()
        val home = json(get("/v1/home", access))
        val codes = home.get("marketSummary").map { it.get("assetCode").asText() }
        assertTrue(codes.contains("KOSPI"))
        assertTrue(codes.contains("KOSDAQ"))
        assertTrue(codes.contains("USDKRW"))
        assertFalse(codes.contains("GOLD"))
        assertFalse(codes.contains("BTC"))
        assertEquals("관심종목", home.get("watchlist").get("name").asText())
        assertEquals(0, home.get("watchlist").get("items").size())
        val tagCodes = home.get("newTags").map { it.get("tagCode").asText() }
        assertTrue(tagCodes.contains("foreign_net_buy_5d"))
        assertFalse(tagCodes.contains("down_weeks_12"))
        assertTrue(home.get("asOf").asText().startsWith("2026-11-27T07:30"))

        val themeId = jdbc.queryForObject("select id from themes where code = 'ai'", UUID::class.java)
        val onboarded =
            json(
                put(
                    "/v1/me/onboarding",
                    mapOf("investmentStyle" to "새로 배움", "themeIds" to listOf(themeId.toString())),
                    access,
                ),
            )
        assertTrue(onboarded.get("onboarded").asBoolean())
        assertEquals(themeId.toString(), onboarded.get("themeIds").get(0).asText())
        val balance =
            jdbc.queryForObject(
                "select cash_balance from mock_accounts where user_id = ?",
                BigDecimal::class.java,
                UUID.fromString(onboarded.get("id").asText()),
            )
        assertEquals(0, BigDecimal("10000000").compareTo(balance))
        val journals =
            jdbc.queryForObject(
                """
                select count(*) from mock_cash_entries e
                join mock_accounts a on a.id = e.account_id
                where a.user_id = ? and e.reason = 'opening'
                """.trimIndent(),
                Int::class.java,
                UUID.fromString(onboarded.get("id").asText()),
            )
        assertEquals(1, journals)
        put(
            "/v1/me/onboarding",
            mapOf("themeIds" to listOf(themeId.toString())),
            access,
        )
        assertEquals(
            1,
            jdbc.queryForObject(
                "select count(*) from mock_cash_entries e join mock_accounts a on a.id = e.account_id where a.user_id = ?",
                Int::class.java,
                UUID.fromString(onboarded.get("id").asText()),
            ),
        )

        val samsung = json(get("/v1/markets/KR/stocks/005930", access))
        assertEquals("삼성전자", samsung.get("name").asText())
        assertEquals(0, samsung.get("quoteDelaySeconds").asInt())
        val apple = json(get("/v1/markets/US/stocks/AAPL", access))
        assertEquals(900, apple.get("quoteDelaySeconds").asInt())

        val watchlistId = home.get("watchlist").get("id").asText()
        val added = post("/v1/watchlists/$watchlistId/items", mapOf("stockId" to samsung.get("id").asText()), access)
        assertEquals(201, added.status)
        val addedBody = json(added)
        assertEquals(
            "005930",
            addedBody
                .get("items")
                .get(0)
                .get("symbol")
                .asText(),
        )
        assertNotNull(
            addedBody
                .get("items")
                .get(0)
                .get("lastClose")
                .asText(),
        )
        assertEquals(409, post("/v1/watchlists/$watchlistId/items", mapOf("stockId" to samsung.get("id").asText()), access).status)

        val other = json(post("/v1/auth/signups", mapOf("email" to "other-${UUID.randomUUID()}@example.com", "password" to "password12")))
        assertEquals(
            404,
            delete("/v1/watchlists/$watchlistId/items/${samsung.get("id").asText()}", other.get("accessToken").asText()).status,
        )
        assertEquals(204, delete("/v1/watchlists/$watchlistId/items/${samsung.get("id").asText()}", access).status)

        val candles = json(get("/v1/stocks/${samsung.get("id").asText()}/candles?interval=1d&range=1M", access))
        assertEquals("raw", candles.get("priceBasis").asText())
        assertTrue(candles.get("candles").size() > 10)
        val weekly = json(get("/v1/stocks/${samsung.get("id").asText()}/candles?interval=1w&range=6M", access))
        assertTrue(weekly.get("candles").size() < candles.get("candles").size())
        val intraday = get("/v1/stocks/${samsung.get("id").asText()}/candles?interval=1m", access)
        assertEquals(501, intraday.status)
        assertEquals("interval_not_on_main_api", json(intraday).get("code").asText())

        val tags = json(get("/v1/stocks/${samsung.get("id").asText()}/tags", access))
        assertEquals("2026-11-27", tags.get("tradeDate").asText())
        assertEquals(
            "foreign_net_buy_5d",
            tags
                .get("items")
                .get(0)
                .get("tagCode")
                .asText(),
        )
        assertTrue(
            tags
                .get("items")
                .get(0)
                .get("explanation")
                .asText()
                .contains("사실"),
        )
        assertEquals(
            5,
            tags
                .get("items")
                .get(0)
                .get("evidence")
                .get("streakDays")
                .asInt(),
        )

        assertTrue(json(get("/v1/stocks/${samsung.get("id").asText()}/investor-flows", access)).get("items").size() > 0)
        val indicator = json(get("/v1/stocks/${samsung.get("id").asText()}/indicators", access)).get("items").get(0)
        assertNotNull(indicator.get("ma20").asText())
        assertEquals(5, indicator.get("foreignNetBuyStreak").asInt())

        val filings = json(get("/v1/stocks/${samsung.get("id").asText()}/filings", access))
        val filingId =
            filings
                .get("items")
                .get(0)
                .get("id")
                .asText()
        assertEquals("DART", json(get("/v1/filings/$filingId", access)).get("source").asText())

        val themes = json(get("/v1/themes?market=KR&period=1M", access))
        val themeCodes = themes.get("items").map { it.get("code").asText() }
        assertTrue(themeCodes.contains("ai"))
        assertFalse(themeCodes.contains("semiconductor"))
        val dayFlow = json(get("/v1/themes/$themeId?period=1D", access)).get("flowAmount").decimal()
        val monthFlow = json(get("/v1/themes/$themeId?period=1M", access)).get("flowAmount").decimal()
        assertTrue(monthFlow > dayFlow)
        assertTrue(json(get("/v1/themes/$themeId/members", access)).get("items").size() >= 2)

        val rotation = json(get("/v1/rotation?universe=KR&period=3M", access))
        assertEquals("3M", rotation.get("period").asText())
        val pointCodes = rotation.get("points").map { it.get("code").asText() }
        assertTrue(pointCodes.contains("semiconductor"))
        assertFalse(pointCodes.contains("ai"))
        assertFalse(pointCodes.contains("us-tech"))
        val sectorId =
            rotation
                .get("points")
                .first { it.get("code").asText() == "semiconductor" }
                .get("sectorId")
                .asText()
        val sector = json(get("/v1/sectors/$sectorId?period=1M", access))
        assertEquals("leading", sector.get("quadrant").asText())
        val members = json(get("/v1/sectors/$sectorId/members", access)).get("items").map { it.get("symbol").asText() }
        assertTrue(members.contains("005930"))
        assertTrue(members.contains("000660"))

        assertEquals(422, get("/v1/home/new-tags?cursor=not-a-cursor", access).status)
        assertEquals(401, get("/v1/home", null).status)
    }

    @Test
    fun `suspended account is forbidden`() {
        val email = "suspended-${UUID.randomUUID()}@example.com"
        val created = json(post("/v1/auth/signups", mapOf("email" to email, "password" to "password12")))
        jdbc.update("update users set status = 'suspended' where email = ?", email)
        val denied = get("/v1/me", created.get("accessToken").asText())
        assertEquals(403, denied.status)
        assertEquals("forbidden", json(denied).get("code").asText())
        assertEquals(403, post("/v1/auth/sessions", mapOf("email" to email, "password" to "password12")).status)
    }

    private fun post(
        path: String,
        body: Any,
        token: String? = null,
    ) = exchange("POST", path, body, token)

    private fun put(
        path: String,
        body: Any,
        token: String,
    ) = exchange("PUT", path, body, token)

    private fun exchange(
        method: String,
        path: String,
        body: Any,
        token: String?,
    ): MvcResult {
        val builder =
            when (method) {
                "POST" -> post(path)
                else -> put(path)
            }
        builder.contentType(MediaType.APPLICATION_JSON).content(mapper.writeValueAsString(body))
        if (token != null) builder.header("Authorization", "Bearer $token")
        return mvc.perform(builder).andReturn()
    }

    private fun get(
        path: String,
        token: String?,
    ): MvcResult {
        val request = get(path)
        if (token != null) request.header("Authorization", "Bearer $token")
        return mvc.perform(request).andReturn()
    }

    private fun delete(
        path: String,
        token: String,
    ): MvcResult = mvc.perform(delete(path).header("Authorization", "Bearer $token")).andReturn()

    private fun json(result: MvcResult): JsonNode {
        assertTrue(result.response.contentAsString.isNotBlank(), "empty body status=${result.response.status}")
        return mapper.readTree(result.response.contentAsString)
    }

    private val org.springframework.test.web.servlet.MvcResult.status: Int
        get() = response.status

    private fun JsonNode.decimal(): BigDecimal = BigDecimal(asText())
}
