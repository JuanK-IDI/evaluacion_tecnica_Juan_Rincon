import { ConsoleLogger } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import { Test } from '@nestjs/testing'
import { ClaimNoticesRepository, ClaimNoticeRecord, PolicyRecord } from './claim-notices.repository'
import { ClaimNoticesService } from './claim-notices.service'
import { Clock } from './clock'
import { CreateClaimNoticeDto } from './dto/create-claim-notice.dto'

const NOW = new Date('2026-11-18T08:05:00-05:00')
const REQUEST_CONTEXT = { requestId: 'unit-test-request' }

const buildPolicy = (overrides: Partial<PolicyRecord> = {}): PolicyRecord => ({
    id: '0b8f9c8e-5f2e-4d0a-9a51-1f0d7c3e2a11',
    policyNumber: 'AUT-0004127',
    plate: 'JKP482',
    vehicleClass: 'AUTOMOVIL',
    policyholder: 'Laura Gómez Pardo',
    coverageStartDate: new Date('2026-03-01T00:00:00.000Z'),
    coverageEndDate: new Date('2027-02-28T00:00:00.000Z'),
    status: 'ACTIVA',
    ...overrides,
})

const buildInput = (overrides: Partial<CreateClaimNoticeDto> = {}): CreateClaimNoticeDto => ({
    placa: 'JKP482',
    fechaOcurrencia: '2026-11-17T21:30:00-05:00',
    tipoEvento: 'CHOQUE_SIMPLE',
    ciudad: 'Bogotá',
    descripcion: 'Choque leve por alcance en un semáforo, sin heridos.',
    conductor: { tipoDocumento: 'CC', numeroDocumento: '1020304410', telefono: '3104427781' },
    ...overrides,
})

const buildClaimNoticeRecord = (overrides: Partial<ClaimNoticeRecord> = {}): ClaimNoticeRecord => ({
    id: '5c1d9e44-7a2b-4f3c-8d6e-9b0a1c2d3e4f',
    claimNumber: 'SIN-2026-0418734',
    occurredAt: new Date('2026-11-17T21:30:00-05:00'),
    reportedAt: new Date('2026-11-18T07:00:00-05:00'),
    eventType: 'CHOQUE_SIMPLE',
    city: 'Bogotá',
    driverDocumentType: 'CC',
    driverDocumentNumber: '1020304410',
    driverPhone: '3104427781',
    isLateNotice: false,
    status: 'REGISTRADO',
    ...overrides,
})

describe('ClaimNoticesService', () => {
    let claimNoticesService: ClaimNoticesService
    const repositoryMock = {
        findPolicyByNumber: jest.fn(),
        nextClaimNumberSequenceValue: jest.fn(),
        createUnlessSameEventExists: jest.fn(),
        findSameEvent: jest.fn(),
        findPage: jest.fn(),
    }

    beforeEach(async () => {
        jest.resetAllMocks()
        repositoryMock.nextClaimNumberSequenceValue.mockResolvedValue(418734)
        const moduleRef = await Test.createTestingModule({
            providers: [
                ClaimNoticesService,
                { provide: ClaimNoticesRepository, useValue: repositoryMock },
                { provide: Clock, useValue: { now: () => NOW } },
                { provide: ConfigService, useValue: { get: () => 'A-0001' } },
            ],
        })
            .setLogger(new ConsoleLogger())
            .compile()
        claimNoticesService = moduleRef.get(ClaimNoticesService)
    })

    it('registerClaimNotice_withMalformedPolicyNumber_throwsPolicyNotFoundWithoutQuerying', async () => {
        const registration = claimNoticesService.registerClaimNotice(
            'AUT-FL-000031',
            buildInput(),
            REQUEST_CONTEXT,
        )

        await expect(registration).rejects.toMatchObject({ code: 'POLIZA_NO_EXISTE' })
        expect(repositoryMock.findPolicyByNumber).not.toHaveBeenCalled()
    })

    it('registerClaimNotice_whenFutureDatePlateAndCoverageAllFail_reportsFutureDateFirst', async () => {
        repositoryMock.findPolicyByNumber.mockResolvedValue(buildPolicy())
        const input = buildInput({ placa: 'KLM45F', fechaOcurrencia: '2027-06-01T10:00:00-05:00' })

        const registration = claimNoticesService.registerClaimNotice(
            'AUT-0004127',
            input,
            REQUEST_CONTEXT,
        )

        await expect(registration).rejects.toMatchObject({
            code: 'FECHA_FUTURA',
            field: 'fechaOcurrencia',
        })
    })

    it('registerClaimNotice_whenPlateAndCoverageFail_reportsPlateMismatchBeforeCoverage', async () => {
        repositoryMock.findPolicyByNumber.mockResolvedValue(buildPolicy())
        const input = buildInput({ placa: 'KLM45F', fechaOcurrencia: '2026-02-01T10:00:00-05:00' })

        const registration = claimNoticesService.registerClaimNotice(
            'AUT-0004127',
            input,
            REQUEST_CONTEXT,
        )

        await expect(registration).rejects.toMatchObject({
            code: 'PLACA_NO_CORRESPONDE',
            field: 'placa',
        })
        expect(repositoryMock.createUnlessSameEventExists).not.toHaveBeenCalled()
    })

    it('registerClaimNotice_whenSameEventAlreadyExists_returnsOriginalAsReplay', async () => {
        repositoryMock.findPolicyByNumber.mockResolvedValue(buildPolicy())
        repositoryMock.createUnlessSameEventExists.mockResolvedValue(undefined)
        repositoryMock.findSameEvent.mockResolvedValue(
            buildClaimNoticeRecord({ claimNumber: 'SIN-2026-0418700', city: 'Medellín' }),
        )

        const result = await claimNoticesService.registerClaimNotice(
            'AUT-0004127',
            buildInput(),
            REQUEST_CONTEXT,
        )

        expect(result.isReplay).toBe(true)
        expect(result.claimNotice).toMatchObject({
            radicado: 'SIN-2026-0418700',
            ciudad: 'Medellín',
            fechaAviso: '2026-11-18T07:00:00-05:00',
        })
    })

    it('registerClaimNotice_whenConflictingEventCannotBeRead_throwsResourceConflict', async () => {
        repositoryMock.findPolicyByNumber.mockResolvedValue(buildPolicy())
        repositoryMock.createUnlessSameEventExists.mockResolvedValue(undefined)
        repositoryMock.findSameEvent.mockResolvedValue(null)

        const registration = claimNoticesService.registerClaimNotice(
            'AUT-0004127',
            buildInput(),
            REQUEST_CONTEXT,
        )

        await expect(registration).rejects.toMatchObject({ code: 'RECURSO_EN_CONFLICTO' })
    })

    it('listClaimNotices_withTamperedCursor_throwsInvalidDataWithoutQuerying', async () => {
        const listing = claimNoticesService.listClaimNotices('AUT-0004127', { cursor: 'abc' })

        await expect(listing).rejects.toMatchObject({ code: 'DATOS_INVALIDOS', field: 'cursor' })
        expect(repositoryMock.findPolicyByNumber).not.toHaveBeenCalled()
    })
})
