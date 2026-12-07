package myosu.market

import com.fasterxml.jackson.core.type.TypeReference
import com.fasterxml.jackson.databind.ObjectMapper
import myosu.api.CandleBody
import myosu.api.CandleSeriesBody
import myosu.api.FilingBody
import myosu.api.FilingPageBody
import myosu.api.FlowListBody
import myosu.api.IndicatorBody
import myosu.api.IndicatorListBody
import myosu.api.InvestorFlowBody
import myosu.api.MarketSummaryCardBody
import myosu.api.RotationBody
import myosu.api.RotationPointBody
import myosu.api.SectorDetailBody
import myosu.api.SectorMemberBody
import myosu.api.SectorMemberPageBody
import myosu.api.StockBody
import myosu.api.StockSearchBody
import myosu.api.StockSearchHitBody
import myosu.api.TagChipBody
import myosu.api.TagChipPageBody
import myosu.api.TagDetailBody
import myosu.api.TagListBody
import myosu.api.ThemeDetailBody
import myosu.api.ThemeListBody
import myosu.api.ThemeMemberBody
import myosu.api.ThemeMemberPageBody
import myosu.api.ThemeSnapshotBody
import myosu.auth.ThemeCatalog
import myosu.common.ApiException
import myosu.common.Cursors
import myosu.common.changePct
import myosu.common.parseUuid
import myosu.common.toApi
import myosu.common.windowStart
import myosu.snapshot.PublishedAsOf
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate
import org.springframework.stereotype.Component
import java.math.BigDecimal
import java.sql.ResultSet
import java.time.Clock
import java.time.Instant
import java.time.LocalDate
import java.time.OffsetDateTime
import java.time.ZoneOffset
import java.time.format.DateTimeParseException
import java.time.temporal.WeekFields
import java.util.UUID

data class CloseQuote(
    val close: BigDecimal,
    val previous: BigDecimal?,
    val tradeDate: LocalDate,
)

@Component
class JdbcThemeCatalog(
    private val jdbc: NamedParameterJdbcTemplate,
) : ThemeCatalog {
    override fun activeIds(ids: Set<UUID>): Set<UUID> {
        if (ids.isEmpty()) return emptySet()
        return jdbc
            .query(
                "select id from themes where status = 'active' and id in (:ids)",
                MapSqlParameterSource("ids", ids.toList()),
            ) { rs, _ -> rs.uuid("id") }
            .toSet()
    }
}

@Component
class MarketReadStore(
    private val jdbc: NamedParameterJdbcTemplate,
    private val mapper: ObjectMapper,
    private val clock: Clock,
) {
    fun asOf(): OffsetDateTime {
        val rows =
            jdbc.query(
                """
                select max(ts) as ts from (
                    select max(ingested_at) as ts from daily_candles where bucket <= :published
                    union all select max(ingested_at) from macro_daily where bucket <= :published
                    union all select max(ingested_at) from fx_rates where rate_date <= :published
                ) stamps
                """.trimIndent(),
                publishedParams(),
            ) { rs, _ -> rs.timeOrNull("ts") }
        return rows.firstOrNull() ?: OffsetDateTime.now(clock)
    }

    fun asOfDate(): LocalDate = publishedDate()

    fun marketSummary(): List<MarketSummaryCardBody> {
        val cards =
            jdbc
                .query(
                    """
                    select a.code, a.name, d.value as value, p.value as prev
                    from macro_assets a
                    join lateral (
                        select value, bucket from macro_daily
                        where asset_code = a.code and bucket <= :published
                        order by bucket desc
                        limit 1
                    ) d on true
                    left join lateral (
                        select value from macro_daily
                        where asset_code = a.code and bucket < d.bucket
                        order by bucket desc
                        limit 1
                    ) p on true
                    where a.source is not null
                    order by a.code
                    """.trimIndent(),
                    publishedParams(),
                ) { rs, _ ->
                    val value = rs.decimal("value")
                    MarketSummaryCardBody(rs.getString("code"), rs.getString("name"), value?.toApi(), changePct(rs.decimal("prev"), value))
                }.toMutableList()
        val fx =
            jdbc
                .query(
                    """
                    select rate, (
                        select p.rate from fx_rates p
                        where p.pair = 'USDKRW' and p.rate_date < f.rate_date
                        order by p.rate_date desc limit 1
                    ) as prev
                    from fx_rates f
                    where f.pair = 'USDKRW' and f.rate_date <= :published
                    order by f.rate_date desc
                    limit 1
                    """.trimIndent(),
                    publishedParams(),
                ) { rs, _ ->
                    val value = rs.decimal("rate")
                    MarketSummaryCardBody("USDKRW", "원/달러", value?.toApi(), changePct(rs.decimal("prev"), value))
                }.firstOrNull()
        if (fx != null) cards.add(fx)
        return cards
    }

    fun quotes(ids: Collection<UUID>): Map<UUID, CloseQuote> {
        if (ids.isEmpty()) return emptyMap()
        return jdbc
            .query(
                """
                select c.stock_id, c.close, c.bucket as trade_date, (
                    select p.close from daily_candles p
                    where p.stock_id = c.stock_id and p.bucket < c.bucket and p.bucket <= :published
                    order by p.bucket desc limit 1
                ) as prev
                from daily_candles c
                where c.stock_id in (:ids)
                  and c.bucket = (
                    select max(bucket) from daily_candles x
                    where x.stock_id = c.stock_id and x.bucket <= :published
                  )
                """.trimIndent(),
                publishedParams().addValue("ids", ids.toList()),
            ) { rs, _ ->
                rs.uuid("stock_id") to CloseQuote(rs.decimal("close")!!, rs.decimal("prev"), rs.date("trade_date"))
            }.toMap()
    }

    fun headers(ids: Collection<UUID>): Map<UUID, StockBody> {
        if (ids.isEmpty()) return emptyMap()
        return jdbc
            .query(
                STOCK_SQL + " where s.id in (:ids)",
                MapSqlParameterSource("ids", ids.toList()),
                stockMapper(),
            ).associateBy { it.id }
    }

    fun stock(id: UUID): StockBody =
        withQuote(
            one(STOCK_SQL + " where s.id = :id", MapSqlParameterSource("id", id), stockMapper())
                ?: throw ApiException.notFound(),
        )

    fun stockBySymbol(
        market: String,
        symbol: String,
    ): StockBody =
        withQuote(
            one(
                STOCK_SQL + " where s.market_code = :market and s.symbol = :symbol",
                MapSqlParameterSource().addValue("market", market).addValue("symbol", symbol),
                stockMapper(),
            ) ?: throw ApiException.notFound(),
        )

    private fun withQuote(header: StockBody): StockBody {
        val quote = quotes(listOf(header.id))[header.id]
        return header.copy(
            tradeDate = quote?.tradeDate,
            lastClose = quote?.close?.toApi(),
            previousClose = quote?.previous?.toApi(),
        )
    }

    fun stockExists(id: UUID): Boolean =
        (
            jdbc.queryForObject(
                "select count(*) from stocks where id = :id",
                MapSqlParameterSource("id", id),
                Int::class.java,
            ) ?: 0
        ) > 0

    fun newTags(cursor: String?): TagChipPageBody {
        val snapshot = PublishedAsOf.current()
        val params = publishedParams().addValue("version", snapshot.version).addValue("limit", PAGE + 1)
        val cursorSql =
            if (cursor == null) {
                ""
            } else {
                val (symbol, tag) = Cursors.decode(cursor, 2)
                params.addValue("symbol", symbol).addValue("tag", tag)
                "and (s.symbol, t.tag_code) > (:symbol, :tag)"
            }
        val rows =
            jdbc.query(
                """
                with bounds as (
                    select max(trade_date) as latest from stock_daily_tags where trade_date <= :published
                ),
                previous as (
                    select max(t.trade_date) as trade_date
                    from stock_daily_tags t
                    join bounds b on t.trade_date < b.latest
                )
                select s.id as stock_id, s.symbol, s.market_code, s.name, t.tag_code, d.label, t.trade_date,
                       e.explanation, (corr.stock_id is not null) as corrected
                from stock_daily_tags t
                join bounds b on t.trade_date = b.latest
                join stocks s on s.id = t.stock_id
                join tag_definitions d on d.code = t.tag_code
                left join tag_explanations e
                  on e.stock_id = t.stock_id and e.tag_code = t.tag_code and e.valid_to is null
                left join snapshot_tag_facts corr
                  on corr.as_of_date = :published
                 and corr.snapshot_version = :version
                 and :version > 1
                 and corr.corrected
                 and corr.stock_id = t.stock_id
                 and corr.tag_code = t.tag_code
                 and corr.trade_date = t.trade_date
                where not exists (
                    select 1 from stock_daily_tags old
                    join previous p on old.trade_date = p.trade_date
                    where old.stock_id = t.stock_id and old.tag_code = t.tag_code
                )
                $cursorSql
                order by s.symbol, t.tag_code
                limit :limit
                """.trimIndent(),
                params,
            ) { rs, _ ->
                TagChipBody(
                    stockId = rs.uuid("stock_id"),
                    symbol = rs.getString("symbol"),
                    market = rs.getString("market_code"),
                    name = rs.getString("name"),
                    tagCode = rs.getString("tag_code"),
                    label = rs.getString("label"),
                    tradeDate = rs.date("trade_date"),
                    explanation = rs.getString("explanation"),
                    corrected = rs.getBoolean("corrected"),
                )
            }
        return page(rows) { Cursors.encode(it.symbol, it.tagCode) }.let { (items, next) -> TagChipPageBody(items, next) }
    }

    fun candles(
        stockId: UUID,
        range: String,
        interval: String,
    ): CandleSeriesBody {
        if (range !in RANGES) throw ApiException.validation("range가 올바르지 않습니다.")
        if (interval !in setOf("1d", "1w")) throw ApiException.validation("interval은 1d 또는 1w입니다.")
        val stock = stock(stockId)
        val end =
            jdbc
                .query(
                    "select max(bucket) as bucket from daily_candles where stock_id = :id and bucket <= :published",
                    publishedParams().addValue("id", stockId),
                ) { rs, _ -> rs.getObject("bucket", LocalDate::class.java) }
                .firstOrNull()
        if (end == null) {
            return CandleSeriesBody(stock.id, stock.symbol, stock.market, interval, "raw", null, emptyList())
        }
        val rows =
            jdbc.query(
                """
                select bucket, open, high, low, close, volume, amount
                from daily_candles
                where stock_id = :id and bucket >= :start and bucket <= :end
                order by bucket
                """.trimIndent(),
                MapSqlParameterSource().addValue("id", stockId).addValue("start", windowStart(end, range)).addValue("end", end),
                candleMapper(),
            )
        val series = if (interval == "1w") weekly(rows) else rows
        return CandleSeriesBody(
            stock.id,
            stock.symbol,
            stock.market,
            interval,
            "raw",
            series.lastOrNull()?.date,
            series.map { it.toBody() },
        )
    }

    fun tags(
        stockId: UUID,
        requested: LocalDate?,
    ): TagListBody {
        stock(stockId)
        val snapshot = PublishedAsOf.current()
        val bound = snapshot.asOfDate
        val date = (requested ?: latestTagDate(stockId) ?: bound).let { if (it.isAfter(bound)) bound else it }
        if (snapshot.version > 1) {
            val overlay = correctedTags(stockId, date, snapshot.version)
            if (overlay.isNotEmpty()) return TagListBody(date, overlay)
        }
        val items =
            jdbc.query(
                """
                select t.tag_code, d.label, t.trade_date, t.rule_version, t.evidence::text as evidence, e.explanation
                from stock_daily_tags t
                join tag_definitions d on d.code = t.tag_code
                left join tag_explanations e
                  on e.stock_id = t.stock_id and e.tag_code = t.tag_code and e.valid_to is null
                where t.stock_id = :id and t.trade_date = :date
                order by t.tag_code
                """.trimIndent(),
                MapSqlParameterSource().addValue("id", stockId).addValue("date", date),
            ) { rs, _ ->
                TagDetailBody(
                    tagCode = rs.getString("tag_code"),
                    label = rs.getString("label"),
                    tradeDate = rs.date("trade_date"),
                    ruleVersion = rs.getInt("rule_version"),
                    explanation = rs.getString("explanation"),
                    evidence = evidence(rs.getString("evidence")),
                )
            }
        return TagListBody(date, items)
    }

    fun flows(
        stockId: UUID,
        from: LocalDate?,
        to: LocalDate?,
    ): FlowListBody {
        stock(stockId)
        if (from != null && to != null && from.isAfter(to)) throw ApiException.validation("기간이 올바르지 않습니다.")
        val params = publishedParams().addValue("id", stockId)
        val filters = mutableListOf("stock_id = :id", "trade_date <= :published")
        if (from != null) {
            filters.add("trade_date >= :from")
            params.addValue("from", from)
        }
        if (to != null) {
            filters.add("trade_date <= :to")
            params.addValue("to", cap(to))
        }
        if (from == null && to == null) {
            filters.add(
                """
                trade_date >= (
                    select min(d) from (
                        select distinct trade_date as d
                        from investor_flows
                        where stock_id = :id and trade_date <= :published
                        order by d desc
                        limit 20
                    ) recent
                )
                """.trimIndent(),
            )
        }
        val sql =
            """
            select trade_date, investor_type, buy_quantity, sell_quantity, net_quantity,
                   buy_amount, sell_amount, net_amount
            from investor_flows
            where ${filters.joinToString(" and ")}
            order by trade_date, investor_type
            """.trimIndent()
        val items =
            jdbc.query(sql, params) { rs, _ ->
                InvestorFlowBody(
                    tradeDate = rs.date("trade_date"),
                    investorType = rs.getString("investor_type"),
                    buyQuantity = rs.decimal("buy_quantity")!!.toApi(),
                    sellQuantity = rs.decimal("sell_quantity")!!.toApi(),
                    netQuantity = rs.decimal("net_quantity")!!.toApi(),
                    buyAmount = rs.decimal("buy_amount")!!.toApi(),
                    sellAmount = rs.decimal("sell_amount")!!.toApi(),
                    netAmount = rs.decimal("net_amount")!!.toApi(),
                )
            }
        return FlowListBody(items)
    }

    fun filings(
        stockId: UUID,
        cursor: String?,
    ): FilingPageBody {
        stock(stockId)
        val params =
            publishedParams()
                .addValue("id", stockId)
                .addValue("limit", PAGE + 1)
                .addValue("publishedEnd", publishedDate().plusDays(1).atStartOfDay().atOffset(ZoneOffset.UTC))
        val cursorSql =
            if (cursor == null) {
                ""
            } else {
                val (stamp, rawId) = Cursors.decode(cursor, 2)
                val filedAt =
                    try {
                        OffsetDateTime.ofInstant(Instant.parse(stamp), ZoneOffset.UTC)
                    } catch (_: DateTimeParseException) {
                        throw ApiException.validation("커서가 올바르지 않습니다.")
                    }
                params.addValue("filedAt", filedAt).addValue("filingId", parseUuid(rawId))
                "and (filed_at, id) < (:filedAt, :filingId)"
            }
        val rows =
            jdbc.query(
                """
                select id, stock_id, source, source_filing_id, form_type, title, filed_at, url, summary
                from filings
                where stock_id = :id
                  and filed_at < :publishedEnd
                $cursorSql
                order by filed_at desc, id desc
                limit :limit
                """.trimIndent(),
                params,
                filingMapper(),
            )
        return page(rows) { Cursors.encode(it.filedAt.toInstant().toString(), it.id.toString()) }
            .let { (items, next) -> FilingPageBody(items, next) }
    }

    fun filing(id: UUID): FilingBody =
        one(
            """
            select id, stock_id, source, source_filing_id, form_type, title, filed_at, url, summary
            from filings where id = :id and filed_at < :publishedEnd
            """.trimIndent(),
            publishedParams()
                .addValue("id", id)
                .addValue("publishedEnd", publishedDate().plusDays(1).atStartOfDay().atOffset(ZoneOffset.UTC)),
            filingMapper(),
        ) ?: throw ApiException.notFound()

    fun indicators(
        stockId: UUID,
        from: LocalDate?,
        to: LocalDate?,
        interval: String,
    ): IndicatorListBody {
        stock(stockId)
        if (interval !in setOf("1d", "1w")) throw ApiException.validation("interval은 1d 또는 1w입니다.")
        if (interval == "1w") return weeklyIndicators(stockId, from, to)
        if (from != null && to != null && from.isAfter(to)) throw ApiException.validation("기간이 올바르지 않습니다.")
        val params = publishedParams().addValue("id", stockId)
        val filters = mutableListOf("stock_id = :id", "trade_date <= :published")
        if (from != null) {
            filters.add("trade_date >= :from")
            params.addValue("from", from)
        }
        if (to != null) {
            filters.add("trade_date <= :to")
            params.addValue("to", cap(to))
        }
        if (from == null && to == null) {
            filters.add(
                """
                trade_date >= (
                    select min(d) from (
                        select distinct trade_date as d from daily_indicators
                        where stock_id = :id and trade_date <= :published
                        order by d desc limit 20
                    ) recent
                )
                """.trimIndent(),
            )
        }
        val sql =
            """
            select trade_date, per, pbr, ma_20, ma_60, return_1d, foreign_net_buy_streak, down_week_streak
            from daily_indicators
            where ${filters.joinToString(" and ")}
            order by trade_date
            """.trimIndent()
        val items =
            jdbc.query(sql, params) { rs, _ ->
                IndicatorBody(
                    tradeDate = rs.date("trade_date"),
                    per = rs.decimal("per")?.toApi(),
                    pbr = rs.decimal("pbr")?.toApi(),
                    ma20 = rs.decimal("ma_20")?.toApi(),
                    ma60 = rs.decimal("ma_60")?.toApi(),
                    return1d = rs.decimal("return_1d")?.toApi(),
                    foreignNetBuyStreak = rs.intOrNull("foreign_net_buy_streak"),
                    downWeekStreak = rs.intOrNull("down_week_streak"),
                )
            }
        return IndicatorListBody(items)
    }

    fun themes(
        market: String,
        period: String,
    ): ThemeListBody {
        if (period !in THEME_PERIODS) throw ApiException.validation("period가 올바르지 않습니다.")
        val end = latestThemeDate(market) ?: asOfDate()
        val items = themeRows(market, windowStart(end, period), end, null)
        return ThemeListBody(market, period, items)
    }

    fun theme(
        id: UUID,
        period: String,
    ): ThemeDetailBody {
        if (period !in THEME_PERIODS) throw ApiException.validation("period가 올바르지 않습니다.")
        val header =
            one(
                "select id, code, name, description from themes where id = :id and status = 'active'",
                MapSqlParameterSource("id", id),
            ) { rs ->
                ThemeHeader(rs.uuid("id"), rs.getString("code"), rs.getString("name"), rs.getString("description"))
            } ?: throw ApiException.notFound()
        val end = latestThemeDateFor(id) ?: asOfDate()
        val row = themeRows(null, windowStart(end, period), end, id).firstOrNull()
        return ThemeDetailBody(
            id = header.id,
            code = header.code,
            name = header.name,
            tradeDate = end,
            flowAmount = row?.flowAmount,
            totalAmount = row?.totalAmount,
            memberCount = row?.memberCount ?: 0,
            description = header.description,
        )
    }

    fun themeMembers(
        id: UUID,
        cursor: String?,
    ): ThemeMemberPageBody {
        if (!themeExists(id)) throw ApiException.notFound()
        val params = MapSqlParameterSource("id", id).addValue("asOf", asOfDate()).addValue("limit", PAGE + 1)
        val cursorSql = symbolCursor(cursor, params)
        val rows =
            jdbc.query(
                """
                select s.id as stock_id, s.symbol, s.market_code, s.name, m.weight
                from theme_memberships m
                join stocks s on s.id = m.stock_id
                where m.theme_id = :id
                  and m.valid_from <= :asOf
                  and (m.valid_to is null or m.valid_to > :asOf)
                  $cursorSql
                order by s.symbol
                limit :limit
                """.trimIndent(),
                params,
            ) { rs, _ ->
                ThemeMemberBody(
                    rs.uuid("stock_id"),
                    rs.getString("symbol"),
                    rs.getString("market_code"),
                    rs.getString("name"),
                    rs.decimal("weight")?.toApi(),
                )
            }
        return page(rows) { Cursors.encode(it.symbol) }.let { (items, next) -> ThemeMemberPageBody(items, next) }
    }

    fun rotation(
        universe: String,
        period: String,
    ): RotationBody {
        if (period !in ROTATION_PERIODS) throw ApiException.validation("period가 올바르지 않습니다.")
        val rows =
            jdbc.query(
                """
                select s.id, s.code, s.name, m.rs_ratio, m.rs_momentum, m.quadrant, m.benchmark_code, m.trade_date
                from sector_daily_metrics m
                join sectors s on s.id = m.sector_id
                where m.universe = :universe
                  and s.status = 'active'
                  and m.trade_date = (
                    select max(trade_date) from sector_daily_metrics
                    where universe = :universe and trade_date <= :published
                  )
                order by s.name
                """.trimIndent(),
                publishedParams().addValue("universe", universe),
            ) { rs, _ ->
                RotationPointBody(
                    sectorId = rs.uuid("id"),
                    code = rs.getString("code"),
                    name = rs.getString("name"),
                    rsRatio = rs.decimal("rs_ratio")?.toApi(),
                    rsMomentum = rs.decimal("rs_momentum")?.toApi(),
                    quadrant = rs.getString("quadrant"),
                ) to rs.getString("benchmark_code") to rs.date("trade_date")
            }
        val tradeDate = rows.firstOrNull()?.second ?: asOfDate()
        val benchmark = rows.firstNotNullOfOrNull { it.first.second }
        return RotationBody(
            universe = universe,
            period = period,
            tradeDate = tradeDate,
            benchmarkCode = benchmark,
            points = rows.map { it.first.first },
        )
    }

    fun sector(
        id: UUID,
        period: String,
    ): SectorDetailBody {
        if (period !in ROTATION_PERIODS) throw ApiException.validation("period가 올바르지 않습니다.")
        val row =
            one(
                """
                select s.id, s.code, s.name, s.description, m.trade_date, m.member_count,
                       m.quadrant, m.rs_ratio, m.rs_momentum, m.benchmark_code
                from sectors s
                left join lateral (
                    select trade_date, member_count, quadrant, rs_ratio, rs_momentum, benchmark_code
                    from sector_daily_metrics
                    where sector_id = s.id and trade_date <= :published
                    order by trade_date desc, universe
                    limit 1
                ) m on true
                where s.id = :id and s.status = 'active'
                """.trimIndent(),
                publishedParams().addValue("id", id),
            ) { rs ->
                SectorDetailBody(
                    id = rs.uuid("id"),
                    code = rs.getString("code"),
                    name = rs.getString("name"),
                    description = rs.getString("description"),
                    tradeDate = rs.dateOrNull("trade_date") ?: asOfDate(),
                    memberCount = rs.intOrNull("member_count") ?: memberCount(id),
                    quadrant = rs.getString("quadrant"),
                    rsRatio = rs.decimal("rs_ratio")?.toApi(),
                    rsMomentum = rs.decimal("rs_momentum")?.toApi(),
                    benchmarkCode = rs.getString("benchmark_code"),
                )
            } ?: throw ApiException.notFound()
        return row
    }

    fun sectorMembers(
        id: UUID,
        cursor: String?,
    ): SectorMemberPageBody {
        if (!sectorExists(id)) throw ApiException.notFound()
        val params = MapSqlParameterSource("id", id).addValue("asOf", asOfDate()).addValue("limit", PAGE + 1)
        val cursorSql = symbolCursor(cursor, params)
        val rows =
            jdbc.query(
                """
                select s.id as stock_id, s.symbol, s.market_code, s.name
                from sector_memberships m
                join stocks s on s.id = m.stock_id
                where m.sector_id = :id
                  and m.valid_from <= :asOf
                  and (m.valid_to is null or m.valid_to > :asOf)
                  $cursorSql
                order by s.symbol
                limit :limit
                """.trimIndent(),
                params,
            ) { rs, _ ->
                SectorMemberBody(rs.uuid("stock_id"), rs.getString("symbol"), rs.getString("market_code"), rs.getString("name"))
            }
        return page(rows) { Cursors.encode(it.symbol) }.let { (items, next) -> SectorMemberPageBody(items, next) }
    }

    private fun themeRows(
        market: String?,
        start: LocalDate,
        end: LocalDate,
        themeId: UUID?,
    ): List<ThemeSnapshotBody> {
        val params =
            MapSqlParameterSource()
                .addValue("start", start)
                .addValue("end", end)
                .addValue("market", market)
                .addValue("themeId", themeId)
        val marketSql = if (market == null) "" else "and m.universe = :market"
        val themeSql = if (themeId == null) "" else "and th.id = :themeId"
        return jdbc.query(
            """
            select th.id, th.code, th.name,
                   sum(m.flow_amount) as flow_amount,
                   max(case when m.trade_date = :end then m.total_amount end) as total_amount,
                   coalesce(max(case when m.trade_date = :end then m.member_count end), 0) as member_count
            from themes th
            left join theme_daily_metrics m
              on m.theme_id = th.id
             and m.trade_date between :start and :end
             $marketSql
            where th.status = 'active'
            $themeSql
            group by th.id, th.code, th.name
            order by th.name
            """.trimIndent(),
            params,
        ) { rs, _ ->
            ThemeSnapshotBody(
                id = rs.uuid("id"),
                code = rs.getString("code"),
                name = rs.getString("name"),
                tradeDate = end,
                flowAmount = rs.decimal("flow_amount")?.toApi(),
                totalAmount = rs.decimal("total_amount")?.toApi(),
                memberCount = rs.getInt("member_count"),
            )
        }
    }

    private fun latestThemeDate(market: String): LocalDate? =
        jdbc
            .query(
                "select max(trade_date) as trade_date from theme_daily_metrics where universe = :market and trade_date <= :published",
                publishedParams().addValue("market", market),
            ) { rs, _ -> rs.dateOrNull("trade_date") }
            .firstOrNull()

    private fun latestThemeDateFor(id: UUID): LocalDate? =
        jdbc
            .query(
                "select max(trade_date) as trade_date from theme_daily_metrics where theme_id = :id and trade_date <= :published",
                publishedParams().addValue("id", id),
            ) { rs, _ -> rs.dateOrNull("trade_date") }
            .firstOrNull()

    private fun latestTagDate(stockId: UUID): LocalDate? =
        jdbc
            .query(
                "select max(trade_date) as trade_date from stock_daily_tags where stock_id = :id and trade_date <= :published",
                publishedParams().addValue("id", stockId),
            ) { rs, _ -> rs.dateOrNull("trade_date") }
            .firstOrNull()

    private fun correctedTags(
        stockId: UUID,
        date: LocalDate,
        version: Int,
    ): List<TagDetailBody> =
        jdbc.query(
            """
            select tag_code, label, trade_date, rule_version, explanation, evidence::text as evidence
            from snapshot_tag_facts
            where as_of_date = :published and snapshot_version = :version
              and stock_id = :id and trade_date = :date
            order by tag_code
            """.trimIndent(),
            publishedParams().addValue("version", version).addValue("id", stockId).addValue("date", date),
        ) { rs, _ ->
            TagDetailBody(
                tagCode = rs.getString("tag_code"),
                label = rs.getString("label"),
                tradeDate = rs.date("trade_date"),
                ruleVersion = rs.getInt("rule_version"),
                explanation = rs.getString("explanation"),
                evidence = evidence(rs.getString("evidence")),
                corrected = true,
            )
        }

    private fun publishedDate(): LocalDate = PublishedAsOf.current().asOfDate

    private fun publishedParams(): MapSqlParameterSource = MapSqlParameterSource("published", publishedDate())

    private fun cap(date: LocalDate): LocalDate {
        val bound = publishedDate()
        return if (date.isAfter(bound)) bound else date
    }

    private fun themeExists(id: UUID): Boolean = count("select count(*) from themes where id = :id and status = 'active'", id) > 0

    private fun sectorExists(id: UUID): Boolean = count("select count(*) from sectors where id = :id and status = 'active'", id) > 0

    private fun memberCount(sectorId: UUID): Int =
        jdbc.queryForObject(
            """
            select count(*) from sector_memberships
            where sector_id = :id and valid_from <= :asOf and (valid_to is null or valid_to > :asOf)
            """.trimIndent(),
            MapSqlParameterSource("id", sectorId).addValue("asOf", asOfDate()),
            Int::class.java,
        ) ?: 0

    private fun count(
        sql: String,
        id: UUID,
    ): Int = jdbc.queryForObject(sql, MapSqlParameterSource("id", id), Int::class.java) ?: 0

    private fun symbolCursor(
        cursor: String?,
        params: MapSqlParameterSource,
    ): String {
        if (cursor == null) return ""
        val (symbol) = Cursors.decode(cursor, 1)
        params.addValue("symbol", symbol)
        return "and s.symbol > :symbol"
    }

    private fun evidence(raw: String?): Map<String, Any?> {
        if (raw.isNullOrBlank()) return emptyMap()
        val parsed: Map<String, Any?> = mapper.readValue(raw, object : TypeReference<Map<String, Any?>>() {})
        return parsed.filterKeys { it in evidenceKeys }
    }

    fun search(query: String): StockSearchBody {
        val q = query.trim()
        if (q.isEmpty() || q.length > 40 || q.any { it == '%' || it == '_' }) {
            throw ApiException.validation("검색어가 올바르지 않습니다.")
        }
        val rows =
            jdbc.query(
                """
                select s.id, s.market_code, s.symbol, s.name
                from stocks s
                where s.status = 'listed'
                  and (upper(s.symbol) = upper(:q) or s.name = :q or s.name like :like)
                order by case
                    when upper(s.symbol) = upper(:q) then 0
                    when s.name = :q then 1
                    else 2
                end, s.symbol
                limit 20
                """.trimIndent(),
                publishedParams().addValue("q", q).addValue("like", "%$q%"),
            ) { rs, _ ->
                StockBody(
                    id = rs.uuid("id"),
                    market = rs.getString("market_code"),
                    symbol = rs.getString("symbol"),
                    name = rs.getString("name"),
                    currency = "",
                    status = "listed",
                    quoteDelaySeconds = 0,
                )
            }
        val quotes = quotes(rows.map { it.id })
        return StockSearchBody(
            rows.map { row ->
                val quote = quotes[row.id]
                StockSearchHitBody(
                    id = row.id,
                    market = row.market,
                    symbol = row.symbol,
                    name = row.name,
                    tradeDate = quote?.tradeDate,
                    lastClose = quote?.close?.toApi(),
                )
            },
        )
    }

    private fun weeklyIndicators(
        stockId: UUID,
        from: LocalDate?,
        to: LocalDate?,
    ): IndicatorListBody {
        if (from != null && to != null && from.isAfter(to)) throw ApiException.validation("기간이 올바르지 않습니다.")
        val closes =
            jdbc.query(
                """
                select bucket, close
                from daily_candles
                where stock_id = :id and bucket <= :published
                order by bucket
                """.trimIndent(),
                publishedParams().addValue("id", stockId),
            ) { rs, _ -> rs.date("bucket") to rs.decimal("close")!! }
        val weeks =
            closes
                .groupBy { it.first.with(WeekFields.ISO.dayOfWeek(), 1) }
                .values
                .map { group -> group.maxBy { it.first } }
                .sortedBy { it.first }
        val rows =
            weeks.mapIndexed { index, week ->
                IndicatorBody(
                    tradeDate = week.first,
                    per = null,
                    pbr = null,
                    ma20 = meanClose(weeks, index, 20),
                    ma60 = meanClose(weeks, index, 60),
                    return1d = null,
                    foreignNetBuyStreak = null,
                    downWeekStreak = null,
                )
            }
        val end = cap(to ?: publishedDate())
        val start = from
        val filtered =
            rows.filter { row ->
                !row.tradeDate.isAfter(end) && (start == null || !row.tradeDate.isBefore(start))
            }
        val page = if (start == null && to == null) filtered.takeLast(20) else filtered
        return IndicatorListBody(page)
    }

    private fun meanClose(
        weeks: List<Pair<LocalDate, BigDecimal>>,
        index: Int,
        window: Int,
    ): String? {
        if (index + 1 < window) return null
        val slice = weeks.subList(index + 1 - window, index + 1).map { it.second }
        val total = slice.fold(BigDecimal.ZERO) { acc, value -> acc.add(value) }
        return total.divide(BigDecimal(window), 4, java.math.RoundingMode.HALF_UP).toApi()
    }

    private val evidenceKeys = setOf("streakDays", "streakWeeks", "lastTradeDate")

    private fun weekly(days: List<CandleRow>): List<CandleRow> {
        if (days.isEmpty()) return emptyList()
        return days.groupBy { it.date.with(WeekFields.ISO.dayOfWeek(), 1) }.values.map { group ->
            val amount =
                if (group.all { it.amount != null }) {
                    group.fold(BigDecimal.ZERO) { acc, row -> acc.add(row.amount ?: BigDecimal.ZERO) }
                } else {
                    null
                }
            CandleRow(
                date = group.maxBy { it.date }.date,
                open = group.minBy { it.date }.open,
                high = group.maxOf { it.high },
                low = group.minOf { it.low },
                close = group.maxBy { it.date }.close,
                volume = group.fold(BigDecimal.ZERO) { acc, row -> acc.add(row.volume) },
                amount = amount,
            )
        }
    }

    private fun stockMapper(): (ResultSet, Int) -> StockBody =
        { rs, _ ->
            StockBody(
                id = rs.uuid("id"),
                market = rs.getString("market_code"),
                symbol = rs.getString("symbol"),
                name = rs.getString("name"),
                currency = rs.getString("currency"),
                status = rs.getString("status"),
                quoteDelaySeconds = rs.getInt("quote_delay_seconds"),
            )
        }

    private fun candleMapper(): (ResultSet, Int) -> CandleRow =
        { rs, _ ->
            CandleRow(
                rs.date("bucket"),
                rs.decimal("open")!!,
                rs.decimal("high")!!,
                rs.decimal("low")!!,
                rs.decimal("close")!!,
                rs.decimal("volume")!!,
                rs.decimal("amount"),
            )
        }

    private fun filingMapper(): (ResultSet, Int) -> FilingBody =
        { rs, _ ->
            FilingBody(
                id = rs.uuid("id"),
                stockId = rs.uuidOrNull("stock_id"),
                source = rs.getString("source"),
                sourceFilingId = rs.getString("source_filing_id"),
                formType = rs.getString("form_type"),
                title = rs.getString("title"),
                filedAt = rs.time("filed_at"),
                url = rs.getString("url"),
                summary = rs.getString("summary"),
            )
        }

    private fun <T> one(
        sql: String,
        params: MapSqlParameterSource,
        map: (ResultSet, Int) -> T,
    ): T? = jdbc.query(sql, params, map).firstOrNull()

    private fun <T> one(
        sql: String,
        params: MapSqlParameterSource,
        map: (ResultSet) -> T,
    ): T? = jdbc.query(sql, params) { rs, _ -> map(rs) }.firstOrNull()

    private fun <T> page(
        rows: List<T>,
        cursorOf: (T) -> String,
    ): Pair<List<T>, String?> {
        if (rows.size <= PAGE) return rows to null
        val items = rows.take(PAGE)
        return items to cursorOf(items.last())
    }

    private data class ThemeHeader(
        val id: UUID,
        val code: String,
        val name: String,
        val description: String?,
    )

    private data class CandleRow(
        val date: LocalDate,
        val open: BigDecimal,
        val high: BigDecimal,
        val low: BigDecimal,
        val close: BigDecimal,
        val volume: BigDecimal,
        val amount: BigDecimal?,
    ) {
        fun toBody() = CandleBody(date, open.toApi(), high.toApi(), low.toApi(), close.toApi(), volume.toApi(), amount?.toApi())
    }

    companion object {
        private const val PAGE = 20
        private val RANGES = setOf("1D", "5D", "1M", "3M", "6M", "1Y", "5Y")
        private val THEME_PERIODS = setOf("1D", "1W", "1M", "3M", "6M", "1Y")
        private val ROTATION_PERIODS = setOf("1M", "3M", "6M", "1Y")
        private val STOCK_SQL =
            """
            select s.id, s.market_code, s.symbol, s.name, s.currency, s.status, m.quote_delay_seconds
            from stocks s
            join markets m on m.code = s.market_code
            """.trimIndent()
    }
}

private fun ResultSet.uuid(column: String): UUID = getObject(column, UUID::class.java)

private fun ResultSet.uuidOrNull(column: String): UUID? = getObject(column) as UUID?

private fun ResultSet.date(column: String): LocalDate = getObject(column, LocalDate::class.java)

private fun ResultSet.dateOrNull(column: String): LocalDate? = getObject(column, LocalDate::class.java)

private fun ResultSet.decimal(column: String): BigDecimal? = getBigDecimal(column)

private fun ResultSet.intOrNull(column: String): Int? = (getObject(column) as Number?)?.toInt()

private fun ResultSet.time(column: String): OffsetDateTime = timeOrNull(column) ?: error("null $column")

private fun ResultSet.timeOrNull(column: String): OffsetDateTime? {
    val value = getObject(column) ?: return null
    return when (value) {
        is OffsetDateTime -> value
        is Instant -> value.atOffset(ZoneOffset.UTC)
        is java.sql.Timestamp -> value.toInstant().atOffset(ZoneOffset.UTC)
        else -> error("unsupported time ${value.javaClass.name}")
    }
}
