import { Module } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import { EnvironmentVariables } from '../config/env.validation'
import { ClaimNoticesController } from './claim-notices.controller'
import { ClaimNoticesRepository } from './claim-notices.repository'
import { ClaimNoticesService } from './claim-notices.service'
import { Clock } from './clock'
import { PersonalDataCipher } from './personal-data-cipher'

@Module({
    controllers: [ClaimNoticesController],
    providers: [
        ClaimNoticesService,
        ClaimNoticesRepository,
        Clock,
        {
            provide: PersonalDataCipher,
            inject: [ConfigService],
            useFactory: (configService: ConfigService<EnvironmentVariables, true>) =>
                PersonalDataCipher.fromBase64Key(
                    configService.get('PERSONAL_DATA_ENCRYPTION_KEY', { infer: true }),
                ),
        },
    ],
})
export class ClaimNoticesModule {}
