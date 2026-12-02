import { ApiProperty } from '@nestjs/swagger'
import { DOCUMENT_TYPES, type DocumentTypeValue } from './claim-notice.patterns'

export class DriverResponseDto {
    @ApiProperty({ enum: DOCUMENT_TYPES, example: 'CC' })
    readonly tipoDocumento!: DocumentTypeValue

    @ApiProperty({ example: 'XXXXXX4410', description: 'Enmascarado salvo los últimos 4.' })
    readonly numeroDocumento!: string

    @ApiProperty({ example: 'XXXXXX7781', description: 'Enmascarado salvo los últimos 4.' })
    readonly telefono!: string
}
