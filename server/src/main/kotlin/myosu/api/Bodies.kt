package myosu.api

import java.time.LocalDate
import java.time.OffsetDateTime
import java.util.UUID

data class SessionBody(
    val accessToken: String,
    val refreshToken: String,
    val expiresIn: Long,
    val sessionId: UUID,
)

data class SignupRequest(
    val email: String,
    val password: String,
    val displayName: String? = null,
)

data class SessionRequest(
    val email: String,
    val password: String,
)

data class RefreshRequest(
    val refreshToken: String,
)

data class PasswordResetRequest(
    val email: String,
)

data class PasswordResetConfirmRequest(
    val token: String,
    val password: String,
)

data class AcceptedBody(
    val accepted: Boolean,
)

data class OnboardingRequest(
    val investmentStyle: String? = null,
    val themeIds: List<UUID>,
)

data class MeBody(
    val id: UUID,
    val email: String,
    val displayName: String?,
    val onboarded: Boolean,
    val investmentStyle: String?,
    val themeIds: List<UUID>,
)

data class MarketSummaryCardBody(
    val assetCode: String,
    val name: String,
    val value: String?,
    val changePct: String?,
)

data class WatchlistItemBody(
    val stockId: UUID,
    val symbol: String,
    val market: String,
    val name: String,
    val position: Int,
    val lastClose: String?,
    val changePct: String?,
    val tradeDate: LocalDate?,
)

data class WatchlistBody(
    val id: UUID,
    val name: String,
    val isPrimary: Boolean,
    val items: List<WatchlistItemBody>,
)

data class WatchlistListBody(
    val items: List<WatchlistBody>,
)

data class AddWatchItemRequest(
    val stockId: UUID,
)

data class TagChipBody(
    val stockId: UUID,
    val symbol: String,
    val market: String,
    val name: String,
    val tagCode: String,
    val label: String,
    val tradeDate: LocalDate,
    val explanation: String?,
    val corrected: Boolean,
)

data class HomeBody(
    val asOf: OffsetDateTime,
    val tradeDate: LocalDate,
    val marketSummary: List<MarketSummaryCardBody>,
    val watchlist: WatchlistBody,
    val newTags: List<TagChipBody>,
    val newTagsNextCursor: String?,
)

data class TagChipPageBody(
    val items: List<TagChipBody>,
    val nextCursor: String?,
)

data class StockBody(
    val id: UUID,
    val market: String,
    val symbol: String,
    val name: String,
    val currency: String,
    val status: String,
    val quoteDelaySeconds: Int,
    val tradeDate: LocalDate? = null,
    val lastClose: String? = null,
    val previousClose: String? = null,
)

data class CandleBody(
    val date: LocalDate,
    val open: String,
    val high: String,
    val low: String,
    val close: String,
    val volume: String,
    val amount: String?,
)

data class CandleSeriesBody(
    val stockId: UUID,
    val symbol: String,
    val market: String,
    val interval: String,
    val priceBasis: String,
    val tradeDate: LocalDate?,
    val candles: List<CandleBody>,
)

data class TagDetailBody(
    val tagCode: String,
    val label: String,
    val tradeDate: LocalDate,
    val ruleVersion: Int,
    val explanation: String?,
    val evidence: Map<String, Any?>,
    val corrected: Boolean = false,
)

data class TagListBody(
    val tradeDate: LocalDate,
    val items: List<TagDetailBody>,
)

data class InvestorFlowBody(
    val tradeDate: LocalDate,
    val investorType: String,
    val buyQuantity: String,
    val sellQuantity: String,
    val netQuantity: String,
    val buyAmount: String,
    val sellAmount: String,
    val netAmount: String,
)

data class FlowListBody(
    val items: List<InvestorFlowBody>,
)

data class FilingBody(
    val id: UUID,
    val stockId: UUID?,
    val source: String,
    val sourceFilingId: String,
    val formType: String?,
    val title: String,
    val filedAt: OffsetDateTime,
    val url: String?,
    val summary: String?,
)

data class FilingPageBody(
    val items: List<FilingBody>,
    val nextCursor: String?,
)

data class IndicatorBody(
    val tradeDate: LocalDate,
    val per: String?,
    val pbr: String?,
    val ma20: String?,
    val ma60: String?,
    val return1d: String?,
    val foreignNetBuyStreak: Int?,
    val downWeekStreak: Int?,
)

data class IndicatorListBody(
    val items: List<IndicatorBody>,
)

data class StockSearchHitBody(
    val id: UUID,
    val market: String,
    val symbol: String,
    val name: String,
    val tradeDate: LocalDate?,
    val lastClose: String?,
)

data class StockSearchBody(
    val items: List<StockSearchHitBody>,
)

data class ThemeSnapshotBody(
    val id: UUID,
    val code: String,
    val name: String,
    val tradeDate: LocalDate,
    val flowAmount: String?,
    val totalAmount: String?,
    val memberCount: Int,
)

data class ThemeListBody(
    val market: String,
    val period: String,
    val items: List<ThemeSnapshotBody>,
)

data class ThemeDetailBody(
    val id: UUID,
    val code: String,
    val name: String,
    val tradeDate: LocalDate,
    val flowAmount: String?,
    val totalAmount: String?,
    val memberCount: Int,
    val description: String?,
)

data class ThemeMemberBody(
    val stockId: UUID,
    val symbol: String,
    val market: String,
    val name: String,
    val weight: String?,
)

data class ThemeMemberPageBody(
    val items: List<ThemeMemberBody>,
    val nextCursor: String?,
)

data class RotationPointBody(
    val sectorId: UUID,
    val code: String,
    val name: String,
    val rsRatio: String?,
    val rsMomentum: String?,
    val quadrant: String?,
)

data class RotationBody(
    val universe: String,
    val period: String,
    val tradeDate: LocalDate,
    val benchmarkCode: String?,
    val points: List<RotationPointBody>,
)

data class SectorDetailBody(
    val id: UUID,
    val code: String,
    val name: String,
    val description: String?,
    val tradeDate: LocalDate,
    val memberCount: Int,
    val quadrant: String?,
    val rsRatio: String?,
    val rsMomentum: String?,
    val benchmarkCode: String?,
)

data class SectorMemberBody(
    val stockId: UUID,
    val symbol: String,
    val market: String,
    val name: String,
)

data class SectorMemberPageBody(
    val items: List<SectorMemberBody>,
    val nextCursor: String?,
)
