import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { parseEnv } from 'node:util'

export const BACKEND_ROOT = resolve(__dirname, '..', '..')
export const TEST_SCHEMA = 'test'

const ENV_FILE_PATH = resolve(BACKEND_ROOT, '.env')

export const buildTestDatabaseUrl = (): string => {
    const { DATABASE_URL: databaseUrl } = parseEnv(readFileSync(ENV_FILE_PATH, 'utf8'))
    if (!databaseUrl) {
        throw new Error(`DATABASE_URL is missing in ${ENV_FILE_PATH}`)
    }
    const url = new URL(databaseUrl)
    url.searchParams.set('schema', TEST_SCHEMA)
    return url.toString()
}
