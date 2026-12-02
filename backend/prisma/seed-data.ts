import {
    ClaimNoticeStatus,
    DocumentType,
    EventType,
    PolicyStatus,
    PrismaClient,
    VehicleClass,
} from '@prisma/client'
import { PersonalDataCipher } from '../src/claim-notices/personal-data-cipher'

const SEED_AGENT_ID = 'A-0001'

type PolicySeed = {
    readonly policyNumber: string
    readonly plate: string
    readonly vehicleClass: VehicleClass
    readonly policyholder: string
    readonly coverageStartDate: Date
    readonly coverageEndDate: Date
    readonly status: PolicyStatus
}

type ClaimNoticeSeed = {
    readonly claimNumber: string
    readonly policyNumber: string
    readonly occurredAt: Date
    readonly reportedAt: Date
    readonly eventType: EventType
    readonly city: string
    readonly description: string
    readonly driverDocumentType: DocumentType
    readonly driverDocumentNumber: string
    readonly driverPhone: string
    readonly isLateNotice: boolean
}

const toCalendarDate = (isoDate: string): Date => new Date(`${isoDate}T00:00:00.000Z`)

export const POLICIES: readonly PolicySeed[] = [
    {
        policyNumber: 'AUT-0004127',
        plate: 'JKP482',
        vehicleClass: VehicleClass.AUTOMOVIL,
        policyholder: 'Laura Gómez Pardo',
        coverageStartDate: toCalendarDate('2026-03-01'),
        coverageEndDate: toCalendarDate('2027-02-28'),
        status: PolicyStatus.ACTIVA,
    },
    {
        policyNumber: 'AUT-0102934',
        plate: 'KLM45F',
        vehicleClass: VehicleClass.MOTO,
        policyholder: 'Andrés Mejía Ruiz',
        coverageStartDate: toCalendarDate('2026-06-15'),
        coverageEndDate: toCalendarDate('2027-06-14'),
        status: PolicyStatus.ACTIVA,
    },
    {
        policyNumber: 'AUT-0215560',
        plate: 'TUV908',
        vehicleClass: VehicleClass.CAMIONETA,
        policyholder: 'Inversiones Ríoclaro S.A.S.',
        coverageStartDate: toCalendarDate('2025-11-01'),
        coverageEndDate: toCalendarDate('2026-10-31'),
        status: PolicyStatus.VENCIDA,
    },
    {
        policyNumber: 'AUT-0388211',
        plate: 'BCD731',
        vehicleClass: VehicleClass.AUTOMOVIL,
        policyholder: 'Mónica Herrera Díaz',
        coverageStartDate: toCalendarDate('2026-11-20'),
        coverageEndDate: toCalendarDate('2027-11-19'),
        status: PolicyStatus.ACTIVA,
    },
    {
        policyNumber: 'AUT-0400019',
        plate: 'WXY23C',
        vehicleClass: VehicleClass.MOTO,
        policyholder: 'Felipe Arango Soto',
        coverageStartDate: toCalendarDate('2026-01-10'),
        coverageEndDate: toCalendarDate('2027-01-09'),
        status: PolicyStatus.ACTIVA,
    },
]

export const CLAIM_NOTICES: readonly ClaimNoticeSeed[] = [
    {
        claimNumber: 'SIN-2026-0418733',
        policyNumber: 'AUT-0004127',
        occurredAt: new Date('2026-10-02T18:40:00-05:00'),
        reportedAt: new Date('2026-10-03T09:12:00-05:00'),
        eventType: EventType.CHOQUE_SIMPLE,
        city: 'Medellín',
        description: 'Choque leve por alcance en un semáforo, sin heridos.',
        driverDocumentType: DocumentType.CC,
        driverDocumentNumber: '1020304410',
        driverPhone: '3104427781',
        isLateNotice: false,
    },
    {
        claimNumber: 'SIN-2026-0301958',
        policyNumber: 'AUT-0004127',
        occurredAt: new Date('2026-08-14T07:15:00-05:00'),
        reportedAt: new Date('2026-08-21T16:02:00-05:00'),
        eventType: EventType.HURTO_PARCIAL,
        city: 'Envigado',
        description: 'Hurto de espejos retrovisores con el vehículo estacionado.',
        driverDocumentType: DocumentType.CC,
        driverDocumentNumber: '1020304410',
        driverPhone: '3104427781',
        isLateNotice: true,
    },
]

const seedPolicies = async (prisma: PrismaClient): Promise<Map<string, string>> => {
    const policyIdsByNumber = new Map<string, string>()
    for (const policy of POLICIES) {
        const { id } = await prisma.policy.upsert({
            where: { policyNumber: policy.policyNumber },
            create: policy,
            update: policy,
            select: { id: true },
        })
        policyIdsByNumber.set(policy.policyNumber, id)
    }
    return policyIdsByNumber
}

const seedClaimNotices = async (
    prisma: PrismaClient,
    cipher: PersonalDataCipher,
    policyIdsByNumber: Map<string, string>,
): Promise<void> => {
    for (const { policyNumber, ...claimNotice } of CLAIM_NOTICES) {
        const policyId = policyIdsByNumber.get(policyNumber)
        if (!policyId) {
            throw new Error(`Seed policy ${policyNumber} is missing`)
        }
        const data = {
            ...claimNotice,
            driverDocumentNumber: cipher.encrypt(claimNotice.driverDocumentNumber),
            driverPhone: cipher.encrypt(claimNotice.driverPhone),
            policyId,
            status: ClaimNoticeStatus.REGISTRADO,
            agentId: SEED_AGENT_ID,
        }
        await prisma.claimNotice.upsert({
            where: { claimNumber: claimNotice.claimNumber },
            create: data,
            update: data,
        })
    }
}

const advanceClaimNumberSequence = async (prisma: PrismaClient): Promise<void> => {
    await prisma.$executeRaw`
        SELECT setval(
            'claim_number_seq',
            GREATEST(
                (SELECT last_value FROM claim_number_seq),
                (SELECT COALESCE(MAX(substring(claim_number FROM 10)::integer), 1) FROM claim_notices)
            )
        )
    `
}

export const seedReferenceData = async (
    prisma: PrismaClient,
    cipher: PersonalDataCipher,
): Promise<void> => {
    const policyIdsByNumber = await seedPolicies(prisma)
    await seedClaimNotices(prisma, cipher, policyIdsByNumber)
    await advanceClaimNumberSequence(prisma)
}
