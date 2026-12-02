import { buildTestDatabaseUrl } from './test-database-url'

process.env.DATABASE_URL = buildTestDatabaseUrl()
process.env.NODE_ENV = 'test'
