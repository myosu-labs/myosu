package myosu.snapshot

object BatchSteps {
    const val PRICES = "prices"
    const val FLOWS = "flows"
    const val INDICATORS = "indicators"
    const val TAGS = "tags"
    const val EXPLANATIONS = "explanations"

    val required: List<String> = listOf(PRICES, FLOWS, INDICATORS, TAGS, EXPLANATIONS)
}
