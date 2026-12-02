import { Module } from '@nestjs/common'
import { ClaimNoticesController } from './claim-notices.controller'
import { ClaimNoticesRepository } from './claim-notices.repository'
import { ClaimNoticesService } from './claim-notices.service'
import { Clock } from './clock'

@Module({
    controllers: [ClaimNoticesController],
    providers: [ClaimNoticesService, ClaimNoticesRepository, Clock],
})
export class ClaimNoticesModule {}
