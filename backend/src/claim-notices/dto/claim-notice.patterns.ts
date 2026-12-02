export const EVENT_TYPES = [
    'CHOQUE_SIMPLE',
    'CHOQUE_CON_HERIDOS',
    'HURTO_TOTAL',
    'HURTO_PARCIAL',
] as const

export type EventTypeValue = (typeof EVENT_TYPES)[number]

export const DOCUMENT_TYPES = ['CC', 'CE', 'PA'] as const

export type DocumentTypeValue = (typeof DOCUMENT_TYPES)[number]

export const POLICY_NUMBER_PATTERN = /^AUT-[0-9]{7}$/

export const PLATE_PATTERN = /^(?:[A-Z]{3}[0-9]{3}|[A-Z]{3}[0-9]{2}[A-Z])$/

export const OCCURRED_AT_PATTERN =
    /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?(?:Z|[+-]\d{2}:\d{2})$/

export const CITY_PATTERN = /^(?=.{2,60}$)\p{L}+(?:[ '-]\p{L}+)*$/u

export const DESCRIPTION_PATTERN =
    /^(?![\s\S]*\s{2})[\p{L}\p{N}¿¡("'][\p{L}\p{N} \n.,;:¿?¡!()"'#°%/-]{8,498}[\p{L}\p{N}.?!)"'%]$/u

export const DOCUMENT_NUMBER_PATTERNS: Readonly<Record<DocumentTypeValue, RegExp>> = {
    CC: /^[1-9][0-9]{5,9}$/,
    CE: /^[A-Z0-9]{6,12}$/,
    PA: /^[A-Z0-9]{6,15}$/,
}

export const PHONE_PATTERN = /^(?:3[0-9]{9}|60[1-8][0-9]{7})$/

export const CURSOR_PATTERN = /^[A-Za-z0-9_-]{1,200}$/

export const DEFAULT_PAGE_SIZE = 20

export const MAX_PAGE_SIZE = 50

export const FIELD_MESSAGES = {
    placa: 'Placa: 3 letras y 3 números (ABC123); en motos 3 letras, 2 números y 1 letra (ABC12D).',
    fechaOcurrencia: 'Indique fecha y hora de ocurrencia con zona horaria (hora de Colombia).',
    tipoEvento: 'Seleccione el tipo de evento.',
    ciudad: 'Ciudad: solo letras, espacios simples, guion o apóstrofo (2 a 60).',
    descripcion: 'Descripción: 10 a 500 caracteres, sin símbolos especiales ni espacios dobles.',
    conductor: 'Ingrese los datos del conductor.',
    tipoDocumento: 'Seleccione el tipo de documento: CC, CE o PA.',
    numeroDocumento:
        'Documento: CC de 6 a 10 dígitos sin puntos; CE de 6 a 12 y PA de 6 a 15 letras o números.',
    telefono: 'Teléfono: 10 dígitos, celular (3…) o fijo (60…).',
    limite: `Límite: número entero entre 1 y ${MAX_PAGE_SIZE}.`,
    cursor: 'El cursor de paginación no es válido.',
} as const
