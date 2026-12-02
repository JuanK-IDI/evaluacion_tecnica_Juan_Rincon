import { ApiError, NETWORK_ERROR_CODE } from './api-error.model'
import { calculateRetryDelay } from './retry-transient-errors'

const buildApiError = (overrides: Partial<ApiError> = {}): ApiError => ({
    statusCode: 503,
    code: 'SERVICIO_NO_DISPONIBLE',
    message: 'El servicio no está disponible.',
    ...overrides,
})

describe('calculateRetryDelay', () => {
    it('calculateRetryDelay_forTransientError_backsOffExponentially', () => {
        const error = buildApiError()

        const delays = [1, 2].map(retryCount => calculateRetryDelay(error, retryCount))

        expect(delays).toEqual([500, 1_000])
    })

    it('calculateRetryDelay_forNetworkError_neverRetriesWithZeroWait', () => {
        const error = buildApiError({ statusCode: 0, code: NETWORK_ERROR_CODE })

        const delay = calculateRetryDelay(error, 1)

        expect(delay).toBeGreaterThan(0)
    })

    it('calculateRetryDelay_whenRetryAfterIsLongerThanBackoff_waitsRetryAfter', () => {
        const error = buildApiError({ statusCode: 429, retryAfterSeconds: 3 })

        const delay = calculateRetryDelay(error, 1)

        expect(delay).toBe(3_000)
    })

    it('calculateRetryDelay_whenRetryAfterExceedsAutomaticLimit_doesNotRetry', () => {
        const error = buildApiError({ retryAfterSeconds: 30 })

        const delay = calculateRetryDelay(error, 1)

        expect(delay).toBeUndefined()
    })

    it.each([
        [404, 'POLIZA_NO_EXISTE'],
        [422, 'DATOS_INVALIDOS'],
    ])('calculateRetryDelay_forBusinessError %i_doesNotRetry', (statusCode, code) => {
        const error = buildApiError({ statusCode, code })

        const delay = calculateRetryDelay(error, 1)

        expect(delay).toBeUndefined()
    })
})
