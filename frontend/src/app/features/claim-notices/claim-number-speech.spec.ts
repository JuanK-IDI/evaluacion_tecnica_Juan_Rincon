import { spellClaimNumber } from './claim-number-speech'

describe('spellClaimNumber', () => {
    it('spellClaimNumber_withClaimNumber_readsCharacterByCharacterBySegment', () => {
        const spelled = spellClaimNumber('SIN-2026-0418734')

        expect(spelled).toBe('S I N, 2 0 2 6, 0 4 1 8 7 3 4')
    })
})
