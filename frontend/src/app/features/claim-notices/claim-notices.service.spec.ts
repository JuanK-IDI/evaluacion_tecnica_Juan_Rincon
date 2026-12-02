import { provideHttpClient, withInterceptors } from '@angular/common/http'
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing'
import { TestBed } from '@angular/core/testing'
import { apiErrorInterceptor, REQUEST_TIMEOUT_MILLISECONDS } from '../../core/api-error.interceptor'
import { ApiError, NETWORK_ERROR_CODE } from '../../core/api-error.model'
import {
    ClaimNotice,
    ClaimNoticesPage,
    CreateClaimNoticeRequest,
    RegisterClaimNoticeResult,
} from './claim-notices.models'
import { ClaimNoticesService } from './claim-notices.service'

const CLAIM_NOTICES_URL = '/api/v1/polizas/AUT-0004127/avisos'
const SERVICE_UNAVAILABLE = { status: 503, statusText: 'Service Unavailable' }
const SERVICE_UNAVAILABLE_BODY = {
    codigo: 'SERVICIO_NO_DISPONIBLE',
    mensaje: 'El servicio no está disponible.',
}

const CLAIM_NOTICE: ClaimNotice = {
    radicado: 'SIN-2026-0418734',
    placa: 'JKP482',
    fechaOcurrencia: '2026-11-17T21:30:00-05:00',
    fechaAviso: '2026-11-18T08:05:00-05:00',
    tipoEvento: 'CHOQUE_SIMPLE',
    ciudad: 'Bogotá',
    conductor: { tipoDocumento: 'CC', numeroDocumento: 'XXXXXX4410', telefono: 'XXXXXX7781' },
    extemporaneo: false,
    estado: 'REGISTRADO',
}

const PAGE: ClaimNoticesPage = {
    poliza: {
        numero: 'AUT-0004127',
        placa: 'JKP482',
        clase: 'AUTOMOVIL',
        tomador: 'Laura Gómez Pardo',
        vigenciaDesde: '2026-03-01',
        vigenciaHasta: '2027-02-28',
        estado: 'ACTIVA',
    },
    avisos: [CLAIM_NOTICE],
    siguienteCursor: null,
}

const REQUEST: CreateClaimNoticeRequest = {
    placa: 'JKP482',
    fechaOcurrencia: '2026-11-17T21:30:00-05:00',
    tipoEvento: 'CHOQUE_SIMPLE',
    ciudad: 'Bogotá',
    descripcion: 'Choque leve por alcance en un semáforo, sin heridos.',
    conductor: { tipoDocumento: 'CC', numeroDocumento: '1020304410', telefono: '3104427781' },
}

describe('ClaimNoticesService', () => {
    let service: ClaimNoticesService
    let httpTesting: HttpTestingController

    const matchClaimNoticesRequest = (method: string) => ({ method, url: CLAIM_NOTICES_URL })

    beforeEach(() => {
        vi.useFakeTimers()
        TestBed.configureTestingModule({
            providers: [
                provideHttpClient(withInterceptors([apiErrorInterceptor])),
                provideHttpClientTesting(),
            ],
        })
        service = TestBed.inject(ClaimNoticesService)
        httpTesting = TestBed.inject(HttpTestingController)
    })

    afterEach(() => {
        httpTesting.verify()
        vi.useRealTimers()
    })

    it('listClaimNotices_withoutCursor_requestsBoundedFirstPage', () => {
        let page: ClaimNoticesPage | undefined

        service.listClaimNotices('AUT-0004127').subscribe(value => (page = value))
        const request = httpTesting.expectOne(req => req.url === CLAIM_NOTICES_URL)
        request.flush(PAGE)

        expect(request.request.params.get('limite')).toBe('20')
        expect(request.request.params.has('cursor')).toBe(false)
        expect(page).toEqual(PAGE)
    })

    it('listClaimNotices_whenServiceUnavailableOnce_retriesAfterBackoff', () => {
        let page: ClaimNoticesPage | undefined
        service.listClaimNotices('AUT-0004127').subscribe(value => (page = value))

        httpTesting
            .expectOne(req => req.url === CLAIM_NOTICES_URL)
            .flush(SERVICE_UNAVAILABLE_BODY, SERVICE_UNAVAILABLE)
        vi.advanceTimersByTime(499)
        httpTesting.expectNone(req => req.url === CLAIM_NOTICES_URL)
        vi.advanceTimersByTime(1)
        httpTesting.expectOne(req => req.url === CLAIM_NOTICES_URL).flush(PAGE)

        expect(page).toEqual(PAGE)
    })

    it('listClaimNotices_whenServiceStaysUnavailable_givesUpAfterTwoRetries', () => {
        let failure: ApiError | undefined
        service.listClaimNotices('AUT-0004127').subscribe({ error: error => (failure = error) })

        for (const backoff of [500, 1_000]) {
            httpTesting
                .expectOne(req => req.url === CLAIM_NOTICES_URL)
                .flush(SERVICE_UNAVAILABLE_BODY, SERVICE_UNAVAILABLE)
            vi.advanceTimersByTime(backoff)
        }
        httpTesting
            .expectOne(req => req.url === CLAIM_NOTICES_URL)
            .flush(SERVICE_UNAVAILABLE_BODY, SERVICE_UNAVAILABLE)

        expect(failure).toMatchObject({ statusCode: 503, code: 'SERVICIO_NO_DISPONIBLE' })
    })

    it('listClaimNotices_whenPolicyDoesNotExist_failsWithoutRetrying', () => {
        let failure: ApiError | undefined
        service.listClaimNotices('AUT-0004127').subscribe({ error: error => (failure = error) })

        httpTesting
            .expectOne(req => req.url === CLAIM_NOTICES_URL)
            .flush(
                { codigo: 'POLIZA_NO_EXISTE', mensaje: 'La póliza no existe.' },
                { status: 404, statusText: 'Not Found' },
            )
        vi.advanceTimersByTime(5_000)

        httpTesting.expectNone(req => req.url === CLAIM_NOTICES_URL)
        expect(failure?.code).toBe('POLIZA_NO_EXISTE')
    })

    it.each([
        [201, false],
        [200, true],
    ])('registerClaimNotice_whenServerAnswers %i_reportsReplay %s', (status, expectedIsReplay) => {
        let result: RegisterClaimNoticeResult | undefined

        service.registerClaimNotice('AUT-0004127', REQUEST).subscribe(value => (result = value))
        const request = httpTesting.expectOne(matchClaimNoticesRequest('POST'))
        request.flush(CLAIM_NOTICE, { status, statusText: 'OK' })

        expect(request.request.body).toEqual(REQUEST)
        expect(result).toEqual({ claimNotice: CLAIM_NOTICE, isReplay: expectedIsReplay })
    })

    it('registerClaimNotice_whenServiceUnavailable_neverRetriesAutomatically', () => {
        let failure: ApiError | undefined
        service
            .registerClaimNotice('AUT-0004127', REQUEST)
            .subscribe({ error: error => (failure = error) })

        httpTesting
            .expectOne(matchClaimNoticesRequest('POST'))
            .flush(SERVICE_UNAVAILABLE_BODY, SERVICE_UNAVAILABLE)
        vi.advanceTimersByTime(5_000)

        httpTesting.expectNone(matchClaimNoticesRequest('POST'))
        expect(failure?.statusCode).toBe(503)
    })

    it('registerClaimNotice_whenServerDoesNotAnswerInTime_failsAsNetworkErrorWithoutRetrying', () => {
        let failure: ApiError | undefined
        service
            .registerClaimNotice('AUT-0004127', REQUEST)
            .subscribe({ error: error => (failure = error) })
        const pendingRequest = httpTesting.expectOne(matchClaimNoticesRequest('POST'))

        vi.advanceTimersByTime(REQUEST_TIMEOUT_MILLISECONDS)

        expect(pendingRequest.cancelled).toBe(true)
        expect(failure?.code).toBe(NETWORK_ERROR_CODE)
        httpTesting.expectNone(matchClaimNoticesRequest('POST'))
    })
})
