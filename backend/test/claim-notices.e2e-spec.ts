import { NestExpressApplication } from '@nestjs/platform-express'
import { EventType } from '@prisma/client'
import request from 'supertest'
import { isEncryptedValue, PersonalDataCipher } from '../src/claim-notices/personal-data-cipher'
import { PrismaService } from '../src/prisma/prisma.service'
import { createTestApp, TestClock } from './setup/create-test-app'
import { resetDatabase, seedBaseData } from './setup/test-database'

const NOW = '2026-11-18T08:05:00-05:00'
const DRIVER_DOCUMENT_NUMBER = '1020304410'
const DRIVER_PHONE = '3104427781'
const SEEDED_CLAIM_NOTICE_COUNT = 2

type ClaimNoticeBody = {
    readonly radicado: string
    readonly fechaAviso: string
    readonly extemporaneo: boolean
    readonly ciudad: string
}

type ClaimNoticesPageBody = {
    readonly avisos: readonly ClaimNoticeBody[]
    readonly siguienteCursor: string | null
}

type ErrorBody = {
    readonly codigo: string
    readonly campo?: string
    readonly mensaje: string
    readonly requestId: string
}

const VALID_PAYLOAD = {
    placa: 'JKP482',
    fechaOcurrencia: '2026-11-17T21:30:00-05:00',
    tipoEvento: 'CHOQUE_SIMPLE',
    ciudad: 'Bogotá',
    descripcion: 'Choque leve por alcance en un semáforo, sin heridos.',
    conductor: {
        tipoDocumento: 'CC',
        numeroDocumento: DRIVER_DOCUMENT_NUMBER,
        telefono: DRIVER_PHONE,
    },
}

const buildPayload = (overrides: Record<string, unknown> = {}) => ({
    ...VALID_PAYLOAD,
    ...overrides,
})

const captureLogOutput = () => {
    const chunks: string[] = []
    const capture = ((chunk: string | Uint8Array) => {
        chunks.push(String(chunk))
        return true
    }) as typeof process.stdout.write
    const spies = [
        jest.spyOn(process.stdout, 'write').mockImplementation(capture),
        jest.spyOn(process.stderr, 'write').mockImplementation(capture),
    ]
    return {
        output: () => chunks.join(''),
        restore: () => spies.forEach(spy => spy.mockRestore()),
    }
}

describe('Claim notices (e2e)', () => {
    let app: NestExpressApplication
    let clock: TestClock
    let prisma: PrismaService
    let cipher: PersonalDataCipher

    const postClaimNotice = (policyNumber: string, payload: object) =>
        request(app.getHttpServer()).post(`/api/v1/polizas/${policyNumber}/avisos`).send(payload)

    const getClaimNotices = (policyNumber: string, query: Record<string, string | number> = {}) =>
        request(app.getHttpServer()).get(`/api/v1/polizas/${policyNumber}/avisos`).query(query)

    beforeAll(async () => {
        ;({ app, clock } = await createTestApp())
        prisma = app.get(PrismaService)
        cipher = app.get(PersonalDataCipher)
    })

    beforeEach(async () => {
        await resetDatabase(prisma)
        await seedBaseData(prisma, cipher)
        clock.setNow(NOW)
    })

    afterAll(async () => {
        await app.close()
    })

    describe('POST /api/v1/polizas/:numero/avisos', () => {
        it('createClaimNotice_withValidPayload_returns201WithClaimNumberAndMaskedDriver', async () => {
            const response = await postClaimNotice('AUT-0004127', VALID_PAYLOAD)

            expect(response.status).toBe(201)
            expect(response.body).toEqual({
                radicado: 'SIN-2026-0418734',
                placa: 'JKP482',
                fechaOcurrencia: '2026-11-17T21:30:00-05:00',
                fechaAviso: NOW,
                tipoEvento: 'CHOQUE_SIMPLE',
                ciudad: 'Bogotá',
                conductor: {
                    tipoDocumento: 'CC',
                    numeroDocumento: 'XXXXXX4410',
                    telefono: 'XXXXXX7781',
                },
                extemporaneo: false,
                estado: 'REGISTRADO',
            })
            const persisted = await prisma.claimNotice.findUniqueOrThrow({
                where: { claimNumber: 'SIN-2026-0418734' },
            })
            expect(persisted).toMatchObject({ agentId: 'A-0001', reportedAt: new Date(NOW) })
            expect(cipher.decrypt(persisted.driverDocumentNumber)).toBe(DRIVER_DOCUMENT_NUMBER)
            expect(cipher.decrypt(persisted.driverPhone)).toBe(DRIVER_PHONE)
        })

        it('createClaimNotice_withValidPayload_storesDriverPersonalDataEncrypted', async () => {
            await postClaimNotice('AUT-0004127', VALID_PAYLOAD)

            const [storedRow] = await prisma.$queryRaw<
                { document_number: string; phone: string }[]
            >`
                SELECT driver_document_number AS document_number, driver_phone AS phone
                FROM claim_notices WHERE claim_number = 'SIN-2026-0418734'
            `

            expect(isEncryptedValue(storedRow.document_number)).toBe(true)
            expect(isEncryptedValue(storedRow.phone)).toBe(true)
            expect(storedRow.document_number).not.toContain(DRIVER_DOCUMENT_NUMBER)
            expect(storedRow.phone).not.toContain(DRIVER_PHONE)
        })

        it('database_whenPersonalDataArrivesInPlaintext_rejectsTheRow', async () => {
            const policy = await prisma.policy.findUniqueOrThrow({
                where: { policyNumber: 'AUT-0004127' },
            })

            const plaintextInsert = prisma.claimNotice.create({
                data: {
                    claimNumber: 'SIN-2026-0999999',
                    policyId: policy.id,
                    occurredAt: new Date('2026-11-17T21:30:00-05:00'),
                    reportedAt: new Date(NOW),
                    eventType: EventType.CHOQUE_SIMPLE,
                    city: 'Bogotá',
                    description: 'Inserción directa sin pasar por el repositorio.',
                    driverDocumentType: 'CC',
                    driverDocumentNumber: DRIVER_DOCUMENT_NUMBER,
                    driverPhone: DRIVER_PHONE,
                    isLateNotice: false,
                    agentId: 'A-0001',
                },
            })

            await expect(plaintextInsert).rejects.toThrow('encrypted_check')
            expect(await prisma.claimNotice.count()).toBe(SEEDED_CLAIM_NOTICE_COUNT)
        })

        it('createClaimNotice_withLowercasePlateAndSurroundingSpaces_normalizesAndReturns201', async () => {
            const response = await postClaimNotice(
                'AUT-0004127',
                buildPayload({ placa: ' jkp482 ', ciudad: '  Bogotá  ' }),
            )

            expect(response.status).toBe(201)
            expect(response.body).toMatchObject({ placa: 'JKP482', ciudad: 'Bogotá' })
        })

        it('createClaimNotice_whenReportedAfterThreeDays_returns201MarkedLate', async () => {
            clock.setNow('2026-11-14T00:00:00-05:00')

            const response = await postClaimNotice(
                'AUT-0004127',
                buildPayload({ fechaOcurrencia: '2026-11-10T23:50:00-05:00' }),
            )

            expect(response.status).toBe(201)
            expect((response.body as ClaimNoticeBody).extemporaneo).toBe(true)
        })

        it('createClaimNotice_whenReportedOnThirdDay_returns201NotLate', async () => {
            clock.setNow('2026-11-13T23:59:00-05:00')

            const response = await postClaimNotice(
                'AUT-0004127',
                buildPayload({ fechaOcurrencia: '2026-11-10T23:50:00-05:00' }),
            )

            expect(response.status).toBe(201)
            expect((response.body as ClaimNoticeBody).extemporaneo).toBe(false)
        })

        it('createClaimNotice_whenSameEventResent_returns200WithSameClaimNumber', async () => {
            const original = await postClaimNotice('AUT-0004127', VALID_PAYLOAD)
            clock.setNow('2026-11-18T08:20:00-05:00')

            const replay = await postClaimNotice(
                'AUT-0004127',
                buildPayload({
                    fechaOcurrencia: '2026-11-18T02:30:45Z',
                    ciudad: 'Medellín',
                    descripcion: 'Otro relato del mismo choque, dado por el asegurado.',
                }),
            )

            expect(original.status).toBe(201)
            expect(replay.status).toBe(200)
            expect(replay.body).toEqual(original.body)
            expect(await prisma.claimNotice.count()).toBe(SEEDED_CLAIM_NOTICE_COUNT + 1)
        })

        it('createClaimNotice_whenSameInstantWithOtherEventType_returns201AsDistinctEvent', async () => {
            await postClaimNotice('AUT-0004127', VALID_PAYLOAD)

            const response = await postClaimNotice(
                'AUT-0004127',
                buildPayload({ tipoEvento: 'CHOQUE_CON_HERIDOS' }),
            )

            expect(response.status).toBe(201)
            expect(await prisma.claimNotice.count()).toBe(SEEDED_CLAIM_NOTICE_COUNT + 2)
        })

        it('createClaimNotice_whenTwoIdenticalRequestsCompete_createsOnlyOne', async () => {
            const responses = await Promise.all([
                postClaimNotice('AUT-0004127', VALID_PAYLOAD),
                postClaimNotice('AUT-0004127', VALID_PAYLOAD),
            ])

            const statusCodes = responses.map(response => response.status).sort()
            expect(statusCodes).toEqual([200, 201])
            const claimNumbers = responses.map(
                response => (response.body as ClaimNoticeBody).radicado,
            )
            expect(new Set(claimNumbers).size).toBe(1)
            expect(await prisma.claimNotice.count()).toBe(SEEDED_CLAIM_NOTICE_COUNT + 1)
        })

        it.each(['AUT-9999999', 'AUT-FL-000031', 'abc'])(
            'createClaimNotice_whenPolicyDoesNotExist %s_returns404',
            async policyNumber => {
                const response = await postClaimNotice(policyNumber, VALID_PAYLOAD)

                expect(response.status).toBe(404)
                expect(response.body).toMatchObject({ codigo: 'POLIZA_NO_EXISTE' })
                expect(response.body).not.toHaveProperty('campo')
                expect(await prisma.claimNotice.count()).toBe(SEEDED_CLAIM_NOTICE_COUNT)
            },
        )

        it('createClaimNotice_whenOccurredBeforeCoverage_returns422PolicyNotInForce', async () => {
            clock.setNow('2026-11-20T10:00:00-05:00')

            const response = await postClaimNotice(
                'AUT-0388211',
                buildPayload({ placa: 'BCD731', fechaOcurrencia: '2026-11-19T22:00:00-05:00' }),
            )

            expect(response.status).toBe(422)
            expect(response.body).toMatchObject({
                codigo: 'POLIZA_NO_VIGENTE',
                campo: 'fechaOcurrencia',
            })
        })

        it('createClaimNotice_whenOccurredAfterCoverageEnd_returns422PolicyNotInForce', async () => {
            const response = await postClaimNotice(
                'AUT-0215560',
                buildPayload({ placa: 'TUV908', fechaOcurrencia: '2026-11-01T00:00:00-05:00' }),
            )

            expect(response.status).toBe(422)
            expect(response.body).toMatchObject({
                codigo: 'POLIZA_NO_VIGENTE',
                campo: 'fechaOcurrencia',
                mensaje:
                    'La póliza no estaba vigente en la fecha de ocurrencia (vigencia 2025-11-01 a 2026-10-31).',
            })
        })

        it('createClaimNotice_whenExpiredPolicyCoveredTheEvent_returns201', async () => {
            const response = await postClaimNotice(
                'AUT-0215560',
                buildPayload({ placa: 'TUV908', fechaOcurrencia: '2026-10-31T23:59:00-05:00' }),
            )

            expect(response.status).toBe(201)
            expect((response.body as ClaimNoticeBody).extemporaneo).toBe(true)
        })

        it('createClaimNotice_whenUtcInstantFallsBeforeColombianStartDate_returns422', async () => {
            const response = await postClaimNotice(
                'AUT-0004127',
                buildPayload({ fechaOcurrencia: '2026-03-01T04:59:00Z' }),
            )

            expect(response.status).toBe(422)
            expect(response.body).toMatchObject({ codigo: 'POLIZA_NO_VIGENTE' })
        })

        it('createClaimNotice_whenPlateDoesNotMatch_returns422PlateMismatch', async () => {
            const response = await postClaimNotice('AUT-0004127', buildPayload({ placa: 'KLM45F' }))

            expect(response.status).toBe(422)
            expect(response.body).toMatchObject({ codigo: 'PLACA_NO_CORRESPONDE', campo: 'placa' })
            expect((response.body as ErrorBody).mensaje).not.toContain('JKP482')
        })

        it('createClaimNotice_whenOccurredInFuture_returns422FutureDate', async () => {
            const response = await postClaimNotice(
                'AUT-0004127',
                buildPayload({ fechaOcurrencia: '2026-11-18T08:06:00-05:00' }),
            )

            expect(response.status).toBe(422)
            expect(response.body).toMatchObject({
                codigo: 'FECHA_FUTURA',
                campo: 'fechaOcurrencia',
            })
        })

        it('createClaimNotice_whenOccurredInCurrentMinute_returns201', async () => {
            const response = await postClaimNotice(
                'AUT-0004127',
                buildPayload({ fechaOcurrencia: '2026-11-18T08:05:59-05:00' }),
            )

            expect(response.status).toBe(201)
            expect(response.body).toMatchObject({ fechaOcurrencia: NOW })
        })

        it.each([
            ['placa', { placa: 'AB-123' }, 'AB-123'],
            [
                'conductor.numeroDocumento',
                { conductor: { ...VALID_PAYLOAD.conductor, numeroDocumento: 'AB123456' } },
                'AB123456',
            ],
            ['descripcion', { descripcion: 'a'.repeat(501) }, 'a'.repeat(501)],
            ['fechaOcurrencia', { fechaOcurrencia: '2026-11-17T21:30:00' }, '2026-11-17T21:30:00'],
            ['fechaAviso', { fechaAviso: NOW }, NOW],
            [
                'placa',
                { placa: 'AB-123', conductor: { ...VALID_PAYLOAD.conductor, telefono: '1' } },
                'AB-123',
            ],
        ])(
            'createClaimNotice_withInvalidField %s_returns422InvalidDataWithField',
            async (expectedField, overrides, sentValue) => {
                const response = await postClaimNotice('AUT-0004127', buildPayload(overrides))

                expect(response.status).toBe(422)
                const body = response.body as ErrorBody
                expect(body).toMatchObject({ codigo: 'DATOS_INVALIDOS', campo: expectedField })
                expect(body.mensaje).not.toContain(sentValue)
                expect(body.requestId).toEqual(expect.any(String))
                expect(await prisma.claimNotice.count()).toBe(SEEDED_CLAIM_NOTICE_COUNT)
            },
        )

        it('createClaimNotice_never_logsDriverPersonalData', async () => {
            const logCapture = captureLogOutput()

            try {
                await postClaimNotice('AUT-0004127', VALID_PAYLOAD)
                await postClaimNotice('AUT-0004127', VALID_PAYLOAD)
                await postClaimNotice(
                    'AUT-0004127',
                    buildPayload({ placa: 'KLM45F', tipoEvento: 'HURTO_TOTAL' }),
                )
                await postClaimNotice('AUT-0004127', buildPayload({ ciudad: '<script>' }))
            } finally {
                logCapture.restore()
            }

            const output = logCapture.output()
            expect(output).toContain('Claim notice registered')
            expect(output).toContain('Request rejected')
            expect(output).not.toContain(DRIVER_DOCUMENT_NUMBER)
            expect(output).not.toContain(DRIVER_PHONE)
        })
    })

    describe('GET /api/v1/polizas/:numero/avisos', () => {
        it('listClaimNotices_withExistingNotices_returnsNewestFirstMasked', async () => {
            const response = await getClaimNotices('AUT-0004127')

            expect(response.status).toBe(200)
            expect(response.body).toEqual({
                poliza: {
                    numero: 'AUT-0004127',
                    placa: 'JKP482',
                    clase: 'AUTOMOVIL',
                    tomador: 'Laura Gómez Pardo',
                    vigenciaDesde: '2026-03-01',
                    vigenciaHasta: '2027-02-28',
                    estado: 'ACTIVA',
                },
                avisos: [
                    {
                        radicado: 'SIN-2026-0418733',
                        placa: 'JKP482',
                        fechaOcurrencia: '2026-10-02T18:40:00-05:00',
                        fechaAviso: '2026-10-03T09:12:00-05:00',
                        tipoEvento: 'CHOQUE_SIMPLE',
                        ciudad: 'Medellín',
                        conductor: {
                            tipoDocumento: 'CC',
                            numeroDocumento: 'XXXXXX4410',
                            telefono: 'XXXXXX7781',
                        },
                        extemporaneo: false,
                        estado: 'REGISTRADO',
                    },
                    {
                        radicado: 'SIN-2026-0301958',
                        placa: 'JKP482',
                        fechaOcurrencia: '2026-08-14T07:15:00-05:00',
                        fechaAviso: '2026-08-21T16:02:00-05:00',
                        tipoEvento: 'HURTO_PARCIAL',
                        ciudad: 'Envigado',
                        conductor: {
                            tipoDocumento: 'CC',
                            numeroDocumento: 'XXXXXX4410',
                            telefono: 'XXXXXX7781',
                        },
                        extemporaneo: true,
                        estado: 'REGISTRADO',
                    },
                ],
                siguienteCursor: null,
            })
        })

        it('listClaimNotices_whenPolicyHasNoNotices_returnsEmptyPage', async () => {
            const response = await getClaimNotices('AUT-0400019')

            expect(response.status).toBe(200)
            expect(response.body).toMatchObject({ avisos: [], siguienteCursor: null })
        })

        it('listClaimNotices_whenPaginating_returnsEveryNoticeOnce', async () => {
            const noticeCount = 45
            const pageSize = 20
            const policy = await prisma.policy.findUniqueOrThrow({
                where: { policyNumber: 'AUT-0102934' },
            })
            const eventTypes = [
                EventType.CHOQUE_SIMPLE,
                EventType.HURTO_TOTAL,
                EventType.HURTO_PARCIAL,
            ]
            const firstOccurrence = new Date('2026-07-01T10:00:00-05:00').getTime()
            await prisma.claimNotice.createMany({
                data: Array.from({ length: noticeCount }, (_, index) => {
                    const occurredAt = new Date(firstOccurrence + Math.floor(index / 3) * 60_000)
                    return {
                        claimNumber: `SIN-2026-${String(900_000 + index).padStart(7, '0')}`,
                        policyId: policy.id,
                        occurredAt,
                        reportedAt: new Date(occurredAt.getTime() + 3_600_000),
                        eventType: eventTypes[index % eventTypes.length],
                        city: 'Cali',
                        description: 'Aviso sintético para paginación.',
                        driverDocumentType: 'CC',
                        driverDocumentNumber: cipher.encrypt(DRIVER_DOCUMENT_NUMBER),
                        driverPhone: cipher.encrypt(DRIVER_PHONE),
                        isLateNotice: false,
                        agentId: 'A-0001',
                    }
                }),
            })

            const pageSizes: number[] = []
            const collectedClaimNumbers: string[] = []
            let cursor: string | null = null
            do {
                const query: Record<string, string | number> = cursor
                    ? { limite: pageSize, cursor }
                    : { limite: pageSize }
                const response = await getClaimNotices('AUT-0102934', query)
                expect(response.status).toBe(200)
                const page = response.body as ClaimNoticesPageBody
                pageSizes.push(page.avisos.length)
                collectedClaimNumbers.push(...page.avisos.map(notice => notice.radicado))
                cursor = page.siguienteCursor
            } while (cursor)

            expect(pageSizes).toEqual([20, 20, 5])
            const expectedOrder = await prisma.claimNotice.findMany({
                where: { policyId: policy.id },
                orderBy: [{ occurredAt: 'desc' }, { id: 'desc' }],
                select: { claimNumber: true },
            })
            expect(collectedClaimNumbers).toEqual(expectedOrder.map(notice => notice.claimNumber))
        })

        it.each([
            ['cursor', { cursor: 'abc' }],
            ['cursor', { cursor: 'not a cursor!' }],
            ['limite', { limite: 51 }],
            ['limite', { limite: 0 }],
        ])(
            'listClaimNotices_withInvalid %s %o_returns422',
            async (expectedField, query: Record<string, string | number>) => {
                const response = await getClaimNotices('AUT-0004127', query)

                expect(response.status).toBe(422)
                expect(response.body).toMatchObject({
                    codigo: 'DATOS_INVALIDOS',
                    campo: expectedField,
                })
            },
        )

        it('listClaimNotices_whenPolicyDoesNotExist_returns404', async () => {
            const response = await getClaimNotices('AUT-9999999')

            expect(response.status).toBe(404)
            expect(response.body).toMatchObject({ codigo: 'POLIZA_NO_EXISTE' })
        })
    })
})
