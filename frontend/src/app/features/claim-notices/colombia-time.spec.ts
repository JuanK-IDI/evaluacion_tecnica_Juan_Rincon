import {
    isWithinCoverage,
    toColombianInstant,
    toColombianLocalDateTime,
    toOccurredAtPayload,
} from './colombia-time'

type NodeProcess = { readonly env: Record<string, string | undefined> }

const processEnvironment = (globalThis as unknown as { readonly process: NodeProcess }).process.env

const BROWSER_TIME_ZONES = ['America/Bogota', 'Asia/Tokyo', 'Europe/Madrid', 'UTC']

describe('colombiaTime', () => {
    let originalTimeZone: string | undefined

    beforeEach(() => {
        originalTimeZone = processEnvironment['TZ']
    })

    afterEach(() => {
        processEnvironment['TZ'] = originalTimeZone
    })

    it.each(BROWSER_TIME_ZONES)(
        'toColombianInstant_inBrowserTimeZone %s_interpretsInputAsColombianTime',
        timeZone => {
            processEnvironment['TZ'] = timeZone

            const instant = toColombianInstant('2026-03-01T00:00')

            expect(instant?.toISOString()).toBe('2026-03-01T05:00:00.000Z')
        },
    )

    it.each(BROWSER_TIME_ZONES)(
        'toColombianLocalDateTime_inBrowserTimeZone %s_showsColombianWallClock',
        timeZone => {
            processEnvironment['TZ'] = timeZone

            const localDateTime = toColombianLocalDateTime(new Date('2026-11-18T13:05:00Z'))

            expect(localDateTime).toBe('2026-11-18T08:05')
        },
    )

    it('toOccurredAtPayload_withLocalDateTime_sendsExplicitColombianOffset', () => {
        expect(toOccurredAtPayload('2026-11-17T21:30')).toBe('2026-11-17T21:30:00-05:00')
    })

    it('toColombianInstant_withImpossibleCalendarDate_returnsUndefined', () => {
        expect(toColombianInstant('2026-02-29T10:00')).toBeUndefined()
    })

    it.each([
        ['2026-03-01T00:00:00-05:00', true],
        ['2026-03-01T04:59:00Z', false],
        ['2027-02-28T23:59:00-05:00', true],
        ['2027-03-01T00:00:00-05:00', false],
    ])('isWithinCoverage_atInstant %s_returns %s', (occurredAt, expected) => {
        const isCovered = isWithinCoverage(new Date(occurredAt), '2026-03-01', '2027-02-28')

        expect(isCovered).toBe(expected)
    })
})
