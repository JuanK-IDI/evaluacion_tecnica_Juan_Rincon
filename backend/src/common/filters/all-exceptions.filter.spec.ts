import { ArgumentsHost, HttpStatus, Logger, NotFoundException } from '@nestjs/common'
import { Prisma } from '@prisma/client'
import { DomainError } from '../errors/domain-error'
import { ERROR_CODES } from '../errors/error-codes'
import {
    AllExceptionsFilter,
    SERVICE_UNAVAILABLE_RETRY_AFTER_SECONDS,
} from './all-exceptions.filter'

const PRISMA_CLIENT_VERSION = '6.19.3'
const REQUEST_ID = '7f1c2a4e-1b3d-4c8e-9f0a-2d6b5e8c1a97'
const INTERNAL_DETAIL = 'localhost:5432 connection_limit=10'

const buildPrismaKnownError = (code: string): Prisma.PrismaClientKnownRequestError =>
    new Prisma.PrismaClientKnownRequestError(`Prisma failure at ${INTERNAL_DETAIL}`, {
        code,
        clientVersion: PRISMA_CLIENT_VERSION,
    })

const buildHttpHost = () => {
    const response = {
        setHeader: jest.fn(),
        status: jest.fn().mockReturnThis(),
        json: jest.fn().mockReturnThis(),
    }
    const request = {
        headers: { 'x-request-id': REQUEST_ID },
        path: '/api/v1/polizas/AUT-0004127/avisos',
    }
    const host = {
        switchToHttp: () => ({ getRequest: () => request, getResponse: () => response }),
    } as unknown as ArgumentsHost
    return { host, response }
}

describe('AllExceptionsFilter', () => {
    const filter = new AllExceptionsFilter()

    beforeEach(() => {
        jest.spyOn(Logger.prototype, 'error').mockImplementation()
        jest.spyOn(Logger.prototype, 'warn').mockImplementation()
    })

    afterEach(() => {
        jest.restoreAllMocks()
    })

    it.each([
        ['database unreachable', buildPrismaKnownError('P1001')],
        ['database timed out', buildPrismaKnownError('P1008')],
        ['pool timeout', buildPrismaKnownError('P2024')],
        ['transaction timeout', buildPrismaKnownError('P2028')],
        [
            'cannot connect at startup',
            new Prisma.PrismaClientInitializationError(
                `Can't reach database server at ${INTERNAL_DETAIL}`,
                PRISMA_CLIENT_VERSION,
            ),
        ],
    ])('catch_when %s_returns503WithRetryAfterAndNoInternalDetail', (_scenario, exception) => {
        const { host, response } = buildHttpHost()

        filter.catch(exception, host)

        expect(response.status).toHaveBeenCalledWith(HttpStatus.SERVICE_UNAVAILABLE)
        expect(response.setHeader).toHaveBeenCalledWith(
            'Retry-After',
            String(SERVICE_UNAVAILABLE_RETRY_AFTER_SECONDS),
        )
        const [body] = response.json.mock.calls[0] as [Record<string, unknown>]
        expect(body).toEqual({
            codigo: 'SERVICIO_NO_DISPONIBLE',
            mensaje: ERROR_CODES.SERVICIO_NO_DISPONIBLE.message,
            requestId: REQUEST_ID,
        })
        expect(JSON.stringify(body)).not.toContain('localhost')
    })

    it('catch_withUnhandledUniqueViolation_returns409WithoutRetryAfter', () => {
        const { host, response } = buildHttpHost()

        filter.catch(buildPrismaKnownError('P2002'), host)

        expect(response.status).toHaveBeenCalledWith(HttpStatus.CONFLICT)
        expect(response.setHeader).not.toHaveBeenCalled()
        expect(response.json).toHaveBeenCalledWith(
            expect.objectContaining({ codigo: 'RECURSO_EN_CONFLICTO' }),
        )
    })

    it('catch_withDomainErrorOnField_returnsContractShapeWithField', () => {
        const { host, response } = buildHttpHost()

        filter.catch(new DomainError('PLACA_NO_CORRESPONDE', { field: 'placa' }), host)

        expect(response.status).toHaveBeenCalledWith(HttpStatus.UNPROCESSABLE_ENTITY)
        expect(response.json).toHaveBeenCalledWith({
            codigo: 'PLACA_NO_CORRESPONDE',
            campo: 'placa',
            mensaje: ERROR_CODES.PLACA_NO_CORRESPONDE.message,
            requestId: REQUEST_ID,
        })
    })

    it('catch_withUnmatchedRoute_returns404RouteNotFound', () => {
        const { host, response } = buildHttpHost()

        filter.catch(new NotFoundException('Cannot GET /api/v1/unknown'), host)

        expect(response.status).toHaveBeenCalledWith(HttpStatus.NOT_FOUND)
        expect(response.json).toHaveBeenCalledWith(
            expect.objectContaining({ codigo: 'RUTA_NO_EXISTE' }),
        )
    })

    it('catch_withUnexpectedError_returns500WithoutLeakingMessage', () => {
        const { host, response } = buildHttpHost()

        filter.catch(new Error(`Unexpected failure at ${INTERNAL_DETAIL}`), host)

        expect(response.status).toHaveBeenCalledWith(HttpStatus.INTERNAL_SERVER_ERROR)
        const [body] = response.json.mock.calls[0] as [Record<string, unknown>]
        expect(body.codigo).toBe('ERROR_INTERNO')
        expect(JSON.stringify(body)).not.toContain('localhost')
    })
})
