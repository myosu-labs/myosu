package myosu.market

import org.springframework.boot.ApplicationArguments
import org.springframework.boot.ApplicationRunner
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty
import org.springframework.stereotype.Component

interface MarketDataset {
    val provider: String

    fun ensureLoaded()
}

@Component
class MarketDatasetRunner(
    private val dataset: MarketDataset,
) : ApplicationRunner {
    override fun run(args: ApplicationArguments) {
        dataset.ensureLoaded()
    }
}

@Component
@ConditionalOnProperty(name = ["myosu.market.provider"], havingValue = "mock", matchIfMissing = true)
class MockMarketDataset(
    private val seeder: org.springframework.beans.factory.ObjectProvider<MockMarketSeeder>,
) : MarketDataset {
    override val provider = "mock"

    override fun ensureLoaded() {
        seeder.ifAvailable { it.seedIfEmpty() }
    }
}

@Component
@ConditionalOnProperty(name = ["myosu.market.provider"], havingValue = "kis")
class KisMarketDataset : MarketDataset {
    override val provider = "kis"

    override fun ensureLoaded(): Unit = throw IllegalStateException("KIS 시세 적재는 1차 MVP에서 연결하지 않습니다.")
}
