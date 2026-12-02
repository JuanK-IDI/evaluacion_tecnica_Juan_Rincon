const CLAIM_NUMBER_SEGMENT_SEPARATOR = '-'

export const spellClaimNumber = (claimNumber: string): string =>
    claimNumber
        .split(CLAIM_NUMBER_SEGMENT_SEPARATOR)
        .map(segment => segment.split('').join(' '))
        .join(', ')
