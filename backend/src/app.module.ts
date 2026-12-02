import { Module } from '@nestjs/common'
import { ConfigModule, ConfigService } from '@nestjs/config'
import { APP_GUARD } from '@nestjs/core'
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler'
import { ClaimNoticesModule } from './claim-notices/claim-notices.module'
import { buildRateLimitOptions } from './common/rate-limit/rate-limit.options'
import { EnvironmentVariables, validateEnvironment } from './config/env.validation'
import { PrismaModule } from './prisma/prisma.module'

@Module({
    imports: [
        ConfigModule.forRoot({ isGlobal: true, validate: validateEnvironment }),
        ThrottlerModule.forRootAsync({
            inject: [ConfigService],
            useFactory: (configService: ConfigService<EnvironmentVariables, true>) =>
                buildRateLimitOptions({
                    readsPerMinute: configService.get('RATE_LIMIT_READS_PER_MINUTE', {
                        infer: true,
                    }),
                    writesPerMinute: configService.get('RATE_LIMIT_WRITES_PER_MINUTE', {
                        infer: true,
                    }),
                }),
        }),
        PrismaModule,
        ClaimNoticesModule,
    ],
    providers: [{ provide: APP_GUARD, useClass: ThrottlerGuard }],
})
export class AppModule {}
