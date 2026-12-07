package myosu.chat

import com.fasterxml.jackson.databind.ObjectMapper
import myosu.snapshot.PublishedAsOf
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate
import org.springframework.stereotype.Component
import java.util.UUID

data class ScreenerFilter(
    val tagCodes: Set<String>,
    val themeCodes: Set<String>,
    val sectorCodes: Set<String>,
)

data class ScreenerAnswer(
    val text: String,
    val components: String,
)

private const val LIST_CAP = 50
private const val MISSED = "조건에 맞는 종목을 고르지 못했습니다."
private const val FOUND = "조건에 맞는 종목을 골랐습니다."

@Component
class Screener(
    private val jdbc: NamedParameterJdbcTemplate,
    private val mapper: ObjectMapper,
) {
    fun answer(text: String): ScreenerAnswer {
        val filter = interpret(text) ?: return ScreenerAnswer(MISSED, "[]")
        val ids = select(filter)
        if (ids.isEmpty()) return ScreenerAnswer(MISSED, "[]")
        val component =
            mapOf(
                "type" to "StockList",
                "version" to 1,
                "props" to mapOf("stockIds" to ids.map { it.toString() }),
            )
        return ScreenerAnswer(FOUND, mapper.writeValueAsString(listOf(component)))
    }

    fun interpret(text: String): ScreenerFilter? {
        val tags = labels("select code, label from tag_definitions where active").filter { matches(text, it.second) }.map { it.first }
        val themes = labels("select code, name from themes where status = 'active'").filter { text.contains(it.second) }.map { it.first }
        val sectors = labels("select code, name from sectors where status = 'active'").filter { text.contains(it.second) }.map { it.first }
        if (tags.isEmpty() && themes.isEmpty() && sectors.isEmpty()) return null
        return ScreenerFilter(tags.toSet(), themes.toSet(), sectors.toSet())
    }

    fun select(filter: ScreenerFilter): List<UUID> {
        val published = PublishedAsOf.current()
        val params =
            MapSqlParameterSource()
                .addValue("published", published.asOfDate)
                .addValue("version", published.version)
                .addValue("limit", LIST_CAP)
        val clauses = mutableListOf("s.market_code = 'KR'", "s.status = 'listed'")
        filter.tagCodes.forEachIndexed { index, code ->
            params.addValue("tag$index", code)
            clauses +=
                """
                (
                    exists (
                        select 1 from stock_daily_tags t
                        where t.stock_id = s.id and t.trade_date = :published and t.tag_code = :tag$index
                    )
                    or exists (
                        select 1 from snapshot_tag_facts f
                        where f.stock_id = s.id and f.as_of_date = :published and f.snapshot_version = :version
                          and f.trade_date = :published and f.tag_code = :tag$index
                    )
                )
                """.trimIndent()
        }
        filter.themeCodes.forEachIndexed { index, code ->
            params.addValue("theme$index", code)
            clauses +=
                """
                exists (
                    select 1 from theme_memberships m
                    join themes th on th.id = m.theme_id
                    where m.stock_id = s.id and th.code = :theme$index
                      and m.valid_from <= :published and (m.valid_to is null or m.valid_to > :published)
                )
                """.trimIndent()
        }
        filter.sectorCodes.forEachIndexed { index, code ->
            params.addValue("sector$index", code)
            clauses +=
                """
                exists (
                    select 1 from sector_memberships m
                    join sectors sec on sec.id = m.sector_id
                    where m.stock_id = s.id and sec.code = :sector$index
                      and m.valid_from <= :published and (m.valid_to is null or m.valid_to > :published)
                )
                """.trimIndent()
        }
        return jdbc.query(
            """
            select s.id
            from stocks s
            where ${clauses.joinToString(" and ")}
            order by s.symbol
            limit :limit
            """.trimIndent(),
            params,
        ) { rs, _ -> rs.getObject("id", UUID::class.java) }
    }

    private fun labels(sql: String): List<Pair<String, String>> =
        jdbc.query(sql, MapSqlParameterSource()) { rs, _ -> rs.getString(1) to rs.getString(2) }

    private fun matches(
        text: String,
        label: String,
    ): Boolean {
        val keys = label.split(" ").map { it.trim() }.filter { it.length >= 2 }
        if (keys.isEmpty()) return false
        val hits = keys.count { text.contains(it) }
        return hits * 2 >= keys.size
    }
}
