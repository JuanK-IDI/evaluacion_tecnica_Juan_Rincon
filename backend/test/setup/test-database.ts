import { seedReferenceData } from '../../prisma/seed-data'
import { PersonalDataCipher } from '../../src/claim-notices/personal-data-cipher'
import { PrismaService } from '../../src/prisma/prisma.service'
import { TEST_SCHEMA } from './test-database-url'

export const assertTestDatabase = (): void => {
    const schema = new URL(process.env.DATABASE_URL ?? '').searchParams.get('schema')
    if (schema !== TEST_SCHEMA) {
        throw new Error(`Refusing to touch schema "${schema}": tests only run on "${TEST_SCHEMA}"`)
    }
}

export const resetDatabase = async (prisma: PrismaService): Promise<void> => {
    assertTestDatabase()
    await prisma.$executeRaw`TRUNCATE TABLE claim_notices, policies RESTART IDENTITY CASCADE`
    await prisma.$executeRaw`ALTER SEQUENCE claim_number_seq RESTART WITH 1`
}

export const seedBaseData = (prisma: PrismaService, cipher: PersonalDataCipher): Promise<void> =>
    seedReferenceData(prisma, cipher)
