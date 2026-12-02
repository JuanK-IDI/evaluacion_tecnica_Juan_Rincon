import { HttpStatus } from '@nestjs/common'

export const ERROR_CODES = {
    DATOS_INVALIDOS: {
        status: HttpStatus.UNPROCESSABLE_ENTITY,
        message: 'La solicitud tiene datos inválidos.',
    },
    POLIZA_NO_EXISTE: { status: HttpStatus.NOT_FOUND, message: 'La póliza no existe.' },
    POLIZA_NO_VIGENTE: {
        status: HttpStatus.UNPROCESSABLE_ENTITY,
        message: 'La póliza no estaba vigente en la fecha de ocurrencia.',
    },
    PLACA_NO_CORRESPONDE: {
        status: HttpStatus.UNPROCESSABLE_ENTITY,
        message: 'La placa no corresponde al vehículo asegurado en la póliza.',
    },
    FECHA_FUTURA: {
        status: HttpStatus.UNPROCESSABLE_ENTITY,
        message: 'La fecha de ocurrencia no puede ser posterior a la fecha y hora actual.',
    },
    RECURSO_NO_EXISTE: { status: HttpStatus.NOT_FOUND, message: 'El recurso no existe.' },
    RUTA_NO_EXISTE: { status: HttpStatus.NOT_FOUND, message: 'La ruta no existe.' },
    RECURSO_EN_CONFLICTO: {
        status: HttpStatus.CONFLICT,
        message: 'El recurso entra en conflicto con uno existente.',
    },
    CUERPO_DEMASIADO_GRANDE: {
        status: HttpStatus.PAYLOAD_TOO_LARGE,
        message: 'La solicitud supera el tamaño permitido.',
    },
    DEMASIADAS_SOLICITUDES: {
        status: HttpStatus.TOO_MANY_REQUESTS,
        message: 'Demasiadas solicitudes. Espere e intente de nuevo la misma solicitud.',
    },
    SERVICIO_NO_DISPONIBLE: {
        status: HttpStatus.SERVICE_UNAVAILABLE,
        message: 'El servicio no está disponible. Intente de nuevo la misma solicitud más tarde.',
    },
    ERROR_INTERNO: {
        status: HttpStatus.INTERNAL_SERVER_ERROR,
        message: 'Ocurrió un error inesperado.',
    },
} as const satisfies Record<string, { status: HttpStatus; message: string }>

export type ErrorCode = keyof typeof ERROR_CODES
