import { FormControl, FormGroup } from '@angular/forms'
import {
    describeFieldError,
    documentNumberMatchesTypeValidator,
    normalizeUppercaseText,
    occurredAtValidator,
    plateMatchesPolicyValidator,
    trimmedPatternValidator,
} from './claim-notice.validators'
import {
    CITY_PATTERN,
    DESCRIPTION_PATTERN,
    FIELD_MESSAGES,
    PHONE_PATTERN,
    PLATE_PATTERN,
    Policy,
} from './claim-notices.models'

const POLICY: Policy = {
    numero: 'AUT-0004127',
    placa: 'JKP482',
    clase: 'AUTOMOVIL',
    tomador: 'Laura Gómez Pardo',
    vigenciaDesde: '2026-03-01',
    vigenciaHasta: '2027-02-28',
    estado: 'ACTIVA',
}

const NOW = new Date('2026-11-18T08:05:00-05:00')

const validate = (validator: ReturnType<typeof trimmedPatternValidator>, value: string) =>
    validator(new FormControl(value))

const buildDriverGroup = (documentType: string, documentNumber: string) =>
    new FormGroup({
        tipoDocumento: new FormControl(documentType),
        numeroDocumento: new FormControl(documentNumber),
    })

describe('trimmedPatternValidator', () => {
    const plateValidator = trimmedPatternValidator(PLATE_PATTERN, normalizeUppercaseText)

    it.each([' jkp482 ', 'KLM45F'])('validate_withAllowedPlate %j_returnsNull', plate => {
        expect(validate(plateValidator, plate)).toBeNull()
    })

    it.each(['AB-123', 'JKP4821', 'JKP 482'])(
        'validate_withDisallowedPlate %j_returnsPattern',
        plate => {
            expect(validate(plateValidator, plate)).toEqual({ pattern: true })
        },
    )

    it('validate_withEmptyValue_leavesItToRequired', () => {
        expect(validate(plateValidator, '   ')).toBeNull()
    })

    it.each([
        [CITY_PATTERN, 'San José de Cúcuta', true],
        [CITY_PATTERN, 'Bogotá  D.C.', false],
        [CITY_PATTERN, '<script>', false],
        [DESCRIPTION_PATTERN, 'Choque leve por alcance en un semáforo, sin heridos.', true],
        [DESCRIPTION_PATTERN, 'Corto', false],
        [DESCRIPTION_PATTERN, 'Texto con <b>etiquetas</b> no permitidas.', false],
        [DESCRIPTION_PATTERN, 'Texto con  espacios dobles no permitidos.', false],
        [PHONE_PATTERN, '3104427781', true],
        [PHONE_PATTERN, '6014427781', true],
        [PHONE_PATTERN, '6094427781', false],
    ])('validate_withPattern %s value %j_isValid %s', (pattern, value, isValid) => {
        const result = validate(trimmedPatternValidator(pattern), value)

        expect(result === null).toBe(isValid)
    })
})

describe('plateMatchesPolicyValidator', () => {
    const validator = plateMatchesPolicyValidator(() => POLICY)

    it('validate_withPolicyPlateInLowercase_returnsNull', () => {
        expect(validator(new FormControl('jkp482'))).toBeNull()
    })

    it('validate_withOtherWellFormedPlate_returnsPlateMismatch', () => {
        expect(validator(new FormControl('KLM45F'))).toEqual({ plateMismatch: true })
    })

    it('validate_beforePolicyIsLoaded_returnsNull', () => {
        const validatorWithoutPolicy = plateMatchesPolicyValidator(() => undefined)

        expect(validatorWithoutPolicy(new FormControl('KLM45F'))).toBeNull()
    })
})

describe('occurredAtValidator', () => {
    const validator = occurredAtValidator(
        () => POLICY,
        () => NOW,
    )

    it.each([
        ['2026-11-18T08:05', null],
        ['2026-11-18T08:06', { futureDate: true }],
        ['2026-03-01T00:00', null],
        ['2026-02-28T23:59', { outsideCoverage: true }],
        ['2026-02-30T10:00', { pattern: true }],
        ['18/11/2026 08:00', { pattern: true }],
    ])('validate_withLocalDateTime %s_returns %o', (localDateTime, expectedErrors) => {
        expect(validator(new FormControl(localDateTime))).toEqual(expectedErrors)
    })
})

describe('documentNumberMatchesTypeValidator', () => {
    it.each([
        ['CC', '1020304410', null],
        ['CC', 'AB123456', { pattern: true }],
        ['CC', '0123456', { pattern: true }],
        ['CE', 'e1234567', null],
        ['PA', 'AB1234567890123', null],
        ['PA', 'AB12345678901234', { pattern: true }],
    ])(
        'validate_withType %s and number %s_returns %o',
        (documentType, documentNumber, expected) => {
            const driver = buildDriverGroup(documentType, documentNumber)

            const result = documentNumberMatchesTypeValidator(driver.controls.numeroDocumento)

            expect(result).toEqual(expected)
        },
    )
})

describe('describeFieldError', () => {
    it('describeFieldError_withServerError_showsApiMessageNextToField', () => {
        const message = describeFieldError(
            'placa',
            { server: 'La placa no corresponde al vehículo asegurado en la póliza.' },
            POLICY,
        )

        expect(message).toBe('La placa no corresponde al vehículo asegurado en la póliza.')
    })

    it('describeFieldError_withOutsideCoverage_includesCoveragePeriod', () => {
        const message = describeFieldError('fechaOcurrencia', { outsideCoverage: true }, POLICY)

        expect(message).toContain('vigencia 2026-03-01 a 2027-02-28')
    })

    it('describeFieldError_withPatternError_saysWhatIsAllowed', () => {
        const message = describeFieldError('conductor.telefono', { pattern: true }, POLICY)

        expect(message).toBe(FIELD_MESSAGES['conductor.telefono'])
    })
})
