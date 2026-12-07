package myosu.snapshot

interface Rule {
    val code: String
    val version: Int
    val lookbackDays: Int

    fun evaluate(input: RuleInput): RuleResult?
}

data class RuleInput(
    val foreignNetBuyStreak: Int,
    val netBuyLabel: String,
)

data class RuleResult(
    val code: String,
    val degree: String,
    val evidence: String,
    val version: Int,
)

class ForeignNetBuyStreakRule : Rule {
    override val code = "foreign_net_buy_5d"
    override val version = 1
    override val lookbackDays = 5

    override fun evaluate(input: RuleInput): RuleResult? {
        if (input.foreignNetBuyStreak < lookbackDays) return null
        return RuleResult(code, "큼", input.netBuyLabel, version)
    }
}
