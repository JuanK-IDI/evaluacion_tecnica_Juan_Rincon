import { Injectable } from '@nestjs/common'
import { EventType, Prisma } from '@prisma/client'
import { PrismaService } from '../prisma/prisma.service'
import { ClaimNoticeCursor } from './claim-notice-cursor'
import { PersonalDataCipher } from './personal-data-cipher'

const SAME_EVENT_COLUMNS = ['policy_id', 'occurred_at', 'event_type']

const POLICY_SELECT = {
    id: true,
    policyNumber: true,
    plate: true,
    vehicleClass: true,
    policyholder: true,
    coverageStartDate: true,
    coverageEndDate: true,
    status: true,
} satisfies Prisma.PolicySelect

const CLAIM_NOTICE_SELECT = {
    id: true,
    claimNumber: true,
    occurredAt: true,
    reportedAt: true,
    eventType: true,
    city: true,
    driverDocumentType: true,
    driverDocumentNumber: true,
    driverPhone: true,
    isLateNotice: true,
    status: true,
} satisfies Prisma.ClaimNoticeSelect

export type PolicyRecord = Prisma.PolicyGetPayload<{ select: typeof POLICY_SELECT }>

export type ClaimNoticeRecord = Prisma.ClaimNoticeGetPayload<{ select: typeof CLAIM_NOTICE_SELECT }>

export type SameEventKey = {
    readonly policyId: string
    readonly occurredAt: Date
    readonly eventType: EventType
}

export type ClaimNoticesPage = {
    readonly records: readonly ClaimNoticeRecord[]
    readonly hasMore: boolean
}

const isSameEventConflict = (error: unknown): boolean => {
    if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== 'P2002') {
        return false
    }
    const target: unknown = error.meta?.target
    return (
        Array.isArray(target) &&
        target.length === SAME_EVENT_COLUMNS.length &&
        SAME_EVENT_COLUMNS.every(column => target.includes(column))
    )
}

const buildCursorFilter = (cursor: ClaimNoticeCursor): Prisma.ClaimNoticeWhereInput => ({
    OR: [
        { occurredAt: { lt: cursor.occurredAt } },
        { occurredAt: cursor.occurredAt, id: { lt: cursor.id } },
    ],
})

@Injectable()
export class ClaimNoticesRepository {
    constructor(
        private readonly prisma: PrismaService,
        private readonly personalDataCipher: PersonalDataCipher,
    ) {}

    findPolicyByNumber(policyNumber: string): Promise<PolicyRecord | null> {
        return this.prisma.policy.findUnique({ where: { policyNumber }, select: POLICY_SELECT })
    }

    async nextClaimNumberSequenceValue(): Promise<number> {
        const [{ value }] = await this.prisma.$queryRaw<[{ value: bigint }]>`
            SELECT nextval('claim_number_seq') AS value
        `
        return Number(value)
    }

    async createUnlessSameEventExists(
        data: Prisma.ClaimNoticeUncheckedCreateInput,
    ): Promise<ClaimNoticeRecord | undefined> {
        try {
            const created = await this.prisma.claimNotice.create({
                data: this.encryptPersonalData(data),
                select: CLAIM_NOTICE_SELECT,
            })
            return this.decryptPersonalData(created)
        } catch (error) {
            if (isSameEventConflict(error)) {
                return undefined
            }
            throw error
        }
    }

    async findSameEvent(key: SameEventKey): Promise<ClaimNoticeRecord | null> {
        const existing = await this.prisma.claimNotice.findUnique({
            where: { policyId_occurredAt_eventType: key },
            select: CLAIM_NOTICE_SELECT,
        })
        return existing ? this.decryptPersonalData(existing) : null
    }

    async findPage(
        policyId: string,
        pageSize: number,
        cursor?: ClaimNoticeCursor,
    ): Promise<ClaimNoticesPage> {
        const rows = await this.prisma.claimNotice.findMany({
            where: { policyId, ...(cursor ? buildCursorFilter(cursor) : {}) },
            orderBy: [{ occurredAt: 'desc' }, { id: 'desc' }],
            take: pageSize + 1,
            select: CLAIM_NOTICE_SELECT,
        })
        return {
            records: rows.slice(0, pageSize).map(row => this.decryptPersonalData(row)),
            hasMore: rows.length > pageSize,
        }
    }

    private encryptPersonalData(
        data: Prisma.ClaimNoticeUncheckedCreateInput,
    ): Prisma.ClaimNoticeUncheckedCreateInput {
        return {
            ...data,
            driverDocumentNumber: this.personalDataCipher.encrypt(data.driverDocumentNumber),
            driverPhone: this.personalDataCipher.encrypt(data.driverPhone),
        }
    }

    private decryptPersonalData<T extends ClaimNoticeRecord>(record: T): T {
        return {
            ...record,
            driverDocumentNumber: this.personalDataCipher.decrypt(record.driverDocumentNumber),
            driverPhone: this.personalDataCipher.decrypt(record.driverPhone),
        }
    }
}
