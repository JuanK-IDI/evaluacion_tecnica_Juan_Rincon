import { PersonalDataCipher } from '../src/claim-notices/personal-data-cipher'

const KEY_VARIABLE = 'PERSONAL_DATA_ENCRYPTION_KEY'

export const createSeedCipher = (): PersonalDataCipher => {
    if (!process.env[KEY_VARIABLE]) {
        process.loadEnvFile()
    }
    const base64Key = process.env[KEY_VARIABLE]
    if (!base64Key) {
        throw new Error(`${KEY_VARIABLE} is missing in .env`)
    }
    return PersonalDataCipher.fromBase64Key(base64Key)
}
