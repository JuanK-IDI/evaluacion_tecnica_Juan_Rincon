export type ApiError = {
    readonly statusCode: number
    readonly code: string
    readonly message: string
    readonly field?: string
    readonly requestId?: string
    readonly retryAfterSeconds?: number
}

export const NETWORK_ERROR_CODE = 'NETWORK_ERROR'

export const UNEXPECTED_ERROR_CODE = 'UNEXPECTED_ERROR'

export const isApiError = (value: unknown): value is ApiError =>
    typeof value === 'object' &&
    value !== null &&
    'statusCode' in value &&
    'code' in value &&
    'message' in value
