import { ValidationError } from 'class-validator'
import { DomainError } from './domain-error'

const UNKNOWN_FIELD_CONSTRAINT = 'whitelistValidation'
const UNKNOWN_FIELD_MESSAGE = 'El campo no está permitido.'

type FirstInvalidField = { readonly field: string; readonly message: string }

const describeConstraint = (constraints: Record<string, string>): string => {
    if (UNKNOWN_FIELD_CONSTRAINT in constraints) {
        return UNKNOWN_FIELD_MESSAGE
    }
    return Object.values(constraints)[0]
}

const findFirstInvalidField = (
    errors: readonly ValidationError[],
    parentPath = '',
): FirstInvalidField | undefined => {
    for (const error of errors) {
        const field = parentPath ? `${parentPath}.${error.property}` : error.property
        if (error.constraints && Object.keys(error.constraints).length > 0) {
            return { field, message: describeConstraint(error.constraints) }
        }
        const nestedField = findFirstInvalidField(error.children ?? [], field)
        if (nestedField) {
            return nestedField
        }
    }
    return undefined
}

export const createValidationException = (errors: ValidationError[]): DomainError => {
    const firstInvalidField = findFirstInvalidField(errors)
    return new DomainError('DATOS_INVALIDOS', firstInvalidField ?? {})
}
