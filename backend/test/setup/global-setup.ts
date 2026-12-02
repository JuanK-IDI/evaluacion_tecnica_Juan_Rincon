import { execSync } from 'node:child_process'
import { BACKEND_ROOT, buildTestDatabaseUrl } from './test-database-url'

const applyMigrationsToTestSchema = (): void => {
    execSync('pnpm exec prisma migrate deploy', {
        cwd: BACKEND_ROOT,
        stdio: 'inherit',
        env: { ...process.env, DATABASE_URL: buildTestDatabaseUrl() },
    })
}

export default applyMigrationsToTestSchema
