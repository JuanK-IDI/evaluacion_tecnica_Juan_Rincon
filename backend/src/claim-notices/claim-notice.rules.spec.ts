import {
    CoveragePeriod,
    formatClaimNumber,
    isInFuture,
    isLateNotice,
    isWithinCoverage,
    maskPersonalData,
} from './claim-notice.rules'

const toCalendarDate = (isoDate: string): Date => new Date(`${isoDate}T00:00:00.000Z`)

const buildCoverage = (startDate: string, endDate: string): CoveragePeriod => ({
    coverageStartDate: toCalendarDate(startDate),
    coverageEndDate: toCalendarDate(endDate),
})

describe('isWithinCoverage', () => {
    const activeCoverage = buildCoverage('2026-03-01', '2027-02-28')
    const expiredCoverage = buildCoverage('2025-11-01', '2026-10-31')

    it('isWithinCoverage_atColombianMidnightOfStartDate_returnsTrue', () => {
        const occurredAt = new Date('2026-03-01T00:00:00-05:00')

        const isCovered = isWithinCoverage(occurredAt, activeCoverage)

        expect(isCovered).toBe(true)
    })

    it('isWithinCoverage_whenUtcInstantIsStillPreviousColombianDay_returnsFalse', () => {
        const occurredAt = new Date('2026-03-01T04:59:00Z')

        const isCovered = isWithinCoverage(occurredAt, activeCoverage)

        expect(isCovered).toBe(false)
    })

    it('isWithinCoverage_atLastMinuteOfEndDate_returnsTrue', () => {
        const occurredAt = new Date('2026-10-31T23:59:00-05:00')

        const isCovered = isWithinCoverage(occurredAt, expiredCoverage)

        expect(isCovered).toBe(true)
    })

    it('isWithinCoverage_atMidnightAfterEndDate_returnsFalse', () => {
        const occurredAt = new Date('2026-11-01T00:00:00-05:00')

        const isCovered = isWithinCoverage(occurredAt, expiredCoverage)

        expect(isCovered).toBe(false)
    })
})

describe('isLateNotice', () => {
    it.each([
        ['2026-11-10T23:50:00-05:00', '2026-11-13T23:59:00-05:00', false],
        ['2026-11-10T23:50:00-05:00', '2026-11-14T00:00:00-05:00', true],
        ['2026-11-10T00:05:00-05:00', '2026-11-13T23:59:00-05:00', false],
        ['2026-10-02T18:40:00-05:00', '2026-10-03T09:12:00-05:00', false],
        ['2026-08-14T07:15:00-05:00', '2026-08-21T16:02:00-05:00', true],
    ])(
        'isLateNotice_occurredAt %s reportedAt %s_returns %s',
        (occurredAt, reportedAt, expectedIsLate) => {
            const isLate = isLateNotice(new Date(occurredAt), new Date(reportedAt))

            expect(isLate).toBe(expectedIsLate)
        },
    )
})

describe('isInFuture', () => {
    const now = new Date('2026-11-18T08:05:00-05:00')

    it('isInFuture_whenOccurredAtEqualsNow_returnsFalse', () => {
        const isFuture = isInFuture(now, now)

        expect(isFuture).toBe(false)
    })

    it('isInFuture_whenOccurredAtOneMinuteAfterNow_returnsTrue', () => {
        const isFuture = isInFuture(new Date('2026-11-18T08:06:00-05:00'), now)

        expect(isFuture).toBe(true)
    })
})

describe('formatClaimNumber', () => {
    it('formatClaimNumber_withSmallSequence_padsToSevenDigits', () => {
        const claimNumber = formatClaimNumber(new Date('2026-11-18T08:05:00-05:00'), 42)

        expect(claimNumber).toBe('SIN-2026-0000042')
    })

    it('formatClaimNumber_onNewYearsEveInColombia_usesColombianYear', () => {
        const reportedAt = new Date('2027-01-01T03:00:00Z')

        const claimNumber = formatClaimNumber(reportedAt, 418734)

        expect(claimNumber).toBe('SIN-2026-0418734')
    })
})

describe('maskPersonalData', () => {
    it('maskPersonalData_withDocumentNumber_keepsLastFourAndLength', () => {
        const masked = maskPersonalData('1020304410')

        expect(masked).toBe('XXXXXX4410')
    })

    it('maskPersonalData_withPassportNumber_masksLettersToo', () => {
        const masked = maskPersonalData('AB123456')

        expect(masked).toBe('XXXX3456')
    })
})
