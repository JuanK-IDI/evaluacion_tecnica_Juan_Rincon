import { ApiProperty } from '@nestjs/swagger'

export const VEHICLE_CLASSES = ['AUTOMOVIL', 'CAMIONETA', 'MOTO'] as const

export const POLICY_STATUSES = ['ACTIVA', 'VENCIDA'] as const

export class PolicyResponseDto {
    @ApiProperty({ example: 'AUT-0004127' })
    readonly numero!: string

    @ApiProperty({ example: 'JKP482' })
    readonly placa!: string

    @ApiProperty({ enum: VEHICLE_CLASSES, example: 'AUTOMOVIL' })
    readonly clase!: (typeof VEHICLE_CLASSES)[number]

    @ApiProperty({ example: 'Laura Gómez Pardo' })
    readonly tomador!: string

    @ApiProperty({ example: '2026-03-01', description: 'Desde las 00:00, hora de Colombia.' })
    readonly vigenciaDesde!: string

    @ApiProperty({ example: '2027-02-28', description: 'Hasta las 24:00, hora de Colombia.' })
    readonly vigenciaHasta!: string

    @ApiProperty({ enum: POLICY_STATUSES, example: 'ACTIVA' })
    readonly estado!: (typeof POLICY_STATUSES)[number]
}
