import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http'
import { catchError, throwError, timeout, TimeoutError } from 'rxjs'
import { ApiError, NETWORK_ERROR_CODE, UNEXPECTED_ERROR_CODE } from './api-error.model'

export const REQUEST_TIMEOUT_MILLISECONDS = 10_000

const NETWORK_ERROR_MESSAGE = 'No hubo respuesta del servidor a tiempo o no hay conexión.'
const UNEXPECTED_ERROR_MESSAGE = 'Ocurrió un error inesperado.'

type ApiErrorBody = {
    readonly codigo?: unknown
    readonly campo?: unknown
    readonly mensaje?: unknown
    readonly requestId?: unknown
}

const NETWORK_ERROR: ApiError = {
    statusCode: 0,
    code: NETWORK_ERROR_CODE,
    message: NETWORK_ERROR_MESSAGE,
}

const optionalString = (value: unknown): string | undefined =>
    typeof value === 'string' && value.length > 0 ? value : undefined

const parseRetryAfterSeconds = (headerValue: string | null): number | undefined => {
    const seconds = Number(headerValue)
    return headerValue !== null && Number.isFinite(seconds) && seconds >= 0 ? seconds : undefined
}

const fromHttpErrorResponse = (response: HttpErrorResponse): ApiError => {
    if (response.status === 0) {
        return NETWORK_ERROR
    }
    const body: ApiErrorBody =
        typeof response.error === 'object' && response.error ? response.error : {}
    return {
        statusCode: response.status,
        code: optionalString(body.codigo) ?? UNEXPECTED_ERROR_CODE,
        message: optionalString(body.mensaje) ?? UNEXPECTED_ERROR_MESSAGE,
        field: optionalString(body.campo),
        requestId: optionalString(body.requestId),
        retryAfterSeconds: parseRetryAfterSeconds(response.headers.get('Retry-After')),
    }
}

export const toApiError = (error: unknown): ApiError => {
    if (error instanceof HttpErrorResponse) {
        return fromHttpErrorResponse(error)
    }
    if (error instanceof TimeoutError) {
        return NETWORK_ERROR
    }
    return { statusCode: 0, code: UNEXPECTED_ERROR_CODE, message: UNEXPECTED_ERROR_MESSAGE }
}

export const apiErrorInterceptor: HttpInterceptorFn = (request, next) =>
    next(request).pipe(
        timeout({ each: REQUEST_TIMEOUT_MILLISECONDS }),
        catchError((error: unknown) => throwError(() => toApiError(error))),
    )
