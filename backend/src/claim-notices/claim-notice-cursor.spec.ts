import { decodeClaimNoticeCursor, encodeClaimNoticeCursor } from './claim-notice-cursor'

describe('claimNoticeCursor', () => {
    it('decodeClaimNoticeCursor_withEncodedCursor_returnsSameSortKey', () => {
        const cursor = {
            occurredAt: new Date('2026-10-02T23:40:00.000Z'),
            id: '3fb1c2a4-1b3d-4c8e-9f0a-2d6b5e8c1a97',
        }

        const decoded = decodeClaimNoticeCursor(encodeClaimNoticeCursor(cursor))

        expect(decoded).toEqual(cursor)
    })

    it.each(['abc', Buffer.from('2026-10-02|not-a-uuid').toString('base64url')])(
        'decodeClaimNoticeCursor_withTamperedCursor %s_returnsUndefined',
        tamperedCursor => {
            const decoded = decodeClaimNoticeCursor(tamperedCursor)

            expect(decoded).toBeUndefined()
        },
    )
})
