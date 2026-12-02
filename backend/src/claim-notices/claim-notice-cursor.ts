export type ClaimNoticeCursor = {
    readonly occurredAt: Date
    readonly id: string
}

const CURSOR_SEPARATOR = '|'
const DECODED_CURSOR_PATTERN =
    /^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z)\|([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/

export const encodeClaimNoticeCursor = (cursor: ClaimNoticeCursor): string =>
    Buffer.from(`${cursor.occurredAt.toISOString()}${CURSOR_SEPARATOR}${cursor.id}`).toString(
        'base64url',
    )

export const decodeClaimNoticeCursor = (encodedCursor: string): ClaimNoticeCursor | undefined => {
    const decoded = Buffer.from(encodedCursor, 'base64url').toString('utf8')
    const match = DECODED_CURSOR_PATTERN.exec(decoded)
    if (!match) {
        return undefined
    }
    const occurredAt = new Date(match[1])
    if (Number.isNaN(occurredAt.getTime())) {
        return undefined
    }
    return { occurredAt, id: match[2] }
}
