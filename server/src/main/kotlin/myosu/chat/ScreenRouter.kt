package myosu.chat

import org.springframework.jdbc.core.namedparam.MapSqlParameterSource
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate
import org.springframework.stereotype.Component
import java.util.UUID

data class ListedStock(
    val id: UUID,
    val market: String,
    val symbol: String,
    val name: String,
)

@Component
class ScreenRouter(
    private val jdbc: NamedParameterJdbcTemplate,
) {
    fun exact(text: String): ListedStock? {
        val trimmed = text.trim()
        if (trimmed.isEmpty()) return null
        val bySymbol = find("upper(symbol) = upper(:q)", trimmed)
        if (bySymbol.size == 1) return bySymbol.first()
        val byName = find("name = :q", trimmed)
        if (byName.size == 1) return byName.first()
        return null
    }

    private fun find(
        clause: String,
        query: String,
    ): List<ListedStock> =
        jdbc.query(
            """
            select id, market_code, symbol, name
            from stocks
            where status = 'listed' and $clause
            """.trimIndent(),
            MapSqlParameterSource("q", query),
        ) { rs, _ ->
            ListedStock(
                id = rs.getObject("id", UUID::class.java),
                market = rs.getString("market_code"),
                symbol = rs.getString("symbol"),
                name = rs.getString("name"),
            )
        }
}
