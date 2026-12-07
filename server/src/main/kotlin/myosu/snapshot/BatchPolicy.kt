package myosu.snapshot

import java.time.LocalTime

const val TRANSIENT = "transient"
const val PERMANENT = "permanent"

data class StepState(
    val step: String,
    val status: String,
    val attempts: Int,
    val failureClass: String?,
)

data class OperatorNotice(
    val kind: String,
    val step: String,
    val message: String,
)

data class PolicyResult(
    val steps: List<StepState>,
    val notices: List<OperatorNotice>,
    val publish: Boolean,
)

fun classifySignal(
    timedOut: Boolean = false,
    httpStatus: Int? = null,
    invalidPayload: Boolean = false,
): String? =
    when {
        timedOut || httpStatus == 429 || (httpStatus != null && httpStatus >= 500) -> TRANSIENT
        invalidPayload || (httpStatus != null && httpStatus in 400..499) -> PERMANENT
        else -> null
    }

fun runDay(
    order: List<String>,
    now: LocalTime,
    maxImmediate: Int = 3,
    rerunAt: LocalTime = LocalTime.of(17, 0),
    deadline: LocalTime = LocalTime.of(18, 0),
    call: (step: String, attempt: Int, rerun: Boolean) -> String?,
): PolicyResult {
    val steps = mutableListOf<StepState>()
    val notices = mutableListOf<OperatorNotice>()
    var blocked = false
    for (step in order) {
        if (blocked) {
            steps += StepState(step, "skipped", 0, null)
            continue
        }
        var attempts = 0
        var failure: String? = null
        while (attempts < maxImmediate) {
            attempts += 1
            failure = call(step, attempts, false)
            if (failure == null || failure == PERMANENT) break
        }
        val status =
            when (failure) {
                null -> "succeeded"
                PERMANENT -> "permanent_failed"
                else -> "transient_failed"
            }
        if (status == "permanent_failed") {
            notices +=
                OperatorNotice(
                    "permanent_failure",
                    step,
                    "$step 단계는 영구 실패입니다. 자동 재실행하지 않습니다.",
                )
            blocked = true
        } else if (status == "transient_failed") {
            notices +=
                OperatorNotice(
                    "retries_exhausted",
                    step,
                    "$step 단계의 즉시 재시도 ${maxImmediate}회가 모두 실패했습니다.",
                )
            blocked = true
        }
        steps += StepState(step, status, attempts, failure)
    }

    val inWindow = !now.isBefore(rerunAt) && now.isBefore(deadline)
    if (inWindow) {
        var rerunBlocked = false
        for (index in steps.indices) {
            val current = steps[index]
            if (current.status == "succeeded") continue
            if (current.status == "permanent_failed" || rerunBlocked) {
                rerunBlocked = true
                continue
            }
            val failure = call(current.step, 1, true)
            val status =
                when (failure) {
                    null -> "succeeded"
                    PERMANENT -> "permanent_failed"
                    else -> "transient_failed"
                }
            val outcome = if (failure == null) "성공" else "실패"
            notices += OperatorNotice("rerun_result", current.step, "${current.step} 17:00 재실행은 $outcome 입니다.")
            steps[index] =
                current.copy(
                    status = status,
                    attempts = current.attempts + 1,
                    failureClass = failure,
                )
            if (status != "succeeded") rerunBlocked = true
        }
    }

    val ready = steps.all { it.status == "succeeded" }
    return PolicyResult(steps, notices, publish = ready && now.isBefore(deadline))
}
