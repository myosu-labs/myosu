package myosu.common

import jakarta.servlet.http.HttpServletResponse
import org.slf4j.LoggerFactory
import org.springframework.http.HttpStatus
import org.springframework.http.MediaType
import org.springframework.http.ResponseEntity
import org.springframework.http.converter.HttpMessageNotReadableException
import org.springframework.web.HttpMediaTypeNotSupportedException
import org.springframework.web.bind.MissingServletRequestParameterException
import org.springframework.web.bind.annotation.ExceptionHandler
import org.springframework.web.bind.annotation.RestControllerAdvice
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException
import org.springframework.web.servlet.NoHandlerFoundException
import org.springframework.web.servlet.resource.NoResourceFoundException

data class ErrorBody(
    val code: String,
    val message: String,
)

class ApiException(
    val status: HttpStatus,
    val code: String,
    override val message: String,
) : RuntimeException(message) {
    companion object {
        fun validation(message: String) = ApiException(HttpStatus.UNPROCESSABLE_ENTITY, "validation", message)

        fun unauthorized(message: String = "로그인이 필요합니다.") = ApiException(HttpStatus.UNAUTHORIZED, "unauthenticated", message)

        fun forbidden(message: String = "정지된 계정입니다.") = ApiException(HttpStatus.FORBIDDEN, "forbidden", message)

        fun notFound(message: String = "찾을 수 없습니다.") = ApiException(HttpStatus.NOT_FOUND, "not_found", message)

        fun conflict(message: String) = ApiException(HttpStatus.CONFLICT, "conflict", message)

        fun intervalNotOnMainApi() =
            ApiException(
                HttpStatus.NOT_IMPLEMENTED,
                "interval_not_on_main_api",
                "분봉은 메인 API에서 제공하지 않습니다.",
            )
    }
}

fun HttpServletResponse.writeApi(
    status: HttpStatus,
    code: String,
    message: String,
) {
    this.status = status.value()
    contentType = MediaType.APPLICATION_JSON_VALUE
    characterEncoding = "UTF-8"
    writer.write("""{"code":"$code","message":"$message"}""")
}

@RestControllerAdvice
class ApiExceptionHandler {
    private val log = LoggerFactory.getLogger(ApiExceptionHandler::class.java)

    @ExceptionHandler(ApiException::class)
    fun api(ex: ApiException): ResponseEntity<ErrorBody> = ResponseEntity.status(ex.status).body(ErrorBody(ex.code, ex.message))

    @ExceptionHandler(
        HttpMessageNotReadableException::class,
        MissingServletRequestParameterException::class,
        MethodArgumentTypeMismatchException::class,
    )
    fun unreadable(): ResponseEntity<ErrorBody> =
        ResponseEntity.status(HttpStatus.UNPROCESSABLE_ENTITY).body(ErrorBody("validation", "요청 형식이 올바르지 않습니다."))

    @ExceptionHandler(HttpMediaTypeNotSupportedException::class)
    fun mediaType(): ResponseEntity<ErrorBody> =
        ResponseEntity
            .status(HttpStatus.UNSUPPORTED_MEDIA_TYPE)
            .body(ErrorBody("unsupported_media_type", "Content-Type이 올바르지 않습니다."))

    @ExceptionHandler(NoResourceFoundException::class, NoHandlerFoundException::class)
    fun missing(): ResponseEntity<ErrorBody> = ResponseEntity.status(HttpStatus.NOT_FOUND).body(notFound())

    private fun notFound() = ErrorBody("not_found", "찾을 수 없습니다.")

    @ExceptionHandler(Exception::class)
    fun unexpected(ex: Exception): ResponseEntity<ErrorBody> {
        log.error("request failed", ex)
        return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).body(ErrorBody("internal", "요청을 처리하지 못했습니다."))
    }
}
