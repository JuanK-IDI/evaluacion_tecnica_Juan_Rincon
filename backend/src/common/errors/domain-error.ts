import { ERROR_CODES, ErrorCode } from './error-codes'

export type DomainErrorOptions = {
    readonly field?: string
    readonly message?: string
}

export class DomainError extends Error {
    readonly field?: string

    constructor(
        readonly code: ErrorCode,
        options: DomainErrorOptions = {},
    ) {
        super(options.message ?? ERROR_CODES[code].message)
        this.field = options.field
    }
}
