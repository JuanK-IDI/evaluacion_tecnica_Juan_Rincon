import { DocumentType, EventType, PolicyStatus, PrismaClient, VehicleClass } from '@prisma/client'
import { formatClaimNumber, isLateNotice } from '../src/claim-notices/claim-notice.rules'
import { createSeedCipher } from './seed-cipher'

const PERFORMANCE_POLICY_NUMBER = 'AUT-0999999'
const CLAIM_NOTICE_COUNT = 41_200
const BATCH_SIZE = 500
const RANDOM_SEED = 20_261_119
const PERFORMANCE_AGENT_ID = 'A-0002'
const FIRST_OCCURRENCE = new Date('2024-11-16T00:00:00-05:00')
const MINUTES_BETWEEN_OCCURRENCES = 25
const MAX_REPORT_DELAY_MINUTES = 6 * 24 * 60
const MILLISECONDS_PER_MINUTE = 60_000
const EVENT_TYPES = Object.values(EventType)
const CITIES = ['Bogotá', 'Medellín', 'Cali', 'Barranquilla', 'Bucaramanga', 'Pereira']

type RandomGenerator = () => number

const createSeededRandom = (seed: number): RandomGenerator => {
    let state = seed
    return () => {
        state = (state + 0x6d2b79f5) | 0
        let mixed = Math.imul(state ^ (state >>> 15), 1 | state)
        mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed
        return ((mixed ^ (mixed >>> 14)) >>> 0) / 4_294_967_296
    }
}

const pickRandom = <T>(random: RandomGenerator, values: readonly T[]): T =>
    values[Math.floor(random() * values.length)]

const upsertPerformancePolicy = (prisma: PrismaClient) => {
    const policy = {
        policyNumber: PERFORMANCE_POLICY_NUMBER,
        plate: 'ZZZ999',
        vehicleClass: VehicleClass.CAMIONETA,
        policyholder: 'Transportes Sintéticos S.A.S.',
        coverageStartDate: new Date('2024-11-01T00:00:00.000Z'),
        coverageEndDate: new Date('2027-10-31T00:00:00.000Z'),
        status: PolicyStatus.ACTIVA,
    }
    return prisma.policy.upsert({
        where: { policyNumber: PERFORMANCE_POLICY_NUMBER },
        create: policy,
        update: policy,
        select: { id: true },
    })
}

const reserveClaimNumberSequenceValues = async (
    prisma: PrismaClient,
    count: number,
): Promise<number[]> => {
    const rows = await prisma.$queryRaw<{ value: bigint }[]>`
        SELECT nextval('claim_number_seq') AS value FROM generate_series(1, ${count})
    `
    return rows.map(row => Number(row.value))
}

const buildClaimNotice = (
    policyId: string,
    index: number,
    sequenceValue: number,
    random: RandomGenerator,
) => {
    const occurredAt = new Date(
        FIRST_OCCURRENCE.getTime() + index * MINUTES_BETWEEN_OCCURRENCES * MILLISECONDS_PER_MINUTE,
    )
    const reportDelayMinutes = 30 + Math.floor(random() * MAX_REPORT_DELAY_MINUTES)
    const reportedAt = new Date(occurredAt.getTime() + reportDelayMinutes * MILLISECONDS_PER_MINUTE)
    return {
        claimNumber: formatClaimNumber(reportedAt, sequenceValue),
        policyId,
        occurredAt,
        reportedAt,
        eventType: pickRandom(random, EVENT_TYPES),
        city: pickRandom(random, CITIES),
        description: `Aviso sintético número ${index + 1} para medición de rendimiento.`,
        driverDocumentType: DocumentType.CC,
        driverDocumentNumber: String(1_000_000_000 + Math.floor(random() * 99_999_999)),
        driverPhone: `3${String(Math.floor(random() * 1_000_000_000)).padStart(9, '0')}`,
        isLateNotice: isLateNotice(occurredAt, reportedAt),
        agentId: PERFORMANCE_AGENT_ID,
    }
}

const seedPerformanceDataset = async (): Promise<void> => {
    const prisma = new PrismaClient()
    try {
        const { id: policyId } = await upsertPerformancePolicy(prisma)
        const existingCount = await prisma.claimNotice.count({ where: { policyId } })
        if (existingCount >= CLAIM_NOTICE_COUNT) {
            console.info(`Performance dataset already present (${existingCount} claim notices)`)
            return
        }
        await prisma.claimNotice.deleteMany({ where: { policyId } })
        const random = createSeededRandom(RANDOM_SEED)
        const cipher = createSeedCipher()
        const sequenceValues = await reserveClaimNumberSequenceValues(prisma, CLAIM_NOTICE_COUNT)
        for (let batchStart = 0; batchStart < CLAIM_NOTICE_COUNT; batchStart += BATCH_SIZE) {
            const claimNoticesBatch = sequenceValues
                .slice(batchStart, batchStart + BATCH_SIZE)
                .map((sequenceValue, offset) =>
                    buildClaimNotice(policyId, batchStart + offset, sequenceValue, random),
                )
                .map(claimNotice => ({
                    ...claimNotice,
                    driverDocumentNumber: cipher.encrypt(claimNotice.driverDocumentNumber),
                    driverPhone: cipher.encrypt(claimNotice.driverPhone),
                }))
            await prisma.claimNotice.createMany({ data: claimNoticesBatch })
        }
        console.info(`Seeded ${CLAIM_NOTICE_COUNT} claim notices for ${PERFORMANCE_POLICY_NUMBER}`)
    } finally {
        await prisma.$disconnect()
    }
}

void seedPerformanceDataset().catch((error: unknown) => {
    console.error('Performance seed failed', error)
    process.exitCode = 1
})
