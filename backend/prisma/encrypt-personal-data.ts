import { Prisma, PrismaClient } from '@prisma/client'
import {
    ENCRYPTED_VALUE_PREFIX,
    isEncryptedValue,
    PersonalDataCipher,
} from '../src/claim-notices/personal-data-cipher'
import { createSeedCipher } from './seed-cipher'

const BATCH_SIZE = 500

const PLAINTEXT_PERSONAL_DATA_FILTER: Prisma.ClaimNoticeWhereInput = {
    OR: [
        { NOT: { driverDocumentNumber: { startsWith: ENCRYPTED_VALUE_PREFIX } } },
        { NOT: { driverPhone: { startsWith: ENCRYPTED_VALUE_PREFIX } } },
    ],
}

type PersonalDataRow = {
    readonly id: string
    readonly driverDocumentNumber: string
    readonly driverPhone: string
}

const encryptIfPlaintext = (cipher: PersonalDataCipher, value: string): string =>
    isEncryptedValue(value) ? value : cipher.encrypt(value)

const encryptBatch = async (
    prisma: PrismaClient,
    cipher: PersonalDataCipher,
    rows: readonly PersonalDataRow[],
): Promise<void> => {
    const encryptedValues = Prisma.join(
        rows.map(
            row =>
                Prisma.sql`(${row.id}::uuid, ${encryptIfPlaintext(cipher, row.driverDocumentNumber)}, ${encryptIfPlaintext(cipher, row.driverPhone)})`,
        ),
    )
    await prisma.$executeRaw`
        UPDATE claim_notices AS notice
        SET driver_document_number = encrypted.document_number, driver_phone = encrypted.phone
        FROM (VALUES ${encryptedValues}) AS encrypted(id, document_number, phone)
        WHERE notice.id = encrypted.id
    `
}

const validateEncryptionConstraints = async (prisma: PrismaClient): Promise<void> => {
    await prisma.$executeRaw`
        ALTER TABLE claim_notices VALIDATE CONSTRAINT claim_notices_driver_document_number_encrypted_check
    `
    await prisma.$executeRaw`
        ALTER TABLE claim_notices VALIDATE CONSTRAINT claim_notices_driver_phone_encrypted_check
    `
}

const encryptPersonalData = async (): Promise<void> => {
    const prisma = new PrismaClient()
    const cipher = createSeedCipher()
    try {
        let encryptedCount = 0
        for (;;) {
            const rows = await prisma.claimNotice.findMany({
                where: PLAINTEXT_PERSONAL_DATA_FILTER,
                select: { id: true, driverDocumentNumber: true, driverPhone: true },
                take: BATCH_SIZE,
            })
            if (rows.length === 0) {
                break
            }
            await encryptBatch(prisma, cipher, rows)
            encryptedCount += rows.length
        }
        await validateEncryptionConstraints(prisma)
        console.info(`Encrypted personal data of ${encryptedCount} claim notices`)
    } finally {
        await prisma.$disconnect()
    }
}

void encryptPersonalData().catch((error: unknown) => {
    console.error('Personal data encryption failed', error)
    process.exitCode = 1
})
