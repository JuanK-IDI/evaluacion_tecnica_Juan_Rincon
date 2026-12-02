import {
    addCalendarDays,
    colombianCalendarDayOf,
    colombianYearOf,
    startOfColombianCalendarDay,
} from './colombia-time'

export const NOTICE_PERIOD_DAYS = 3

const CLAIM_NUMBER_PREFIX = 'SIN'
const CLAIM_NUMBER_SEQUENCE_DIGITS = 7
const VISIBLE_PERSONAL_DATA_DIGITS = 4
const PERSONAL_DATA_MASK_CHARACTER = 'X'

export type CoveragePeriod = {
    readonly coverageStartDate: Date
    readonly coverageEndDate: Date
}

export const isWithinCoverage = (occurredAt: Date, coverage: CoveragePeriod): boolean => {
    const coverageStart = startOfColombianCalendarDay(coverage.coverageStartDate)
    const coverageEndExclusive = startOfColombianCalendarDay(
        addCalendarDays(coverage.coverageEndDate, 1),
    )
    return (
        occurredAt.getTime() >= coverageStart.getTime() &&
        occurredAt.getTime() < coverageEndExclusive.getTime()
    )
}

export const calculateNoticeDeadline = (occurredAt: Date): Date =>
    startOfColombianCalendarDay(
        addCalendarDays(colombianCalendarDayOf(occurredAt), NOTICE_PERIOD_DAYS + 1),
    )

export const isLateNotice = (occurredAt: Date, reportedAt: Date): boolean =>
    reportedAt.getTime() >= calculateNoticeDeadline(occurredAt).getTime()

export const isInFuture = (occurredAt: Date, now: Date): boolean =>
    occurredAt.getTime() > now.getTime()

export const formatClaimNumber = (reportedAt: Date, sequenceValue: number): string => {
    const sequence = String(sequenceValue).padStart(CLAIM_NUMBER_SEQUENCE_DIGITS, '0')
    return `${CLAIM_NUMBER_PREFIX}-${colombianYearOf(reportedAt)}-${sequence}`
}

export const maskPersonalData = (value: string): string =>
    value.slice(-VISIBLE_PERSONAL_DATA_DIGITS).padStart(value.length, PERSONAL_DATA_MASK_CHARACTER)
