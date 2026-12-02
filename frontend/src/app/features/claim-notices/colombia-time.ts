export const COLOMBIA_UTC_OFFSET = '-05:00'

const COLOMBIA_UTC_OFFSET_MILLISECONDS = -5 * 60 * 60 * 1_000
const MILLISECONDS_PER_DAY = 24 * 60 * 60 * 1_000
const LOCAL_DATE_TIME_PATTERN = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/

export const toColombianLocalDateTime = (instant: Date): string =>
    new Date(instant.getTime() + COLOMBIA_UTC_OFFSET_MILLISECONDS).toISOString().slice(0, 16)

export const toColombianInstant = (localDateTime: string): Date | undefined => {
    if (!LOCAL_DATE_TIME_PATTERN.test(localDateTime)) {
        return undefined
    }
    const instant = new Date(`${localDateTime}:00${COLOMBIA_UTC_OFFSET}`)
    const isRealCalendarValue =
        !Number.isNaN(instant.getTime()) && toColombianLocalDateTime(instant) === localDateTime
    return isRealCalendarValue ? instant : undefined
}

export const toOccurredAtPayload = (localDateTime: string): string =>
    `${localDateTime}:00${COLOMBIA_UTC_OFFSET}`

const startOfColombianDay = (calendarDate: string): number =>
    new Date(`${calendarDate}T00:00:00${COLOMBIA_UTC_OFFSET}`).getTime()

export const isWithinCoverage = (
    occurredAt: Date,
    coverageStartDate: string,
    coverageEndDate: string,
): boolean => {
    const coverageStart = startOfColombianDay(coverageStartDate)
    const coverageEndExclusive = startOfColombianDay(coverageEndDate) + MILLISECONDS_PER_DAY
    return occurredAt.getTime() >= coverageStart && occurredAt.getTime() < coverageEndExclusive
}
