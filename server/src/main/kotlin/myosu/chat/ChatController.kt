package myosu.chat

import myosu.auth.userId
import myosu.common.ApiException
import org.springframework.http.HttpStatus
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

data class ChatSessionCreate(
    val title: String? = null,
)

data class ChatMessageCreate(
    val text: String = "",
    val context: Map<String, String>? = null,
)

@RestController
@RequestMapping("/v1/chat/sessions")
class ChatController(
    private val chat: ChatService,
) {
    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    fun create(
        authentication: Authentication,
        @RequestBody(required = false) body: ChatSessionCreate?,
    ): ChatSessionBody = chat.createSession(authentication.userId(), body?.title)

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
