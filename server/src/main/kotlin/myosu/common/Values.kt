package myosu.common

import java.math.BigDecimal
import java.math.RoundingMode
import java.security.MessageDigest
import java.security.SecureRandom
import java.time.LocalDate
import java.time.format.DateTimeParseException
import java.util.Base64
import java.util.UUID

private val random = SecureRandom()

fun BigDecimal.toApi(): String = stripTrailingZeros().toPlainString()

fun changePct(
    previous: BigDecimal?,
    latest: BigDecimal?,
): String? {
    if (previous == null || latest == null || previous.compareTo(BigDecimal.ZERO) == 0) return null
    return latest.subtract(previous).divide(previous, 6, RoundingMode.HALF_UP).toApi()
}

fun sha256(value: String): String {
    val digest = MessageDigest.getInstance("SHA-256").digest(value.toByteArray(Charsets.UTF_8))
    return digest.joinToString("") { "%02x".format(it) }
}

fun randomToken(): String {
    val bytes = ByteArray(32)
    random.nextBytes(bytes)
    return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes)
}

fun parseUuid(raw: String): UUID =
    try {
        UUID.fromString(raw)
    } catch (_: IllegalArgumentException) {
        throw ApiException.validation("식별자가 올바르지 않습니다.")
    }

fun requireMarket(raw: String?): String {
    if (raw == null) throw ApiException.validation("market이 필요합니다.")
    if (raw != "KR" && raw != "US") throw ApiException.validation("market은 KR 또는 US입니다.")
    return raw
}

fun parseDate(
    raw: String?,
    field: String,
): LocalDate? {
    if (raw.isNullOrBlank()) return null
    return try {
        LocalDate.parse(raw)
    } catch (_: DateTimeParseException) {
        throw ApiException.validation("${field}는 YYYY-MM-DD입니다.")
    }
}

fun windowStart(
    end: LocalDate,
    period: String,
): LocalDate =
    when (period) {
        "1D" -> end
        "5D", "1W" -> end.minusDays(7)
        "1M" -> end.minusMonths(1)
        "3M" -> end.minusMonths(3)
        "6M" -> end.minusMonths(6)
        "1Y" -> end.minusYears(1)
        "5Y" -> end.minusYears(5)
        else -> throw ApiException.validation("기간이 올바르지 않습니다.")
    }

object Cursors {
    private const val SEP = "\u001f"

    fun encode(vararg parts: String): String {
        val raw = parts.joinToString(SEP)
        return Base64.getUrlEncoder().withoutPadding().encodeToString(raw.toByteArray(Charsets.UTF_8))
    }

    fun decode(
        cursor: String,
        parts: Int,
    ): List<String> {
        val bytes =
            try {
                Base64.getUrlDecoder().decode(cursor)
            } catch (_: IllegalArgumentException) {
                throw ApiException.validation("커서가 올바르지 않습니다.")
            }
        val split = String(bytes, Charsets.UTF_8).split(SEP)
        if (split.size != parts || split.any { it.isEmpty() }) {
            throw ApiException.validation("커서가 올바르지 않습니다.")
        }
        return split
    }
}
