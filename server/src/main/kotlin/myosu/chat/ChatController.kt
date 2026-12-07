package myosu.chat

import com.fasterxml.jackson.databind.ObjectMapper
import jakarta.servlet.http.HttpServletRequest
import myosu.auth.userId
import myosu.common.ApiException
import org.springframework.http.HttpStatus
import org.springframework.http.MediaType
import org.springframework.http.ResponseEntity
import org.springframework.security.core.Authentication
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.PathVariable
import org.springframework.web.bind.annotation.PostMapping
import org.springframework.web.bind.annotation.RequestBody
import org.springframework.web.bind.annotation.RequestHeader
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.ResponseStatus
import org.springframework.web.bind.annotation.RestController
import java.util.UUID

data class ChatMessageCreate(
    val text: String = "",
    val context: Map<String, String>? = null,
)

@RestController
@RequestMapping("/v1/chat/sessions")
class ChatController(
    private val chat: ChatService,
    private val mapper: ObjectMapper,
) {
    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    fun create(
        authentication: Authentication,
        request: HttpServletRequest,
    ): ChatSessionBody = chat.createSession(authentication.userId(), title(request))

    private fun title(request: HttpServletRequest): String? {
        val type = request.contentType ?: return null
        if (!type.startsWith(MediaType.APPLICATION_JSON_VALUE)) return null
        val raw = request.reader.readText()
        if (raw.isBlank() || raw == "null") return null
        val node =
            try {
                mapper.readTree(raw)
            } catch (_: Exception) {
                throw ApiException.validation("요청 형식이 올바르지 않습니다.")
            }
        if (!node.isObject) throw ApiException.validation("요청 형식이 올바르지 않습니다.")
        val title = node.get("title") ?: return null
        if (title.isNull) return null
        if (!title.isTextual) throw ApiException.validation("제목은 문자열이어야 합니다.")
        val text = title.asText().trim()
        return text.ifEmpty { null }
    }

    @PostMapping("/{sessionId}/messages")
    fun message(
        authentication: Authentication,
        @PathVariable sessionId: UUID,
        @RequestHeader(name = "Idempotency-Key", required = false) idempotencyKey: String?,
        @RequestBody body: ChatMessageCreate,
    ): ResponseEntity<ChatAcceptedBody> {
        if (idempotencyKey.isNullOrBlank()) throw ApiException.validation("Idempotency-Key가 필요합니다.")
        val accepted =
            chat.accept(
                userId = authentication.userId(),
                sessionId = sessionId,
                text = body.text,
                idempotencyKey = idempotencyKey,
                contextJson = null,
            )
        chat.complete(accepted.assistantMessage.id)
        return ResponseEntity.status(HttpStatus.ACCEPTED).body(accepted)
    }

    @GetMapping("/{sessionId}/messages/{messageId}")
    fun poll(
        authentication: Authentication,
        @PathVariable sessionId: UUID,
        @PathVariable messageId: UUID,
    ): ChatMessageBody = chat.message(authentication.userId(), sessionId, messageId)
}
