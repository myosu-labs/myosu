package myosu.market

import myosu.api.AddWatchItemRequest
import myosu.api.CandleSeriesBody
import myosu.api.FilingBody
import myosu.api.FilingPageBody
import myosu.api.FlowListBody
import myosu.api.HomeBody
import myosu.api.IndicatorListBody
import myosu.api.RotationBody
import myosu.api.SectorDetailBody
import myosu.api.SectorMemberPageBody
import myosu.api.StockBody
import myosu.api.StockSearchBody
import myosu.api.TagChipPageBody
import myosu.api.TagListBody
import myosu.api.ThemeDetailBody
import myosu.api.ThemeListBody
import myosu.api.ThemeMemberPageBody
import myosu.api.WatchlistBody
import myosu.api.WatchlistListBody
import myosu.auth.userId
import myosu.common.ApiException
import myosu.common.parseDate
import myosu.common.parseUuid
import myosu.common.requireMarket
import org.springframework.http.HttpStatus
import org.springframework.security.core.Authentication
import org.springframework.web.bind.annotation.DeleteMapping
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.PathVariable
import org.springframework.web.bind.annotation.PostMapping
import org.springframework.web.bind.annotation.RequestBody
import org.springframework.web.bind.annotation.RequestParam
import org.springframework.web.bind.annotation.ResponseStatus
import org.springframework.web.bind.annotation.RestController

@RestController
class MarketController(
    private val reads: MarketReadStore,
    private val watchlists: WatchlistService,
) {
    @GetMapping("/v1/home")
    fun home(authentication: Authentication): HomeBody {
        val tags = reads.newTags(null)
        return HomeBody(
            asOf = reads.asOf(),
            tradeDate = reads.asOfDate(),
            marketSummary = reads.marketSummary(),
            watchlist = watchlists.primary(authentication.userId()),
            newTags = tags.items,
            newTagsNextCursor = tags.nextCursor,
        )
    }

    @GetMapping("/v1/home/new-tags")
    fun newTags(
        @RequestParam(required = false) cursor: String?,
    ): TagChipPageBody = reads.newTags(cursor)

    @GetMapping("/v1/watchlists")
    fun watchlists(authentication: Authentication): WatchlistListBody = WatchlistListBody(watchlists.list(authentication.userId()))

    @PostMapping("/v1/watchlists/{watchlistId}/items")
    @ResponseStatus(HttpStatus.CREATED)
    fun addItem(
        authentication: Authentication,
        @PathVariable watchlistId: String,
        @RequestBody body: AddWatchItemRequest,
    ): WatchlistBody = watchlists.add(authentication.userId(), parseUuid(watchlistId), body.stockId)

    @DeleteMapping("/v1/watchlists/{watchlistId}/items/{stockId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    fun removeItem(
        authentication: Authentication,
        @PathVariable watchlistId: String,
        @PathVariable stockId: String,
    ) {
        watchlists.remove(authentication.userId(), parseUuid(watchlistId), parseUuid(stockId))
    }

    @GetMapping("/v1/markets/{market}/stocks/{symbol}")
    fun stockBySymbol(
        @PathVariable market: String,
        @PathVariable symbol: String,
    ): StockBody = reads.stockBySymbol(requireMarket(market), symbol)

    @GetMapping("/v1/stocks/search")
    fun search(
        @RequestParam q: String,
    ): StockSearchBody = reads.search(q)

    @GetMapping("/v1/stocks/$STOCK_ID")
    fun stock(
        @PathVariable stockId: String,
    ): StockBody = reads.stock(parseUuid(stockId))

    @GetMapping("/v1/stocks/{stockId}/candles")
    fun candles(
        @PathVariable stockId: String,
        @RequestParam(required = false) range: String?,
        @RequestParam(required = false) interval: String?,
    ): CandleSeriesBody {
        if (interval == null) throw ApiException.validation("interval이 필요합니다.")
        if (interval in INTRADAY) throw ApiException.intervalNotOnMainApi()
        return reads.candles(parseUuid(stockId), range ?: "3M", interval)
    }

    @GetMapping("/v1/stocks/{stockId}/tags")
    fun tags(
        @PathVariable stockId: String,
        @RequestParam(required = false) tradeDate: String?,
    ): TagListBody = reads.tags(parseUuid(stockId), parseDate(tradeDate, "tradeDate"))

    @GetMapping("/v1/stocks/{stockId}/investor-flows")
    fun flows(
        @PathVariable stockId: String,
        @RequestParam(required = false) from: String?,
        @RequestParam(required = false) to: String?,
    ): FlowListBody = reads.flows(parseUuid(stockId), parseDate(from, "from"), parseDate(to, "to"))

    @GetMapping("/v1/stocks/{stockId}/filings")
    fun filings(
        @PathVariable stockId: String,
        @RequestParam(required = false) cursor: String?,
    ): FilingPageBody = reads.filings(parseUuid(stockId), cursor)

    @GetMapping("/v1/filings/{filingId}")
    fun filing(
        @PathVariable filingId: String,
    ): FilingBody = reads.filing(parseUuid(filingId))

    @GetMapping("/v1/stocks/{stockId}/indicators")
    fun indicators(
        @PathVariable stockId: String,
        @RequestParam(required = false) from: String?,
        @RequestParam(required = false) to: String?,
        @RequestParam(required = false) interval: String?,
    ): IndicatorListBody = reads.indicators(parseUuid(stockId), parseDate(from, "from"), parseDate(to, "to"), interval ?: "1d")

    @GetMapping("/v1/themes")
    fun themes(
        @RequestParam(required = false) market: String?,
        @RequestParam(required = false) period: String?,
    ): ThemeListBody {
        if (period == null) throw ApiException.validation("period가 필요합니다.")
        return reads.themes(requireMarket(market), period)
    }

    @GetMapping("/v1/themes/{themeId}")
    fun theme(
        @PathVariable themeId: String,
        @RequestParam(required = false) period: String?,
    ): ThemeDetailBody {
        if (period == null) throw ApiException.validation("period가 필요합니다.")
        return reads.theme(parseUuid(themeId), period)
    }

    @GetMapping("/v1/themes/{themeId}/members")
    fun themeMembers(
        @PathVariable themeId: String,
        @RequestParam(required = false) cursor: String?,
    ): ThemeMemberPageBody = reads.themeMembers(parseUuid(themeId), cursor)

    @GetMapping("/v1/rotation")
    fun rotation(
        @RequestParam(required = false) universe: String?,
        @RequestParam(required = false) period: String?,
    ): RotationBody {
        if (period == null) throw ApiException.validation("period가 필요합니다.")
        return reads.rotation(requireMarket(universe), period)
    }

    @GetMapping("/v1/sectors/{sectorId}")
    fun sector(
        @PathVariable sectorId: String,
        @RequestParam(required = false) period: String?,
    ): SectorDetailBody {
        if (period == null) throw ApiException.validation("period가 필요합니다.")
        return reads.sector(parseUuid(sectorId), period)
    }

    @GetMapping("/v1/sectors/{sectorId}/members")
    fun sectorMembers(
        @PathVariable sectorId: String,
        @RequestParam(required = false) cursor: String?,
    ): SectorMemberPageBody = reads.sectorMembers(parseUuid(sectorId), cursor)

    companion object {
        private val INTRADAY = setOf("1m", "5m", "15m", "30m", "1h")
        private const val STOCK_ID =
            "{stockId:[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}}"
    }
}
