import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger'

export class ErrorResponseDto {
    @ApiProperty({ example: 'POLIZA_NO_VIGENTE', description: 'Código estable del error.' })
    readonly codigo!: string

    @ApiPropertyOptional({
        example: 'fechaOcurrencia',
        description: 'Campo que causó el error; ausente si el error no es de un campo.',
    })
    readonly campo?: string

    @ApiProperty({
        example: 'La póliza no estaba vigente en la fecha de ocurrencia.',
        description: 'Mensaje seguro para mostrar al asesor.',
    })
    readonly mensaje!: string

    @ApiProperty({
        example: '7f1c2a4e-1b3d-4c8e-9f0a-2d6b5e8c1a97',
        description: 'Identificador de la solicitud para trazabilidad.',
    })
    readonly requestId!: string
}
