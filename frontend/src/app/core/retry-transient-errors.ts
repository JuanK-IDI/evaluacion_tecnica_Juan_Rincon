import { MonoTypeOperatorFunction, retry, throwError, timer } from 'rxjs'
import { ApiError, isApiError, NETWORK_ERROR_CODE } from './api-error.model'

export const MAX_AUTOMATIC_RETRIES = 2
export const BASE_RETRY_DELAY_MILLISECONDS = 500
export const MAX_AUTOMATIC_RETRY_AFTER_SECONDS = 5

const TOO_MANY_REQUESTS_STATUS = 429
const FIRST_SERVER_ERROR_STATUS = 500

export const isTransientError = (error: ApiError): boolean =>
    error.code === NETWORK_ERROR_CODE ||
    error.statusCode === TOO_MANY_REQUESTS_STATUS ||
    error.statusCode >= FIRST_SERVER_ERROR_STATUS

export const calculateRetryDelay = (error: ApiError, retryCount: number): number | undefined => {
    if (!isTransientError(error)) {
        return undefined
    }
    const retryAfterSeconds = error.retryAfterSeconds ?? 0
    if (retryAfterSeconds > MAX_AUTOMATIC_RETRY_AFTER_SECONDS) {
        return undefined
    }
    const exponentialBackoff = BASE_RETRY_DELAY_MILLISECONDS * 2 ** (retryCount - 1)
    return Math.max(exponentialBackoff, retryAfterSeconds * 1_000)
}

export const retryTransientErrors = <T>(): MonoTypeOperatorFunction<T> =>
    retry({
        count: MAX_AUTOMATIC_RETRIES,
        delay: (error: unknown, retryCount: number) => {
            const delay = isApiError(error) ? calculateRetryDelay(error, retryCount) : undefined
            return delay === undefined ? throwError(() => error) : timer(delay)
        },
    })
