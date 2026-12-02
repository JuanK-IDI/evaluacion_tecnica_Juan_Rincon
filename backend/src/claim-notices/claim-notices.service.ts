import { Injectable, Logger } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import { performance } from 'node:perf_hooks'
import { DomainError } from '../common/errors/domain-error'
import { EnvironmentVariables } from '../config/env.validation'
import {
    ClaimNoticeCursor,
    decodeClaimNoticeCursor,
    encodeClaimNoticeCursor,
} from './claim-notice-cursor'
import { formatClaimNumber, isInFuture, isLateNotice, isWithinCoverage } from './claim-notice.rules'
import { toClaimNoticeResponse, toPolicyResponse } from './claim-notices.mapper'
import { ClaimNoticeRecord, ClaimNoticesRepository, PolicyRecord } from './claim-notices.repository'
import { Clock } from './clock'
import { formatCalendarDate, truncateToMinute } from './colombia-time'
import { ClaimNoticeResponseDto } from './dto/claim-notice-response.dto'
import {
    DEFAULT_PAGE_SIZE,
    FIELD_MESSAGES,
    POLICY_NUMBER_PATTERN,
} from './dto/claim-notice.patterns'
import { ClaimNoticesPageResponseDto } from './dto/claim-notices-page-response.dto'
import { ClaimNoticesQueryDto } from './dto/claim-notices-query.dto'
import { CreateClaimNoticeDto } from './dto/create-claim-notice.dto'

export type RequestContext = { readonly requestId: string }

export type RegisterClaimNoticeResult = {
    readonly claimNotice: ClaimNoticeResponseDto
    readonly isReplay: boolean
}

type ClaimNoticeCandidate = {
    readonly policy: PolicyRecord
    readonly input: CreateClaimNoticeDto
    readonly occurredAt: Date
    readonly reportedAt: Date
}

type PersistedClaimNotice = {
    readonly record: ClaimNoticeRecord
    readonly isReplay: boolean
}

@Injectable()
export class ClaimNoticesService {
    private readonly logger = new Logger(ClaimNoticesService.name)
    private readonly agentId: string

    constructor(
        private readonly claimNoticesRepository: ClaimNoticesRepository,
        private readonly clock: Clock,
        configService: ConfigService<EnvironmentVariables, true>,
    ) {
        this.agentId = configService.get('TEST_AGENT_ID', { infer: true })
    }

    async registerClaimNotice(
        policyNumber: string,
        input: CreateClaimNoticeDto,
        context: RequestContext,
    ): Promise<RegisterClaimNoticeResult> {
        const startedAt = performance.now()
        const policy = await this.findPolicyOrThrow(policyNumber)
        const candidate: ClaimNoticeCandidate = {
            policy,
            input,
            occurredAt: truncateToMinute(new Date(input.fechaOcurrencia)),
            reportedAt: this.clock.now(),
        }
        this.assertClaimNoticeIsAccepted(candidate)
        const { record, isReplay } = await this.persistUnlessSameEventExists(candidate)
        this.logger.log({
            message: 'Claim notice registered',
            requestId: context.requestId,
            policyNumber,
            claimNumber: record.claimNumber,
            outcome: isReplay ? 'REPLAYED' : 'CREATED',
            durationMs: Math.round(performance.now() - startedAt),
        })
        return { claimNotice: toClaimNoticeResponse(record, policy.plate), isReplay }
    }

    async listClaimNotices(
        policyNumber: string,
        query: ClaimNoticesQueryDto,
    ): Promise<ClaimNoticesPageResponseDto> {
        const cursor = query.cursor ? this.decodeCursorOrThrow(query.cursor) : undefined
        const policy = await this.findPolicyOrThrow(policyNumber)
        const page = await this.claimNoticesRepository.findPage(
            policy.id,
            query.limite ?? DEFAULT_PAGE_SIZE,
            cursor,
        )
        const lastRecord = page.records.at(-1)
        return {
            poliza: toPolicyResponse(policy),
            avisos: page.records.map(record => toClaimNoticeResponse(record, policy.plate)),
            siguienteCursor:
                page.hasMore && lastRecord ? encodeClaimNoticeCursor(lastRecord) : null,
        }
    }

    private async findPolicyOrThrow(policyNumber: string): Promise<PolicyRecord> {
        if (!POLICY_NUMBER_PATTERN.test(policyNumber)) {
            throw new DomainError('POLIZA_NO_EXISTE')
        }
        const policy = await this.claimNoticesRepository.findPolicyByNumber(policyNumber)
        if (!policy) {
            throw new DomainError('POLIZA_NO_EXISTE')
        }
        return policy
    }

    private decodeCursorOrThrow(encodedCursor: string): ClaimNoticeCursor {
        const cursor = decodeClaimNoticeCursor(encodedCursor)
        if (!cursor) {
            throw new DomainError('DATOS_INVALIDOS', {
                field: 'cursor',
                message: FIELD_MESSAGES.cursor,
            })
        }
        return cursor
    }

    private assertClaimNoticeIsAccepted({
        policy,
        input,
        occurredAt,
        reportedAt,
    }: ClaimNoticeCandidate): void {
        if (isInFuture(occurredAt, reportedAt)) {
            throw new DomainError('FECHA_FUTURA', { field: 'fechaOcurrencia' })
        }
        if (input.placa !== policy.plate) {
            throw new DomainError('PLACA_NO_CORRESPONDE', { field: 'placa' })
        }
        if (!isWithinCoverage(occurredAt, policy)) {
            throw new DomainError('POLIZA_NO_VIGENTE', {
                field: 'fechaOcurrencia',
                message: `La póliza no estaba vigente en la fecha de ocurrencia (vigencia ${formatCalendarDate(policy.coverageStartDate)} a ${formatCalendarDate(policy.coverageEndDate)}).`,
            })
        }
    }

    private async persistUnlessSameEventExists(
        candidate: ClaimNoticeCandidate,
    ): Promise<PersistedClaimNotice> {
        const { policy, input, occurredAt, reportedAt } = candidate
        const sequenceValue = await this.claimNoticesRepository.nextClaimNumberSequenceValue()
        const created = await this.claimNoticesRepository.createUnlessSameEventExists({
            claimNumber: formatClaimNumber(reportedAt, sequenceValue),
            policyId: policy.id,
            occurredAt,
            reportedAt,
            eventType: input.tipoEvento,
            city: input.ciudad,
            description: input.descripcion,
            driverDocumentType: input.conductor.tipoDocumento,
            driverDocumentNumber: input.conductor.numeroDocumento,
            driverPhone: input.conductor.telefono,
            isLateNotice: isLateNotice(occurredAt, reportedAt),
            agentId: this.agentId,
        })
        if (created) {
            return { record: created, isReplay: false }
        }
        return { record: await this.findSameEventOrThrow(candidate), isReplay: true }
    }

    private async findSameEventOrThrow({
        policy,
        input,
        occurredAt,
    }: ClaimNoticeCandidate): Promise<ClaimNoticeRecord> {
        const existing = await this.claimNoticesRepository.findSameEvent({
            policyId: policy.id,
            occurredAt,
            eventType: input.tipoEvento,
        })
        if (!existing) {
            throw new DomainError('RECURSO_EN_CONFLICTO')
        }
        return existing
    }
}
