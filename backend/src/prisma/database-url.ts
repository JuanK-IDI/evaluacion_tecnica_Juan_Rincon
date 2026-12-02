export type DatabasePoolSettings = {
    readonly connectionLimit: number
    readonly poolTimeoutSeconds: number
    readonly connectTimeoutSeconds: number
}

export const buildDatabaseUrl = (databaseUrl: string, pool: DatabasePoolSettings): string => {
    const url = new URL(databaseUrl)
    url.searchParams.set('connection_limit', String(pool.connectionLimit))
    url.searchParams.set('pool_timeout', String(pool.poolTimeoutSeconds))
    url.searchParams.set('connect_timeout', String(pool.connectTimeoutSeconds))
    return url.toString()
}
