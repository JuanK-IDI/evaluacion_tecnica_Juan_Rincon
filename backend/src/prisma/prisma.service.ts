import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import { PrismaClient } from '@prisma/client'
import { EnvironmentVariables } from '../config/env.validation'
import { buildDatabaseUrl, DatabasePoolSettings } from './database-url'

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
    private readonly logger = new Logger(PrismaService.name)
    private readonly poolSettings: DatabasePoolSettings

    constructor(configService: ConfigService<EnvironmentVariables, true>) {
        const poolSettings: DatabasePoolSettings = {
            connectionLimit: configService.get('DATABASE_CONNECTION_LIMIT', { infer: true }),
            poolTimeoutSeconds: configService.get('DATABASE_POOL_TIMEOUT_SECONDS', { infer: true }),
            connectTimeoutSeconds: configService.get('DATABASE_CONNECT_TIMEOUT_SECONDS', {
                infer: true,
            }),
        }
        super({
            datasourceUrl: buildDatabaseUrl(
                configService.get('DATABASE_URL', { infer: true }),
                poolSettings,
            ),
        })
        this.poolSettings = poolSettings
    }

    async onModuleInit(): Promise<void> {
        await this.$connect()
        this.logger.log({ message: 'Database pool configured', ...this.poolSettings })
    }

    async onModuleDestroy(): Promise<void> {
        await this.$disconnect()
    }
}
