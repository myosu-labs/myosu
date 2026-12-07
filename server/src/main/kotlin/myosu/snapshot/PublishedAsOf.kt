package myosu.snapshot

import java.time.LocalDate

data class PublishedSnapshot(
    val asOfDate: LocalDate,
    val version: Int,
)

// Bound once per request. Read methods take this from the holder, not from a date argument.
object PublishedAsOf {
    private val bound = ThreadLocal<PublishedSnapshot>()

    fun bind(snapshot: PublishedSnapshot) {
        bound.set(snapshot)
    }

    fun current(): PublishedSnapshot = bound.get() ?: error("공개 기준일이 요청에 없습니다.")

    fun clear() {
        bound.remove()
    }
}
