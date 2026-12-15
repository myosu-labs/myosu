package myosu.market

import myosu.snapshot.PublishPointerStore
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate
import org.springframework.security.crypto.password.PasswordEncoder
import org.springframework.stereotype.Component
import org.springframework.transaction.annotation.Transactional
import java.math.BigDecimal
import java.math.RoundingMode
import java.sql.Types
import java.time.DayOfWeek
import java.time.LocalDate
import java.time.OffsetDateTime
import java.time.temporal.WeekFields
import java.util.UUID

@Component
@ConditionalOnProperty(name = ["myosu.seed.enabled"], havingValue = "true")
class MockMarketSeeder(
    private val jdbc: NamedParameterJdbcTemplate,
    private val passwords: PasswordEncoder,
    private val pointer: PublishPointerStore,
) {
    @Transactional
    fun seedIfEmpty() {
        val count = jdbc.queryForObject("select count(*) from stocks", emptyMap<String, Any>(), Int::class.java) ?: 0
        if (count > 0) {
            insertDemoUserIfMissing()
            ensureCorrectedShipTag()
            return
        }
        val days = businessDays(LocalDate.of(2025, 10, 6), LAST)
        check(days.last() == LAST)
        val weeks = days.map { it.with(WeekFields.ISO.dayOfWeek(), 1) }.toSet()
        check(weeks.size >= 60)
        val previous = days[days.lastIndex - 1]
        insertReference()
        val series = stocks.map { stock -> stock to candles(stock, days) }
        series.forEach { (stock, rows) ->
            insertStock(stock)
            rows.forEach { insertCandle(stock.id, it) }
            insertIndicator(stock, rows)
        }
        insertTags(previous)
        insertFlows(days.takeLast(5))
        insertFilings()
        insertThemeMetrics(days.takeLast(15))
        insertSectorMetrics()
        insertMacro(days.takeLast(10))
        insertFx(days.takeLast(10))
        insertDemoUserIfMissing()
        pointer.ensureSeedPublished(LAST)
        ensureCorrectedShipTag()
    }

    fun ensureCorrectedShipTag() {
        val evidence = """{"streakDays":5,"lastTradeDate":"2026-11-27"}"""
        val explanation = "외국인 순매수가 5거래일 연속입니다. 이 문장은 정정된 스냅샷의 사실만 말합니다."
        jdbc.update(
            """
            insert into stock_daily_tags (stock_id, trade_date, tag_code, rule_version, evidence, computed_at)
            values (:stock, :date, 'foreign_net_buy_5d', 1, cast(:evidence as jsonb), :at)
            on conflict (stock_id, trade_date, tag_code) do nothing
            """.trimIndent(),
            mapOf("stock" to SHIP, "date" to LAST, "evidence" to evidence, "at" to AT),
        )
        jdbc.update(
            """
            insert into tag_explanations
                (id, stock_id, tag_code, input_hash, explanation, model, valid_from, valid_to, created_at)
            values (:id, :stock, 'foreign_net_buy_5d', :hash, :explanation, 'mock', :date, null, :at)
            on conflict (stock_id, tag_code, input_hash) do nothing
            """.trimIndent(),
            mapOf(
                "id" to UUID.randomUUID(),
                "stock" to SHIP,
                "hash" to "foreign_net_buy_5d:$evidence",
                "explanation" to explanation,
                "date" to LAST,
                "at" to AT,
            ),
        )
        jdbc.update(
            """
            insert into snapshot_generations (as_of_date, snapshot_version, status, corrected, created_at)
            values (:date, 2, 'published', true, :at)
            on conflict (as_of_date, snapshot_version) do update
            set status = 'published', corrected = true
            """.trimIndent(),
            mapOf("date" to LAST, "at" to AT),
        )
        jdbc.update(
            """
            insert into snapshot_tag_facts (
                as_of_date, snapshot_version, stock_id, tag_code, trade_date,
                label, explanation, rule_version, evidence, corrected
            )
            values (
                :date, 2, :stock, 'foreign_net_buy_5d', :date,
                '외국인 5일 연속 순매수', :explanation, 1, cast(:evidence as jsonb), true
            )
            on conflict (as_of_date, snapshot_version, stock_id, tag_code, trade_date) do update
            set corrected = true, explanation = excluded.explanation, evidence = excluded.evidence
            """.trimIndent(),
            mapOf("date" to LAST, "stock" to SHIP, "explanation" to explanation, "evidence" to evidence),
        )
        jdbc.update(
            """
            update published_pointer
            set snapshot_version = 2
            where id = 1 and as_of_date = :date and snapshot_version = 1
            """.trimIndent(),
            mapOf("date" to LAST),
        )
    }

    private fun insertDemoUserIfMissing() {
        val existing =
            jdbc.queryForObject(
                "select count(*) from users where email = 'demo@myosu.local'",
                emptyMap<String, Any>(),
                Int::class.java,
            ) ?: 0
        if (existing > 0) return
        insertDemoUser()
    }

    private fun insertDemoUser() {
        val userId = UUID.fromString("aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa")
        jdbc.update(
            """
            insert into users (id, email, display_name, status, created_at, updated_at)
            values (:id, 'demo@myosu.local', '데모', 'active', :at, :at)
            """.trimIndent(),
            mapOf("id" to userId, "at" to AT),
        )
        jdbc.update(
            """
            insert into auth_identities (id, user_id, provider, provider_subject, password_hash, created_at)
            values (:id, :userId, 'email', 'demo@myosu.local', :hash, :at)
            """.trimIndent(),
            mapOf(
                "id" to UUID.fromString("aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaab"),
                "userId" to userId,
                "hash" to passwords.encode("password12"),
                "at" to AT,
            ),
        )
        jdbc.update(
            """
            insert into watchlists (id, user_id, name, is_primary, created_at)
            values (:id, :userId, '관심종목', true, :at)
            """.trimIndent(),
            mapOf(
                "id" to UUID.fromString("aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaac"),
                "userId" to userId,
                "at" to AT,
            ),
        )
    }

    private fun insertReference() {
        jdbc.update(
            """
            insert into markets (code, name, timezone, currency, quote_delay_seconds) values
            ('KR', '국내', 'Asia/Seoul', 'KRW', 0),
            ('US', '미국', 'America/New_York', 'USD', 900)
            """.trimIndent(),
            emptyMap<String, Any>(),
        )
        jdbc.update(
            """
            insert into market_holidays (market_code, holiday_date, name)
            values ('KR', '2026-01-01', '신정')
            """.trimIndent(),
            emptyMap<String, Any>(),
        )
        jdbc.update(
            """
            insert into macro_assets (code, name, asset_class, currency, source) values
            ('KOSPI', '코스피', 'equity_index', 'KRW', 'mock'),
            ('KOSDAQ', '코스닥', 'equity_index', 'KRW', 'mock'),
            ('GOLD', '금', 'gold', 'USD', null),
            ('BTC', '비트코인', 'crypto', 'USD', null)
            """.trimIndent(),
            emptyMap<String, Any>(),
        )
        themes.forEach { theme ->
            jdbc.update(
                """
                insert into themes (id, code, name, description, status, created_at)
                values (:id, :code, :name, :description, 'active', :at)
                """.trimIndent(),
                mapOf(
                    "id" to theme.id,
                    "code" to theme.code,
                    "name" to theme.name,
                    "description" to theme.description,
                    "at" to AT,
                ),
            )
        }
        sectors.forEach { sector ->
            jdbc.update(
                """
                insert into sectors (id, code, name, description, status, created_at)
                values (:id, :code, :name, :description, 'active', :at)
                """.trimIndent(),
                mapOf(
                    "id" to sector.id,
                    "code" to sector.code,
                    "name" to sector.name,
                    "description" to sector.description,
                    "at" to AT,
                ),
            )
        }
        jdbc.update(
            """
            insert into tag_definitions (code, label, rule_version, description, active) values
            ('foreign_net_buy_5d', '외국인 5일 연속 순매수', 1, '외국인 순매수가 5거래일 연속인 날.', true),
            ('down_weeks_12', '12주 연속 하락', 1, '주간 종가가 12주 연속 하락한 날.', true)
            """.trimIndent(),
            emptyMap<String, Any>(),
        )
    }

    private fun insertStock(stock: SeedStock) {
        jdbc.update(
            """
            insert into stocks (id, market_code, symbol, name, name_en, currency, asset_class, status, created_at, updated_at)
            values (:id, :market, :symbol, :name, :nameEn, :currency, 'equity', 'listed', :at, :at)
            """.trimIndent(),
            mapOf(
                "id" to stock.id,
                "market" to stock.market,
                "symbol" to stock.symbol,
                "name" to stock.name,
                "nameEn" to stock.nameEn,
                "currency" to stock.currency,
                "at" to AT,
            ),
        )
        jdbc.update(
            """
            insert into sector_memberships (sector_id, stock_id, valid_from, valid_to, source)
            values (:sector, :stock, '2026-01-01', null, 'manual')
            """.trimIndent(),
            mapOf("sector" to stock.sectorId, "stock" to stock.id),
        )
    }

    private fun insertCandle(
        stockId: UUID,
        row: Candle,
    ) {
        jdbc.update(
            """
            insert into daily_candles
            (stock_id, bucket, open, high, low, close, volume, amount, price_basis, source, ingested_at)
            values (:stock, :bucket, :open, :high, :low, :close, :volume, :amount, 'raw', 'mock', :at)
            """.trimIndent(),
            mapOf(
                "stock" to stockId,
                "bucket" to row.date,
                "open" to row.open,
                "high" to row.high,
                "low" to row.low,
                "close" to row.close,
                "volume" to row.volume,
                "amount" to row.amount,
                "at" to AT,
            ),
        )
    }

    private fun insertIndicator(
        stock: SeedStock,
        rows: List<Candle>,
    ) {
        val closes = rows.map { it.close }
        val last = closes.last()
        val prev = closes[closes.lastIndex - 1]
        jdbc.update(
            """
            insert into daily_indicators
            (stock_id, trade_date, per, pbr, ma_20, ma_60, return_1d, foreign_net_buy_streak, down_week_streak, computed_at)
            values (:stock, :date, null, null, :ma20, :ma60, :ret, :foreignStreak, :downWeeks, :at)
            """.trimIndent(),
            MapSqlParameterSource()
                .addValue("stock", stock.id)
                .addValue("date", LAST)
                .addValue("ma20", average(closes.takeLast(20)))
                .addValue("ma60", average(closes.takeLast(60)))
                .addValue("ret", last.subtract(prev).divide(prev, 6, RoundingMode.HALF_UP))
                .addValue("foreignStreak", if (stock.symbol == "005930") 5 else null, Types.INTEGER)
                .addValue("downWeeks", if (stock.symbol == "000660") 12 else null, Types.INTEGER)
                .addValue("at", AT),
        )
    }

    private fun insertTags(previous: LocalDate) {
        tag(
            stockId = SAMSUNG,
            date = LAST,
            code = "foreign_net_buy_5d",
            evidence = """{"streakDays":5,"lastTradeDate":"2026-11-27"}""",
            explanation = "외국인 순매수가 5거래일 연속입니다. 이 문장은 그 사실만 말합니다.",
        )
        tagRow(HYNIX, previous, "down_weeks_12", """{"streakWeeks":12}""")
        tagRow(HYNIX, LAST, "down_weeks_12", """{"streakWeeks":12}""")
        explain(
            HYNIX,
            "down_weeks_12",
            """{"streakWeeks":12}""",
            previous,
            "주간 종가가 12주 연속 하락했습니다. 이 문장은 그 사실만 말합니다.",
        )
        memberships.forEach { (themeId, stockId) ->
            jdbc.update(
                """
                insert into theme_memberships (theme_id, stock_id, valid_from, valid_to, weight, source)
                values (:theme, :stock, '2026-01-01', null, null, 'manual')
                """.trimIndent(),
                mapOf("theme" to themeId, "stock" to stockId),
            )
        }
        jdbc.update(
            """
            insert into instrument_codes (stock_id, vendor, code) values
            (:stock, 'kis', '005930'),
            (:stock, 'dart', '00126380')
            """.trimIndent(),
            mapOf("stock" to SAMSUNG),
        )
    }

    private fun tag(
        stockId: UUID,
        date: LocalDate,
        code: String,
        evidence: String,
        explanation: String,
    ) {
        tagRow(stockId, date, code, evidence)
        explain(stockId, code, evidence, date, explanation)
    }

    private fun tagRow(
        stockId: UUID,
        date: LocalDate,
        code: String,
        evidence: String,
    ) {
        jdbc.update(
            """
            insert into stock_daily_tags (stock_id, trade_date, tag_code, rule_version, evidence, computed_at)
            values (:stock, :date, :code, 1, cast(:evidence as jsonb), :at)
            """.trimIndent(),
            mapOf("stock" to stockId, "date" to date, "code" to code, "evidence" to evidence, "at" to AT),
        )
    }

    private fun explain(
        stockId: UUID,
        code: String,
        evidence: String,
        date: LocalDate,
        explanation: String,
    ) {
        jdbc.update(
            """
            insert into tag_explanations
            (id, stock_id, tag_code, input_hash, explanation, model, valid_from, valid_to, created_at)
            values (:id, :stock, :code, :hash, :explanation, 'mock', :date, null, :at)
            """.trimIndent(),
            mapOf(
                "id" to UUID.randomUUID(),
                "stock" to stockId,
                "code" to code,
                "hash" to "$code:$evidence",
                "explanation" to explanation,
                "date" to date,
                "at" to AT,
            ),
        )
    }

    private fun insertFlows(days: List<LocalDate>) {
        days.forEach { date ->
            flow(date, "individual", "1200", "1800", "-600", "84000000", "126000000", "-42000000")
            flow(date, "foreign", "2100", "900", "1200", "147000000", "63000000", "84000000")
            flow(date, "institution", "400", "350", "50", "28000000", "24500000", "3500000")
        }
    }

    private fun flow(
        date: LocalDate,
        type: String,
        buyQty: String,
        sellQty: String,
        netQty: String,
        buyAmt: String,
        sellAmt: String,
        netAmt: String,
    ) {
        jdbc.update(
            """
            insert into investor_flows
            (stock_id, trade_date, investor_type, buy_quantity, sell_quantity, net_quantity,
             buy_amount, sell_amount, net_amount, source, ingested_at)
            values (:stock, :date, :type, :buyQty, :sellQty, :netQty, :buyAmt, :sellAmt, :netAmt, 'mock', :at)
            """.trimIndent(),
            mapOf(
                "stock" to SAMSUNG,
                "date" to date,
                "type" to type,
                "buyQty" to BigDecimal(buyQty),
                "sellQty" to BigDecimal(sellQty),
                "netQty" to BigDecimal(netQty),
                "buyAmt" to BigDecimal(buyAmt),
                "sellAmt" to BigDecimal(sellAmt),
                "netAmt" to BigDecimal(netAmt),
                "at" to AT,
            ),
        )
    }

    private fun insertFilings() {
        jdbc.update(
            """
            insert into filings
            (id, stock_id, source, source_filing_id, form_type, title, filed_at, period_end, url, summary, summary_input_hash, ingested_at)
            values
            (:dart, :samsung, 'DART', '20261127000001', '대량보유', '주식등의대량보유상황보고서', :filed, '2026-11-27',
             'https://dart.fss.or.kr', '외국인 보유 비율이 공시되었습니다. 매수나 매도 의견이 아닙니다.', 'dart-mock-1', :at),
            (:edgar, :aapl, 'EDGAR', '0000320193-26-000099', '10-Q', 'Quarterly report', :filed, '2026-09-30',
             'https://www.sec.gov/edgar', '분기 매출이 공시 수치로 기재되어 있습니다. 매수나 매도 의견이 아닙니다.', 'edgar-mock-1', :at)
            """.trimIndent(),
            mapOf(
                "dart" to DART,
                "edgar" to EDGAR,
                "samsung" to SAMSUNG,
                "aapl" to AAPL,
                "filed" to OffsetDateTime.parse("2026-11-27T01:00:00Z"),
                "at" to AT,
            ),
        )
    }

    private fun insertThemeMetrics(days: List<LocalDate>) {
        themes.forEachIndexed { themeIndex, theme ->
            val members = memberships.count { it.first == theme.id }
            days.forEachIndexed { dayIndex, date ->
                jdbc.update(
                    """
                    insert into theme_daily_metrics
                    (theme_id, trade_date, universe, flow_amount, total_amount, member_count, computed_at)
                    values (:theme, :date, 'KR', :flow, :total, :members, :at)
                    """.trimIndent(),
                    mapOf(
                        "theme" to theme.id,
                        "date" to date,
                        "flow" to BigDecimal(1_000_000L * (themeIndex + 1) * (dayIndex + 1)),
                        "total" to BigDecimal("50000000000"),
                        "members" to members,
                        "at" to AT,
                    ),
                )
            }
        }
    }

    private fun insertSectorMetrics() {
        sectors.forEach { sector ->
            val members = stocks.count { it.sectorId == sector.id }
            jdbc.update(
                """
                insert into sector_daily_metrics
                (sector_id, trade_date, universe, member_count, rs_ratio, rs_momentum, quadrant, benchmark_code, computed_at)
                values (:id, :date, :universe, :members, :ratio, :momentum, :quadrant, :benchmark, :at)
                """.trimIndent(),
                mapOf(
                    "id" to sector.id,
                    "date" to LAST,
                    "universe" to sector.universe,
                    "members" to members,
                    "ratio" to BigDecimal(sector.ratio),
                    "momentum" to BigDecimal(sector.momentum),
                    "quadrant" to sector.quadrant,
                    "benchmark" to sector.benchmark,
                    "at" to AT,
                ),
            )
        }
    }

    private fun insertMacro(days: List<LocalDate>) {
        var kospi = BigDecimal("2500")
        var kosdaq = BigDecimal("740")
        days.forEach { date ->
            kospi = kospi.add(BigDecimal("3"))
            kosdaq = kosdaq.add(BigDecimal("1"))
            macro("KOSPI", date, kospi)
            macro("KOSDAQ", date, kosdaq)
        }
    }

    private fun macro(
        code: String,
        date: LocalDate,
        value: BigDecimal,
    ) {
        jdbc.update(
            """
            insert into macro_daily (asset_code, bucket, value, source, ingested_at)
            values (:code, :date, :value, 'mock', :at)
            """.trimIndent(),
            mapOf("code" to code, "date" to date, "value" to value, "at" to AT),
        )
    }

    private fun insertFx(days: List<LocalDate>) {
        var rate = BigDecimal("1400")
        days.forEach { date ->
            rate = rate.subtract(BigDecimal("0.400000"))
            jdbc.update(
                """
                insert into fx_rates (pair, rate_date, rate, source, ingested_at)
                values ('USDKRW', :date, :rate, 'mock', :at)
                """.trimIndent(),
                mapOf("date" to date, "rate" to rate, "at" to AT),
            )
        }
    }

    private fun candles(
        stock: SeedStock,
        days: List<LocalDate>,
    ): List<Candle> {
        var price = BigDecimal(stock.start)
        val step = BigDecimal(stock.step)
        val volume = BigDecimal(stock.volume)
        val wobble = if (stock.currency == "KRW") BigDecimal("10") else BigDecimal("0.20")
        return days.map { date ->
            val open = price
            val close = open.add(step).max(BigDecimal.ONE)
            val high = open.max(close).add(wobble)
            val low = open.min(close).subtract(wobble).max(BigDecimal("0.01"))
            price = close
            Candle(date, open, high, low, close, volume, close.multiply(volume))
        }
    }

    private fun average(values: List<BigDecimal>): BigDecimal =
        values.fold(BigDecimal.ZERO, BigDecimal::add).divide(BigDecimal(values.size), 4, RoundingMode.HALF_UP)

    private fun businessDays(
        start: LocalDate,
        end: LocalDate,
    ): List<LocalDate> {
        val days = mutableListOf<LocalDate>()
        var cursor = start
        while (!cursor.isAfter(end)) {
            if (cursor.dayOfWeek != DayOfWeek.SATURDAY && cursor.dayOfWeek != DayOfWeek.SUNDAY) days.add(cursor)
            cursor = cursor.plusDays(1)
        }
        return days
    }

    private data class Candle(
        val date: LocalDate,
        val open: BigDecimal,
        val high: BigDecimal,
        val low: BigDecimal,
        val close: BigDecimal,
        val volume: BigDecimal,
        val amount: BigDecimal,
    )

    private data class SeedStock(
        val id: UUID,
        val market: String,
        val symbol: String,
        val name: String,
        val nameEn: String?,
        val currency: String,
        val start: String,
        val step: String,
        val volume: String,
        val sectorId: UUID,
    )

    private data class SeedTheme(
        val id: UUID,
        val code: String,
        val name: String,
        val description: String,
    )

    private data class SeedSector(
        val id: UUID,
        val code: String,
        val name: String,
        val description: String,
        val universe: String,
        val quadrant: String,
        val ratio: String,
        val momentum: String,
        val benchmark: String,
    )

    companion object {
        val LAST: LocalDate = LocalDate.of(2026, 11, 27)
        val AT: OffsetDateTime = OffsetDateTime.parse("2026-11-27T07:30:00Z")
        val SAMSUNG: UUID = UUID.fromString("11111111-1111-4111-8111-111111111111")
        val HYNIX: UUID = UUID.fromString("22222222-2222-4222-8222-222222222222")
        val NAVER: UUID = UUID.fromString("33333333-3333-4333-8333-333333333333")
        val HYUNDAI: UUID = UUID.fromString("44444444-4444-4444-8444-444444444444")
        val SHIP: UUID = UUID.fromString("55555555-5555-4555-8555-555555555555")
        val LGES: UUID = UUID.fromString("66666666-6666-4666-8666-666666666666")
        val AAPL: UUID = UUID.fromString("77777777-7777-4777-8777-777777777777")
        val THEME_AI: UUID = UUID.fromString("10000000-0000-4000-8000-000000000001")
        val THEME_MEMORY: UUID = UUID.fromString("10000000-0000-4000-8000-000000000002")
        val THEME_BATTERY: UUID = UUID.fromString("10000000-0000-4000-8000-000000000003")
        val THEME_SHIP: UUID = UUID.fromString("10000000-0000-4000-8000-000000000004")
        val SECTOR_SEMI: UUID = UUID.fromString("20000000-0000-4000-8000-000000000001")
        val SECTOR_AUTO: UUID = UUID.fromString("20000000-0000-4000-8000-000000000002")
        val SECTOR_INTERNET: UUID = UUID.fromString("20000000-0000-4000-8000-000000000003")
        val SECTOR_SHIP: UUID = UUID.fromString("20000000-0000-4000-8000-000000000004")
        val SECTOR_US: UUID = UUID.fromString("20000000-0000-4000-8000-000000000005")
        val DART: UUID = UUID.fromString("30000000-0000-4000-8000-000000000001")
        val EDGAR: UUID = UUID.fromString("30000000-0000-4000-8000-000000000002")

        private val themes =
            listOf(
                SeedTheme(THEME_AI, "ai", "AI", "인공지능 이야기 묶음."),
                SeedTheme(THEME_MEMORY, "memory", "메모리", "메모리 반도체 이야기 묶음."),
                SeedTheme(THEME_BATTERY, "battery", "2차전지", "2차전지 이야기 묶음."),
                SeedTheme(THEME_SHIP, "shipbuilding", "조선", "조선 이야기 묶음."),
            )
        private val sectors =
            listOf(
                SeedSector(SECTOR_SEMI, "semiconductor", "반도체", "반도체 업종.", "KR", "leading", "104.200000", "101.500000", "KOSPI"),
                SeedSector(SECTOR_AUTO, "auto", "자동차", "자동차 업종.", "KR", "lagging", "96.100000", "97.400000", "KOSPI"),
                SeedSector(SECTOR_INTERNET, "internet", "인터넷", "인터넷 업종.", "KR", "improving", "99.200000", "102.100000", "KOSPI"),
                SeedSector(SECTOR_SHIP, "ship", "조선", "조선 업종.", "KR", "weakening", "101.400000", "98.200000", "KOSPI"),
                SeedSector(SECTOR_US, "us-tech", "미국 기술", "미국 기술 업종.", "US", "leading", "103.000000", "100.400000", "SPX"),
            )
        private val stocks =
            listOf(
                SeedStock(SAMSUNG, "KR", "005930", "삼성전자", "Samsung Electronics", "KRW", "70000", "80", "1000000", SECTOR_SEMI),
                SeedStock(HYNIX, "KR", "000660", "SK하이닉스", "SK hynix", "KRW", "180000", "-50", "400000", SECTOR_SEMI),
                SeedStock(NAVER, "KR", "035420", "NAVER", "NAVER", "KRW", "210000", "20", "200000", SECTOR_INTERNET),
                SeedStock(HYUNDAI, "KR", "005380", "현대차", "Hyundai Motor", "KRW", "230000", "10", "150000", SECTOR_AUTO),
                SeedStock(SHIP, "KR", "009540", "HD한국조선해양", "HD Korea Shipbuilding", "KRW", "320000", "40", "80000", SECTOR_SHIP),
                SeedStock(LGES, "KR", "373220", "LG에너지솔루션", "LG Energy Solution", "KRW", "400000", "-30", "120000", SECTOR_AUTO),
                SeedStock(AAPL, "US", "AAPL", "애플", "Apple", "USD", "220", "0.15", "50000000", SECTOR_US),
            )
        private val memberships =
            listOf(
                THEME_AI to SAMSUNG,
                THEME_AI to NAVER,
                THEME_MEMORY to SAMSUNG,
                THEME_MEMORY to HYNIX,
                THEME_BATTERY to LGES,
                THEME_SHIP to SHIP,
            )
    }
}
