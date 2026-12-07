package myosu.snapshot

private val placeholder = Regex("\\{([a-z_]+)\\}")
private val digit = Regex("[0-9]")

fun explanationAccepted(
    raw: String,
    required: Set<String>,
    forbidden: Set<String> = emptySet(),
): Boolean {
    val present = placeholder.findAll(raw).map { it.groupValues[1] }.toSet()
    if (!present.containsAll(required)) return false
    val outside = placeholder.replace(raw, "")
    if (digit.containsMatchIn(outside)) return false
    if (forbidden.any { raw.contains(it) }) return false
    return true
}

fun fillExplanation(
    raw: String,
    values: Map<String, String>,
): String = values.entries.fold(raw) { text, (name, value) -> text.replace("{$name}", value) }

fun resolveExplanation(
    required: Set<String>,
    values: Map<String, String>,
    fallback: String,
    forbidden: Set<String> = emptySet(),
    generate: () -> String,
): String {
    repeat(2) {
        val raw = generate()
        if (explanationAccepted(raw, required, forbidden)) return fillExplanation(raw, values)
    }
    return fallback
}

data class LlmPublishDecision(
    val publish: Boolean,
    val notify: Boolean,
    val failureRate: Double,
)

fun llmPublishDecision(
    failed: Int,
    total: Int,
    threshold: Double = 0.5,
): LlmPublishDecision {
    val rate = if (total == 0) 0.0 else failed.toDouble() / total
    return LlmPublishDecision(publish = true, notify = total > 0 && rate > threshold, failureRate = rate)
}

fun llmMassFailureNotice(decision: LlmPublishDecision): OperatorNotice? =
    if (!decision.notify) {
        null
    } else {
        OperatorNotice(
            "llm_mass_failure",
            BatchSteps.EXPLANATIONS,
            "설명 실패율이 50%를 넘었습니다. 템플릿 문장으로 공개합니다.",
        )
    }
