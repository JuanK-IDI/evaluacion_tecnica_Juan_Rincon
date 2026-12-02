import { maskPersonalData } from './claim-notice.rules'
import { ClaimNoticeRecord, PolicyRecord } from './claim-notices.repository'
import { formatCalendarDate, formatColombianDateTime } from './colombia-time'
import { ClaimNoticeResponseDto } from './dto/claim-notice-response.dto'
import { PolicyResponseDto } from './dto/policy-response.dto'

export const toClaimNoticeResponse = (
    record: ClaimNoticeRecord,
    plate: string,
): ClaimNoticeResponseDto => ({
    radicado: record.claimNumber,
    placa: plate,
    fechaOcurrencia: formatColombianDateTime(record.occurredAt),
    fechaAviso: formatColombianDateTime(record.reportedAt),
    tipoEvento: record.eventType,
    ciudad: record.city,
    conductor: {
        tipoDocumento: record.driverDocumentType,
        numeroDocumento: maskPersonalData(record.driverDocumentNumber),
        telefono: maskPersonalData(record.driverPhone),
    },
    extemporaneo: record.isLateNotice,
    estado: record.status,
})

export const toPolicyResponse = (policy: PolicyRecord): PolicyResponseDto => ({
    numero: policy.policyNumber,
    placa: policy.plate,
    clase: policy.vehicleClass,
    tomador: policy.policyholder,
    vigenciaDesde: formatCalendarDate(policy.coverageStartDate),
    vigenciaHasta: formatCalendarDate(policy.coverageEndDate),
    estado: policy.status,
})
