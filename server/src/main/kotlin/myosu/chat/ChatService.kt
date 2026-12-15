package myosu.chat

import com.fasterxml.jackson.core.type.TypeReference
import com.fasterxml.jackson.databind.ObjectMapper
import myosu.common.ApiException
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import java.sql.Types
import java.time.OffsetDateTime
import java.time.ZoneOffset
import java.util.UUID

const val PENDING_TIMEOUT_SECONDS = 60L
const val PENDING_TIMEOUT_TEXT = "응답 시간이 초과되었습니다."

data class ChatMessageBody(
    val id: UUID,
    val role: String,
    val status: String,
    val text: String,
    val components: List<Map<String, Any?>>,
    val createdAt: OffsetDateTime,
)

data class ChatAcceptedBody(
    val userMessage: ChatMessageBody,
    val assistantMessage: ChatMessageBody,
)

data class ChatSessionBody(
    val id: UUID,
    val title: String?,
    val createdAt: OffsetDateTime,
    val updatedAt: OffsetDateTime,
)

@Service
class ChatService(
    private val jdbc: NamedParameterJdbcTemplate,
    private val router: ScreenRouter,
    private val screener: Screener,
    private val mapper: ObjectMapper,
) {
    @Transactional
    fun createSession(
        userId: UUID,
        title: String?,
    ): ChatSessionBody {
        val now = OffsetDateTime.now(ZoneOffset.UTC)
        val id = UUID.randomUUID()
        jdbc.update(
            """
            insert into chat_sessions (id, user_id, title, created_at, updated_at)
            values (:id, :user, :title, :at, :at)
            """.trimIndent(),
            MapSqlParameterSource()
                .addValue("id", id)
                .addValue("user", userId)
                .addValue("title", title, Types.VARCHAR)
                .addValue("at", now),
        )
        return ChatSessionBody(id, title, now, now)
    }

    @Transactional
    fun accept(
        userId: UUID,
        sessionId: UUID,
        text: String,
        idempotencyKey: String,
        contextJson: String?,
    ): ChatAcceptedBody {
        if (text.isBlank()) throw ApiException.validation("문장이 비어 있습니다.")
        if (idempotencyKey.length < 8) throw ApiException.validation("Idempotency-Key가 짧습니다.")
        val sessionUser = owner(sessionId) ?: throw ApiException.notFound()
        if (sessionUser != userId) throw ApiException.notFound()
        val existing = findByKey(sessionId, idempotencyKey)
        if (existing != null) {
            if (existing.text != text) throw ApiException.conflict("같은 키에 다른 문장입니다.")
            val assistant = nextAssistant(sessionId, existing.createdAt) ?: throw ApiException.notFound()
            return ChatAcceptedBody(existing, assistant.copy(status = "pending", text = "", components = emptyList()))
        }
        val listed = router.exact(text)
        if (listed != null) {
            throw ApiException.validation("종목 코드나 이름의 완전 일치는 종목 조회로 여세요. ${listed.market} ${listed.symbol}")
        }
        val now = OffsetDateTime.now(ZoneOffset.UTC)
        val userMessage = insert(sessionId, "user", "completed", text, "[]", contextJson, idempotencyKey, now)
        val assistant = insert(sessionId, "assistant", "pending", "", "[]", null, null, now.plusNanos(1_000))
        touch(sessionId, now)
        return ChatAcceptedBody(userMessage, assistant)
    }

    @Transactional
    fun complete(messageId: UUID) {
        val userText =
            jdbc
                .query(
                    """
                    select u.text
                    from chat_messages a
                    join chat_messages u
                      on u.session_id = a.session_id and u.role = 'user' and u.created_at <= a.created_at
                    where a.id = :id and a.role = 'assistant' and a.status = 'pending'
                    order by u.created_at desc
                    limit 1
                    """.trimIndent(),
                    MapSqlParameterSource("id", messageId),
                ) { rs, _ -> rs.getString("text") }
                .firstOrNull() ?: return
        val answer = screener.answer(userText)
        jdbc.update(
            """
            update chat_messages
            set status = 'completed', text = :text, components = cast(:components as jsonb)
            where id = :id and role = 'assistant' and status = 'pending'
            """.trimIndent(),
            MapSqlParameterSource()
                .addValue("id", messageId)
                .addValue("text", answer.text)
                .addValue("components", answer.components),
        )
    }

    fun message(
        userId: UUID,
        sessionId: UUID,
        messageId: UUID,
    ): ChatMessageBody {
        if (owner(sessionId) != userId) throw ApiException.notFound()
        val row = one(sessionId, messageId) ?: throw ApiException.notFound()
        if (row.role != "assistant" || row.status != "pending") return row
        val deadline = OffsetDateTime.now(ZoneOffset.UTC).minusSeconds(PENDING_TIMEOUT_SECONDS)
        if (row.createdAt.isAfter(deadline)) return row
        jdbc.update(
            """
            update chat_messages
            set status = 'failed', text = :text
            where id = :id and role = 'assistant' and status = 'pending'
            """.trimIndent(),
            MapSqlParameterSource().addValue("id", messageId).addValue("text", PENDING_TIMEOUT_TEXT),
        )
        return row.copy(status = "failed", text = PENDING_TIMEOUT_TEXT, components = emptyList())
    }

    private fun insert(
        sessionId: UUID,
        role: String,
        status: String,
        text: String,
        components: String,
        context: String?,
        key: String?,
        at: OffsetDateTime,
    ): ChatMessageBody {
        val id = UUID.randomUUID()
        jdbc.update(
            """
            insert into chat_messages
                (id, session_id, role, status, text, components, context, idempotency_key, created_at)
            values (:id, :session, :role, :status, :text, cast(:components as jsonb), cast(:context as jsonb), :key, :at)
            """.trimIndent(),
            MapSqlParameterSource()
                .addValue("id", id)
                .addValue("session", sessionId)
                .addValue("role", role)
                .addValue("status", status)
                .addValue("text", text)
                .addValue("components", components)
                .addValue("context", context)
                .addValue("key", key)
                .addValue("at", at),
        )
        return ChatMessageBody(id, role, status, text, emptyList(), at)
    }

    private fun owner(sessionId: UUID): UUID? =
        jdbc
            .query(
                "select user_id from chat_sessions where id = :id",
                MapSqlParameterSource("id", sessionId),
            ) { rs, _ -> rs.getObject("user_id", UUID::class.java) }
            .firstOrNull()

    private fun findByKey(
        sessionId: UUID,
        key: String,
    ): ChatMessageBody? =
        jdbc
            .query(
                """
                select id, role, status, text, components::text as components, created_at
                from chat_messages
                where session_id = :session and idempotency_key = :key
                """.trimIndent(),
                MapSqlParameterSource().addValue("session", sessionId).addValue("key", key),
            ) { rs, _ -> read(rs) }
            .firstOrNull()

    private fun nextAssistant(
        sessionId: UUID,
        after: OffsetDateTime,
    ): ChatMessageBody? =
        jdbc
            .query(
                """
                select id, role, status, text, components::text as components, created_at
                from chat_messages
                where session_id = :session and role = 'assistant' and created_at >= :after
                order by created_at
                limit 1
                """.trimIndent(),
                MapSqlParameterSource().addValue("session", sessionId).addValue("after", after),
            ) { rs, _ -> read(rs) }
            .firstOrNull()

    private fun one(
        sessionId: UUID,
        messageId: UUID,
    ): ChatMessageBody? =
        jdbc
            .query(
                """
                select id, role, status, text, components::text as components, created_at
                from chat_messages
                where session_id = :session and id = :id
                """.trimIndent(),
                MapSqlParameterSource().addValue("session", sessionId).addValue("id", messageId),
            ) { rs, _ -> read(rs) }
            .firstOrNull()

    private fun touch(
        sessionId: UUID,
        at: OffsetDateTime,
    ) {
        jdbc.update(
            "update chat_sessions set updated_at = :at where id = :id",
            MapSqlParameterSource().addValue("id", sessionId).addValue("at", at),
        )
    }

    private fun read(rs: java.sql.ResultSet): ChatMessageBody {
        val components: List<Map<String, Any?>> =
            mapper.readValue(rs.getString("components"), object : TypeReference<List<Map<String, Any?>>>() {})
        return ChatMessageBody(
            id = rs.getObject("id", UUID::class.java),
            role = rs.getString("role"),
            status = rs.getString("status"),
            text = rs.getString("text"),
            components = components,
            createdAt = rs.getObject("created_at", OffsetDateTime::class.java),
        )
    }
}
