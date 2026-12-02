import { randomBytes } from 'node:crypto'
import { isEncryptedValue, PersonalDataCipher } from './personal-data-cipher'

const generateBase64Key = (): string => randomBytes(32).toString('base64')

describe('PersonalDataCipher', () => {
    const cipher = PersonalDataCipher.fromBase64Key(generateBase64Key())

    it('decrypt_withValueItEncrypted_returnsOriginalPlaintext', () => {
        const encrypted = cipher.encrypt('1020304410')

        const decrypted = cipher.decrypt(encrypted)

        expect(decrypted).toBe('1020304410')
    })

    it('encrypt_withPersonalData_neverStoresPlaintextAndMarksFormat', () => {
        const encrypted = cipher.encrypt('3104427781')

        expect(encrypted).not.toContain('3104427781')
        expect(isEncryptedValue(encrypted)).toBe(true)
    })

    it('encrypt_sameValueTwice_producesDifferentCiphertexts', () => {
        const first = cipher.encrypt('1020304410')
        const second = cipher.encrypt('1020304410')

        expect(first).not.toBe(second)
    })

    it('decrypt_withTamperedCiphertext_throws', () => {
        const [version, iv, authTag, ciphertext] = cipher.encrypt('1020304410').split('.')
        const tamperedBytes = Buffer.from(ciphertext, 'base64url')
        tamperedBytes[0] ^= 0x01
        const tamperedValue = [version, iv, authTag, tamperedBytes.toString('base64url')].join('.')

        const decryption = () => cipher.decrypt(tamperedValue)

        expect(decryption).toThrow()
    })

    it('decrypt_withAnotherKey_throws', () => {
        const encrypted = cipher.encrypt('1020304410')
        const otherCipher = PersonalDataCipher.fromBase64Key(generateBase64Key())

        const decryption = () => otherCipher.decrypt(encrypted)

        expect(decryption).toThrow()
    })

    it('decrypt_withPlaintextValue_throwsUnsupportedFormat', () => {
        const decryption = () => cipher.decrypt('1020304410')

        expect(decryption).toThrow('Unsupported personal data format')
    })

    it('fromBase64Key_withShortKey_throws', () => {
        const creation = () => PersonalDataCipher.fromBase64Key(randomBytes(16).toString('base64'))

        expect(creation).toThrow('32 bytes')
    })
})
