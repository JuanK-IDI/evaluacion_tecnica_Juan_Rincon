import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto'

export const ENCRYPTED_VALUE_PREFIX = 'v1.'

const ALGORITHM = 'aes-256-gcm'
const KEY_LENGTH_BYTES = 32
const IV_LENGTH_BYTES = 12
const AUTH_TAG_LENGTH_BYTES = 16
const FORMAT_VERSION = 'v1'
const SEGMENT_SEPARATOR = '.'
const SEGMENT_ENCODING = 'base64url'

export const isEncryptedValue = (value: string): boolean => value.startsWith(ENCRYPTED_VALUE_PREFIX)

export class PersonalDataCipher {
    private constructor(private readonly key: Buffer) {}

    static fromBase64Key(base64Key: string): PersonalDataCipher {
        const key = Buffer.from(base64Key, 'base64')
        if (key.length !== KEY_LENGTH_BYTES) {
            throw new Error(`The personal data key must be ${KEY_LENGTH_BYTES} bytes in base64`)
        }
        return new PersonalDataCipher(key)
    }

    encrypt(plaintext: string): string {
        const iv = randomBytes(IV_LENGTH_BYTES)
        const cipher = createCipheriv(ALGORITHM, this.key, iv, {
            authTagLength: AUTH_TAG_LENGTH_BYTES,
        })
        const ciphertext = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()])
        const segments = [iv, cipher.getAuthTag(), ciphertext].map(segment =>
            segment.toString(SEGMENT_ENCODING),
        )
        return [FORMAT_VERSION, ...segments].join(SEGMENT_SEPARATOR)
    }

    decrypt(encryptedValue: string): string {
        const [version, iv, authTag, ciphertext, ...extraSegments] =
            encryptedValue.split(SEGMENT_SEPARATOR)
        if (version !== FORMAT_VERSION || !ciphertext || extraSegments.length > 0) {
            throw new Error('Unsupported personal data format')
        }
        const decipher = createDecipheriv(ALGORITHM, this.key, Buffer.from(iv, SEGMENT_ENCODING), {
            authTagLength: AUTH_TAG_LENGTH_BYTES,
        })
        decipher.setAuthTag(Buffer.from(authTag, SEGMENT_ENCODING))
        return Buffer.concat([
            decipher.update(Buffer.from(ciphertext, SEGMENT_ENCODING)),
            decipher.final(),
        ]).toString('utf8')
    }
}
