import { ApiProperty } from '@nestjs/swagger'
import { ClaimNoticeResponseDto } from './claim-notice-response.dto'
import { PolicyResponseDto } from './policy-response.dto'

export class ClaimNoticesPageResponseDto {
    @ApiProperty({ type: PolicyResponseDto, description: 'Datos básicos de la póliza.' })
    readonly poliza!: PolicyResponseDto

    @ApiProperty({
        type: [ClaimNoticeResponseDto],
        description: 'Avisos del más reciente al más antiguo por fecha de ocurrencia.',
    })
    readonly avisos!: ClaimNoticeResponseDto[]

    @ApiProperty({
        type: String,
        nullable: true,
        example: null,
        description: 'Cursor de la página siguiente; null si no hay más avisos.',
    })
    readonly siguienteCursor!: string | null
}
