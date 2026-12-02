import { ApiProperty } from '@nestjs/swagger'
import { EVENT_TYPES, type EventTypeValue } from './claim-notice.patterns'
import { DriverResponseDto } from './driver-response.dto'

export const CLAIM_NOTICE_STATUSES = ['REGISTRADO'] as const

export class ClaimNoticeResponseDto {
    @ApiProperty({ example: 'SIN-2026-0418734', description: 'Radicado del aviso.' })
    readonly radicado!: string

    @ApiProperty({ example: 'JKP482' })
    readonly placa!: string

    @ApiProperty({ example: '2026-11-17T21:30:00-05:00' })
    readonly fechaOcurrencia!: string

    @ApiProperty({ example: '2026-11-18T08:05:00-05:00', description: 'Asignada por el servidor.' })
    readonly fechaAviso!: string

    @ApiProperty({ enum: EVENT_TYPES, example: 'CHOQUE_SIMPLE' })
    readonly tipoEvento!: EventTypeValue

    @ApiProperty({ example: 'Bogotá' })
    readonly ciudad!: string

    @ApiProperty({ type: DriverResponseDto })
    readonly conductor!: DriverResponseDto

    @ApiProperty({
        example: false,
        description:
            'Verdadero si el aviso se dio después de los 3 días siguientes a la ocurrencia.',
    })
    readonly extemporaneo!: boolean

    @ApiProperty({ enum: CLAIM_NOTICE_STATUSES, example: 'REGISTRADO' })
    readonly estado!: (typeof CLAIM_NOTICE_STATUSES)[number]
}
