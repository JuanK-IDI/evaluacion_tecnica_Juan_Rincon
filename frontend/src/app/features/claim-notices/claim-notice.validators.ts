import { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms'
import {
    ClaimNoticeField,
    DOCUMENT_NUMBER_PATTERNS,
    DOCUMENT_TYPES,
    DocumentType,
    FIELD_MESSAGES,
    FUTURE_DATE_MESSAGE,
    PLATE_MISMATCH_MESSAGE,
    PLATE_PATTERN,
    Policy,
    REQUIRED_FIELD_MESSAGE,
} from './claim-notices.models'
import { isWithinCoverage, toColombianInstant } from './colombia-time'

export const normalizeText = (value: unknown): string => String(value ?? '').trim()

export const normalizeUppercaseText = (value: unknown): string => normalizeText(value).toUpperCase()

const isDocumentType = (value: unknown): value is DocumentType =>
    DOCUMENT_TYPES.some(documentType => documentType === value)

export const trimmedPatternValidator =
    (pattern: RegExp, normalize: (value: unknown) => string = normalizeText): ValidatorFn =>
    (control: AbstractControl): ValidationErrors | null => {
        const value = normalize(control.value)
        if (value === '') {
            return null
        }
        return pattern.test(value) ? null : { pattern: true }
    }

export const plateMatchesPolicyValidator =
    (getPolicy: () => Policy | undefined): ValidatorFn =>
    (control: AbstractControl): ValidationErrors | null => {
        const plate = normalizeUppercaseText(control.value)
        const policy = getPolicy()
        if (!policy || !PLATE_PATTERN.test(plate)) {
            return null
        }
        return plate === policy.placa ? null : { plateMismatch: true }
    }

export const occurredAtValidator =
    (getPolicy: () => Policy | undefined, getNow: () => Date): ValidatorFn =>
    (control: AbstractControl): ValidationErrors | null => {
        const localDateTime = normalizeText(control.value)
        if (localDateTime === '') {
            return null
        }
        const occurredAt = toColombianInstant(localDateTime)
        if (!occurredAt) {
            return { pattern: true }
        }
        if (occurredAt.getTime() > getNow().getTime()) {
            return { futureDate: true }
        }
        const policy = getPolicy()
        if (policy && !isWithinCoverage(occurredAt, policy.vigenciaDesde, policy.vigenciaHasta)) {
            return { outsideCoverage: true }
        }
        return null
    }

export const documentNumberMatchesTypeValidator: ValidatorFn = (
    control: AbstractControl,
): ValidationErrors | null => {
    const documentNumber = normalizeUppercaseText(control.value)
    const documentType: unknown = control.parent?.get('tipoDocumento')?.value
    if (documentNumber === '' || !isDocumentType(documentType)) {
        return null
    }
    return DOCUMENT_NUMBER_PATTERNS[documentType].test(documentNumber) ? null : { pattern: true }
}

export const describeOutsideCoverage = (policy: Policy | undefined): string =>
    policy
        ? `La póliza no estaba vigente en la fecha de ocurrencia (vigencia ${policy.vigenciaDesde} a ${policy.vigenciaHasta}).`
        : 'La póliza no estaba vigente en la fecha de ocurrencia.'

export const describeFieldError = (
    field: ClaimNoticeField,
    errors: ValidationErrors | null,
    policy: Policy | undefined,
): string | undefined => {
    if (!errors) {
        return undefined
    }
    if (typeof errors['server'] === 'string') {
        return errors['server']
    }
    if (errors['required']) {
        return REQUIRED_FIELD_MESSAGE
    }
    if (errors['plateMismatch']) {
        return PLATE_MISMATCH_MESSAGE
    }
    if (errors['futureDate']) {
        return FUTURE_DATE_MESSAGE
    }
    if (errors['outsideCoverage']) {
        return describeOutsideCoverage(policy)
    }
    return FIELD_MESSAGES[field]
}
