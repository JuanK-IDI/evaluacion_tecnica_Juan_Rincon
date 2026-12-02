import {
    ValidationArguments,
    ValidatorConstraint,
    ValidatorConstraintInterface,
} from 'class-validator'
import {
    DOCUMENT_NUMBER_PATTERNS,
    DOCUMENT_TYPES,
    DocumentTypeValue,
} from './claim-notice.patterns'

const isDocumentType = (value: unknown): value is DocumentTypeValue =>
    DOCUMENT_TYPES.some(documentType => documentType === value)

@ValidatorConstraint({ name: 'documentNumberMatchesType' })
export class DocumentNumberMatchesTypeConstraint implements ValidatorConstraintInterface {
    validate(documentNumber: unknown, validationArguments: ValidationArguments): boolean {
        const { tipoDocumento } = validationArguments.object as { tipoDocumento?: unknown }
        if (typeof documentNumber !== 'string' || !isDocumentType(tipoDocumento)) {
            return false
        }
        return DOCUMENT_NUMBER_PATTERNS[tipoDocumento].test(documentNumber)
    }
}
