export const EVENT_TYPES = [
    'CHOQUE_SIMPLE',
    'CHOQUE_CON_HERIDOS',
    'HURTO_TOTAL',
    'HURTO_PARCIAL',
] as const

export type EventType = (typeof EVENT_TYPES)[number]

export const DOCUMENT_TYPES = ['CC', 'CE', 'PA'] as const

export type DocumentType = (typeof DOCUMENT_TYPES)[number]

export type VehicleClass = 'AUTOMOVIL' | 'CAMIONETA' | 'MOTO'

export type PolicyStatus = 'ACTIVA' | 'VENCIDA'

export type Policy = {
    readonly numero: string
    readonly placa: string
    readonly clase: VehicleClass
    readonly tomador: string
    readonly vigenciaDesde: string
    readonly vigenciaHasta: string
    readonly estado: PolicyStatus
}

export type Driver = {
    readonly tipoDocumento: DocumentType
    readonly numeroDocumento: string
    readonly telefono: string
}

export type ClaimNotice = {
    readonly radicado: string
    readonly placa: string
    readonly fechaOcurrencia: string
    readonly fechaAviso: string
    readonly tipoEvento: EventType
    readonly ciudad: string
    readonly conductor: Driver
    readonly extemporaneo: boolean
    readonly estado: 'REGISTRADO'
}

export type ClaimNoticesPage = {
    readonly poliza: Policy
    readonly avisos: readonly ClaimNotice[]
    readonly siguienteCursor: string | null
}

export type CreateClaimNoticeRequest = {
    readonly placa: string
    readonly fechaOcurrencia: string
    readonly tipoEvento: EventType
    readonly ciudad: string
    readonly descripcion: string
    readonly conductor: Driver
}

export type RegisterClaimNoticeResult = {
    readonly claimNotice: ClaimNotice
    readonly isReplay: boolean
}

export const PAGE_SIZE = 20

export const DESCRIPTION_MAX_LENGTH = 500

export const POLICY_NUMBER_PATTERN = /^AUT-[0-9]{7}$/

export const PLATE_PATTERN = /^(?:[A-Z]{3}[0-9]{3}|[A-Z]{3}[0-9]{2}[A-Z])$/

export const CITY_PATTERN = /^(?=.{2,60}$)\p{L}+(?:[ '-]\p{L}+)*$/u

export const DESCRIPTION_PATTERN =
    /^(?![\s\S]*\s{2})[\p{L}\p{N}¿¡("'][\p{L}\p{N} \n.,;:¿?¡!()"'#°%/-]{8,498}[\p{L}\p{N}.?!)"'%]$/u

export const DOCUMENT_NUMBER_PATTERNS: Readonly<Record<DocumentType, RegExp>> = {
    CC: /^[1-9][0-9]{5,9}$/,
    CE: /^[A-Z0-9]{6,12}$/,
    PA: /^[A-Z0-9]{6,15}$/,
}

export const PHONE_PATTERN = /^(?:3[0-9]{9}|60[1-8][0-9]{7})$/

export const CLAIM_NOTICE_FIELDS = [
    'placa',
    'fechaOcurrencia',
    'tipoEvento',
    'ciudad',
    'descripcion',
    'conductor.tipoDocumento',
    'conductor.numeroDocumento',
    'conductor.telefono',
] as const

export type ClaimNoticeField = (typeof CLAIM_NOTICE_FIELDS)[number]

export const FIELD_CONTROL_IDS: Readonly<Record<ClaimNoticeField, string>> = {
    placa: 'placa',
    fechaOcurrencia: 'fecha-ocurrencia',
    tipoEvento: 'tipo-evento',
    ciudad: 'ciudad',
    descripcion: 'descripcion',
    'conductor.tipoDocumento': 'tipo-documento',
    'conductor.numeroDocumento': 'numero-documento',
    'conductor.telefono': 'telefono',
}

export const FIELD_MESSAGES: Readonly<Record<ClaimNoticeField, string>> = {
    placa: 'Placa: 3 letras y 3 números (ABC123); en motos 3 letras, 2 números y 1 letra (ABC12D).',
    fechaOcurrencia: 'Indique fecha y hora de ocurrencia (hora de Colombia).',
    tipoEvento: 'Seleccione el tipo de evento.',
    ciudad: 'Ciudad: solo letras, espacios simples, guion o apóstrofo (2 a 60).',
    descripcion: 'Descripción: 10 a 500 caracteres, sin símbolos especiales ni espacios dobles.',
    'conductor.tipoDocumento': 'Seleccione el tipo de documento: CC, CE o PA.',
    'conductor.numeroDocumento':
        'Documento: CC de 6 a 10 dígitos sin puntos; CE de 6 a 12 y PA de 6 a 15 letras o números.',
    'conductor.telefono': 'Teléfono: 10 dígitos, celular (3…) o fijo (60…).',
}

export const REQUIRED_FIELD_MESSAGE = 'Este campo es obligatorio.'

export const PLATE_MISMATCH_MESSAGE = 'La placa no corresponde al vehículo asegurado en la póliza.'

export const FUTURE_DATE_MESSAGE =
    'La fecha de ocurrencia no puede ser posterior a la fecha y hora actual.'

export const EVENT_TYPE_LABELS: Readonly<Record<EventType, string>> = {
    CHOQUE_SIMPLE: 'Choque simple',
    CHOQUE_CON_HERIDOS: 'Choque con heridos',
    HURTO_TOTAL: 'Hurto total',
    HURTO_PARCIAL: 'Hurto parcial',
}

export const DOCUMENT_TYPE_LABELS: Readonly<Record<DocumentType, string>> = {
    CC: 'Cédula de ciudadanía (CC)',
    CE: 'Cédula de extranjería (CE)',
    PA: 'Pasaporte (PA)',
}

export const VEHICLE_CLASS_LABELS: Readonly<Record<VehicleClass, string>> = {
    AUTOMOVIL: 'Automóvil',
    CAMIONETA: 'Camioneta',
    MOTO: 'Moto',
}

export const PLATE_FORMAT_HINTS: Readonly<Record<VehicleClass, string>> = {
    AUTOMOVIL: 'Formato ABC123: 3 letras y 3 números.',
    CAMIONETA: 'Formato ABC123: 3 letras y 3 números.',
    MOTO: 'Formato ABC12D: 3 letras, 2 números y 1 letra.',
}
