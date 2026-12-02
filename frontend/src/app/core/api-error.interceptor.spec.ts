import { HttpErrorResponse, HttpHeaders } from '@angular/common/http'
import { TimeoutError } from 'rxjs'
import { toApiError } from './api-error.interceptor'
import { NETWORK_ERROR_CODE, UNEXPECTED_ERROR_CODE } from './api-error.model'

describe('toApiError', () => {
    it('toApiError_withContractErrorBody_mapsCodeFieldMessageAndRetryAfter', () => {
        const response = new HttpErrorResponse({
            status: 422,
            error: {
                codigo: 'PLACA_NO_CORRESPONDE',
                campo: 'placa',
                mensaje: 'La placa no corresponde al vehículo asegurado en la póliza.',
                requestId: '7f1c2a4e-1b3d-4c8e',
            },
            headers: new HttpHeaders({ 'Retry-After': '5' }),
        })

        const apiError = toApiError(response)

        expect(apiError).toEqual({
            statusCode: 422,
            code: 'PLACA_NO_CORRESPONDE',
            field: 'placa',
            message: 'La placa no corresponde al vehículo asegurado en la póliza.',
            requestId: '7f1c2a4e-1b3d-4c8e',
            retryAfterSeconds: 5,
        })
    })

    it('toApiError_withoutResponse_returnsNetworkError', () => {
        const response = new HttpErrorResponse({ status: 0 })

        const apiError = toApiError(response)

        expect(apiError).toMatchObject({ statusCode: 0, code: NETWORK_ERROR_CODE })
    })

    it('toApiError_whenClientTimeoutExpires_returnsNetworkError', () => {
        const apiError = toApiError(new TimeoutError())

        expect(apiError.code).toBe(NETWORK_ERROR_CODE)
    })

    it('toApiError_withNonContractBody_keepsStatusAndUsesGenericMessage', () => {
        const response = new HttpErrorResponse({
            status: 504,
            error: '<html>Gateway Timeout</html>',
        })

        const apiError = toApiError(response)

        expect(apiError).toMatchObject({ statusCode: 504, code: UNEXPECTED_ERROR_CODE })
        expect(apiError.message).not.toContain('html')
    })
})
