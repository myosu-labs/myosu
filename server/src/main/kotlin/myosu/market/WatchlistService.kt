package myosu.market

import myosu.api.WatchlistBody
import myosu.api.WatchlistItemBody
import myosu.auth.WatchlistItem
import myosu.auth.WatchlistItemKey
import myosu.auth.WatchlistItemRepository
import myosu.auth.WatchlistRepository
import myosu.common.ApiException
import myosu.common.changePct
import myosu.common.toApi
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import java.time.Clock
import java.time.OffsetDateTime
import java.util.UUID

@Service
class WatchlistService(
    private val watchlists: WatchlistRepository,
    private val items: WatchlistItemRepository,
    private val market: MarketReadStore,
    private val clock: Clock,
) {
    @Transactional(readOnly = true)
    fun list(userId: UUID): List<WatchlistBody> = watchlists.findByUserIdOrderByCreatedAtAsc(userId).map { toBody(it.id) }

    @Transactional(readOnly = true)
    fun primary(userId: UUID): WatchlistBody {
        val list = watchlists.findByUserIdAndPrimaryListTrue(userId) ?: throw ApiException.notFound("관심 목록이 없습니다.")
        return toBody(list.id)
    }

    @Transactional
    fun add(
        userId: UUID,
        watchlistId: UUID,
        stockId: UUID,
    ): WatchlistBody {
        val list = owned(userId, watchlistId)
        if (!market.stockExists(stockId)) throw ApiException.notFound()
        if (items.findByIdWatchlistIdAndIdStockId(list.id, stockId) != null) {
            throw ApiException.conflict("이미 관심종목입니다.")
        }
        val position = (items.findByIdWatchlistIdOrderByPositionAsc(list.id).maxOfOrNull { it.position } ?: -1) + 1
        items.save(
            WatchlistItem(
                id = WatchlistItemKey(list.id, stockId),
                position = position,
                createdAt = OffsetDateTime.now(clock),
            ),
        )
        return toBody(list.id)
    }

    @Transactional
    fun remove(
        userId: UUID,
        watchlistId: UUID,
        stockId: UUID,
    ) {
        val list = owned(userId, watchlistId)
        val item = items.findByIdWatchlistIdAndIdStockId(list.id, stockId) ?: throw ApiException.notFound()
        items.delete(item)
    }

    private fun owned(
        userId: UUID,
        watchlistId: UUID,
    ) = watchlists.findById(watchlistId).orElse(null)?.takeIf { it.userId == userId } ?: throw ApiException.notFound()

    private fun toBody(watchlistId: UUID): WatchlistBody {
        val list = watchlists.findById(watchlistId).orElseThrow { ApiException.notFound() }
        val rows = items.findByIdWatchlistIdOrderByPositionAsc(list.id)
        val headers = market.headers(rows.map { it.id.stockId })
        val quotes = market.quotes(rows.map { it.id.stockId })
        return WatchlistBody(
            id = list.id,
            name = list.name,
            isPrimary = list.primaryList,
            items =
                rows.map { row ->
                    val header = headers.getValue(row.id.stockId)
                    val quote = quotes[row.id.stockId]
                    WatchlistItemBody(
                        stockId = header.id,
                        symbol = header.symbol,
                        market = header.market,
                        name = header.name,
                        position = row.position,
                        lastClose = quote?.close?.toApi(),
                        changePct = changePct(quote?.previous, quote?.close),
                        tradeDate = quote?.tradeDate,
                    )
                },
        )
    }
}
