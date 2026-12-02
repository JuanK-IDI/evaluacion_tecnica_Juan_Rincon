import {
    ArgumentsHost,
    Catch,
    ExceptionFilter,
    HttpException,
    HttpStatus,
    Logger,
} from '@nestjs/common'
import { Prisma } from '@prisma/client'
import { Request, Response } from 'express'
import { DomainError } from '../errors/domain-error'
import { ERROR_CODES, ErrorCode } from '../errors/error-codes'
import { REQUEST_ID_HEADER } from '../middleware/request-id.middleware'

export const SERVICE_UNAVAILABLE_RETRY_AFTER_SECONDS = 5

const UNAVAILABLE_DATABASE_ERROR_CODES: ReadonlySet<string> = new Set([
    'P1001',
    'P1002',
    'P1008',
    'P1017',
    'P2024',
    'P2028',
])

const HTTP_STATUS_ERROR_CODES: Readonly<Partial<Record<number, ErrorCode>>> = {
    [HttpStatus.BAD_REQUEST]: 'DATOS_INVALIDOS',
    [HttpStatus.NOT_FOUND]: 'RUTA_NO_EXISTE',
    [HttpStatus.PAYLOAD_TOO_LARGE]: 'CUERPO_DEMASIADO_GRANDE',
    [HttpStatus.TOO_MANY_REQUESTS]: 'DEMASIADAS_SOLICITUDES',
}

type ResolvedError = {
    readonly code: ErrorCode
    readonly field?: string
    readonly message?: string
}

type BodyParserError = { readonly status: number; readonly expose: true }

const isBodyParserError = (exception: unknown): exception is BodyParserError =>
    typeof exception === 'object' &&
    exception !== null &&
    'expose' in exception &&
    exception.expose === true &&
    'status' in exception &&
    typeof exception.status === 'number'

const resolvePrismaKnownError = (
    exception: Prisma.PrismaClientKnownRequestError,
): ResolvedError => {
    if (exception.code === 'P2002') {
        return { code: 'RECURSO_EN_CONFLICTO' }
    }
    if (exception.code === 'P2025') {
        return { code: 'RECURSO_NO_EXISTE' }
    }
    if (UNAVAILABLE_DATABASE_ERROR_CODES.has(exception.code)) {
        return { code: 'SERVICIO_NO_DISPONIBLE' }
    }
    return { code: 'ERROR_INTERNO' }
}

export const resolveError = (exception: unknown): ResolvedError => {
    if (exception instanceof DomainError) {
        return { code: exception.code, field: exception.field, message: exception.message }
    }
    if (exception instanceof HttpException) {
        return { code: HTTP_STATUS_ERROR_CODES[exception.getStatus()] ?? 'ERROR_INTERNO' }
    }
    if (isBodyParserError(exception)) {
        return { code: HTTP_STATUS_ERROR_CODES[exception.status] ?? 'ERROR_INTERNO' }
    }
    if (exception instanceof Prisma.PrismaClientKnownRequestError) {
        return resolvePrismaKnownError(exception)
    }
    if (exception instanceof Prisma.PrismaClientInitializationError) {
        return { code: 'SERVICIO_NO_DISPONIBLE' }
    }
    return { code: 'ERROR_INTERNO' }
}

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
    private readonly logger = new Logger(AllExceptionsFilter.name)

    catch(exception: unknown, host: ArgumentsHost): void {
        const http = host.switchToHttp()
        const request = http.getRequest<Request>()
        const response = http.getResponse<Response>()
        const { code, field, message } = resolveError(exception)
        const status = ERROR_CODES[code].status
        const requestId = String(request.headers[REQUEST_ID_HEADER] ?? '')

        this.logRejection({ exception, code, status, requestId, path: request.path })
        if (status === HttpStatus.SERVICE_UNAVAILABLE) {
            response.setHeader('Retry-After', String(SERVICE_UNAVAILABLE_RETRY_AFTER_SECONDS))
        }
        response.status(status).json({
            codigo: code,
            ...(field ? { campo: field } : {}),
            mensaje: message ?? ERROR_CODES[code].message,
            requestId,
        })
    }

    private logRejection(rejection: {
        exception: unknown
        code: ErrorCode
        status: HttpStatus
        requestId: string
        path: string
    }): void {
        const { exception, code, status, requestId, path } = rejection
        const context = { message: 'Request rejected', code, status, requestId, path }
        if (status < HttpStatus.INTERNAL_SERVER_ERROR) {
            this.logger.warn(context)
            return
        }
        const stack = exception instanceof Error ? exception.stack : undefined
        this.logger.error(context, stack)
    }
}
