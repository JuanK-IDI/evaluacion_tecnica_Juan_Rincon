import { TestBed } from '@angular/core/testing'
import { Observable, of, Subject, throwError } from 'rxjs'
import { ApiError, NETWORK_ERROR_CODE } from '../../core/api-error.model'
import {
    ClaimNotice,
    ClaimNoticesPage,
    CreateClaimNoticeRequest,
    RegisterClaimNoticeResult,
} from './claim-notices.models'
import { ClaimNoticesService } from './claim-notices.service'
import {
    classifySubmissionFailure,
    ClaimNoticesStore,
    SubmissionOutcome,
} from './claim-notices.store'

const buildClaimNotice = (claimNumber: string): ClaimNotice => ({
    radicado: claimNumber,
    placa: 'JKP482',
    fechaOcurrencia: '2026-11-17T21:30:00-05:00',
    fechaAviso: '2026-11-18T08:05:00-05:00',
    tipoEvento: 'CHOQUE_SIMPLE',
    ciudad: 'Bogotá',
    conductor: { tipoDocumento: 'CC', numeroDocumento: 'XXXXXX4410', telefono: 'XXXXXX7781' },
    extemporaneo: false,
    estado: 'REGISTRADO',
})

const buildPage = (
    claimNumbers: readonly string[],
    nextCursor: string | null,
): ClaimNoticesPage => ({
    poliza: {
        numero: 'AUT-0004127',
        placa: 'JKP482',
        clase: 'AUTOMOVIL',
        tomador: 'Laura Gómez Pardo',
        vigenciaDesde: '2026-03-01',
        vigenciaHasta: '2027-02-28',
        estado: 'ACTIVA',
    },
    avisos: claimNumbers.map(buildClaimNotice),
    siguienteCursor: nextCursor,
})

const buildApiError = (overrides: Partial<ApiError>): ApiError => ({
    statusCode: 422,
    code: 'DATOS_INVALIDOS',
    message: 'La solicitud tiene datos inválidos.',
    ...overrides,
})

const REQUEST: CreateClaimNoticeRequest = {
    placa: 'JKP482',
    fechaOcurrencia: '2026-11-17T21:30:00-05:00',
    tipoEvento: 'CHOQUE_SIMPLE',
    ciudad: 'Bogotá',
    descripcion: 'Choque leve por alcance en un semáforo, sin heridos.',
    conductor: { tipoDocumento: 'CC', numeroDocumento: '1020304410', telefono: '3104427781' },
}

describe('classifySubmissionFailure', () => {
    it.each([
        [buildApiError({ statusCode: 0, code: NETWORK_ERROR_CODE }), { status: 'unknown' }],
        [buildApiError({ statusCode: 503, code: 'SERVICIO_NO_DISPONIBLE' }), { status: 'unknown' }],
        [
            buildApiError({
                statusCode: 429,
                code: 'DEMASIADAS_SOLICITUDES',
                retryAfterSeconds: 12,
            }),
            { status: 'rateLimited', retryAfterSeconds: 12 },
        ],
    ])('classifySubmissionFailure_with %o_returns %o', (error, expectedOutcome) => {
        expect(classifySubmissionFailure(error)).toEqual(expectedOutcome)
    })

    it('classifySubmissionFailure_withBusinessRejection_keepsErrorForTheField', () => {
        const error = buildApiError({ code: 'PLACA_NO_CORRESPONDE', field: 'placa' })

        expect(classifySubmissionFailure(error)).toEqual({ status: 'rejected', error })
    })
})

describe('ClaimNoticesStore', () => {
    let store: ClaimNoticesStore
    let outcomes: SubmissionOutcome[]
    const serviceMock = {
        listClaimNotices:
            vi.fn<(policyNumber: string, cursor?: string) => Observable<ClaimNoticesPage>>(),
        registerClaimNotice:
            vi.fn<
                (
                    policyNumber: string,
                    request: CreateClaimNoticeRequest,
                ) => Observable<RegisterClaimNoticeResult>
            >(),
    }

    beforeEach(() => {
        vi.resetAllMocks()
        TestBed.configureTestingModule({
            providers: [ClaimNoticesStore, { provide: ClaimNoticesService, useValue: serviceMock }],
        })
        store = TestBed.inject(ClaimNoticesStore)
        outcomes = []
        store.submissionOutcomes$.subscribe(outcome => outcomes.push(outcome))
        serviceMock.listClaimNotices.mockReturnValue(of(buildPage(['SIN-2026-0418733'], null)))
        store.load('AUT-0004127')
    })

    it('load_whenPageArrives_exposesPolicyAndNotices', () => {
        expect(store.policy()?.numero).toBe('AUT-0004127')
        expect(store.view()?.claimNotices.map(notice => notice.radicado)).toEqual([
            'SIN-2026-0418733',
        ])
    })

    it('load_whenPolicyDoesNotExist_exposesErrorState', () => {
        const notFound = buildApiError({ statusCode: 404, code: 'POLIZA_NO_EXISTE' })
        serviceMock.listClaimNotices.mockReturnValue(throwError(() => notFound))

        store.load('AUT-9999999')

        expect(store.listState()).toEqual({ status: 'error', error: notFound })
    })

    it('loadMore_withNextCursor_appendsNextPageWithoutReloadingFirst', () => {
        serviceMock.listClaimNotices.mockReturnValue(
            of(buildPage(['SIN-2026-0000002'], 'cursor-1')),
        )
        store.load('AUT-0004127')
        serviceMock.listClaimNotices.mockReturnValue(of(buildPage(['SIN-2026-0000001'], null)))

        store.loadMore()

        expect(serviceMock.listClaimNotices).toHaveBeenLastCalledWith('AUT-0004127', 'cursor-1')
        expect(store.view()?.claimNotices.map(notice => notice.radicado)).toEqual([
            'SIN-2026-0000002',
            'SIN-2026-0000001',
        ])
        expect(store.view()?.nextCursor).toBeNull()
    })

    it('register_whenCreated_exposesClaimNumberAndRefreshesList', () => {
        const result = { claimNotice: buildClaimNotice('SIN-2026-0418734'), isReplay: false }
        serviceMock.registerClaimNotice.mockReturnValue(of(result))
        serviceMock.listClaimNotices.mockReturnValue(
            of(buildPage(['SIN-2026-0418734', 'SIN-2026-0418733'], null)),
        )

        store.register(REQUEST)

        expect(store.submissionState()).toEqual({ status: 'registered', result })
        expect(store.view()?.claimNotices[0].radicado).toBe('SIN-2026-0418734')
    })

    it('register_whileSubmissionInFlight_ignoresSecondSubmit', () => {
        const pendingResponse = new Subject<RegisterClaimNoticeResult>()
        serviceMock.registerClaimNotice.mockReturnValue(pendingResponse)

        store.register(REQUEST)
        store.register(REQUEST)

        expect(store.isSubmitting()).toBe(true)
        expect(serviceMock.registerClaimNotice).toHaveBeenCalledTimes(1)
    })

    it('register_whenApiRejectsField_emitsRejectionWithField', () => {
        const rejection = buildApiError({ code: 'PLACA_NO_CORRESPONDE', field: 'placa' })
        serviceMock.registerClaimNotice.mockReturnValue(throwError(() => rejection))

        store.register(REQUEST)

        expect(outcomes).toEqual([{ status: 'rejected', error: rejection }])
    })

    it('retryLastSubmission_afterUnknownOutcome_resendsSameRequestAndGetsSameClaimNumber', () => {
        const networkError = buildApiError({ statusCode: 0, code: NETWORK_ERROR_CODE })
        const replay = { claimNotice: buildClaimNotice('SIN-2026-0418734'), isReplay: true }
        serviceMock.registerClaimNotice
            .mockReturnValueOnce(throwError(() => networkError))
            .mockReturnValueOnce(of(replay))

        store.register(REQUEST)
        expect(store.submissionState()).toEqual({ status: 'unknown' })
        store.retryLastSubmission()

        expect(serviceMock.registerClaimNotice).toHaveBeenNthCalledWith(2, 'AUT-0004127', REQUEST)
        expect(store.submissionState()).toEqual({ status: 'registered', result: replay })
    })
})
