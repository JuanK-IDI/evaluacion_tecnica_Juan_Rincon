import { PrismaClient } from '@prisma/client'
import { CLAIM_NOTICES, POLICIES, seedReferenceData } from './seed-data'

const seed = async (): Promise<void> => {
    const prisma = new PrismaClient()
    try {
        await seedReferenceData(prisma)
        console.info(`Seeded ${POLICIES.length} policies and ${CLAIM_NOTICES.length} claim notices`)
    } finally {
        await prisma.$disconnect()
    }
}

void seed().catch((error: unknown) => {
    console.error('Seed failed', error)
    process.exitCode = 1
})
