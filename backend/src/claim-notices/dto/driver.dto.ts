import { ApiProperty } from '@nestjs/swagger'
import { Transform } from 'class-transformer'
import { IsIn, IsString, Matches, MaxLength, Validate } from 'class-validator'
import {
    DOCUMENT_TYPES,
    type DocumentTypeValue,
    FIELD_MESSAGES,
    PHONE_PATTERN,
} from './claim-notice.patterns'
import { DocumentNumberMatchesTypeConstraint } from './document-number-matches-type.validator'
import { trimAndUppercaseText, trimText } from './normalize-text'

export class DriverDto {
    @ApiProperty({ enum: DOCUMENT_TYPES, example: 'CC', description: 'Tipo de documento.' })
    @IsIn(DOCUMENT_TYPES, { message: FIELD_MESSAGES.tipoDocumento })
    readonly tipoDocumento!: DocumentTypeValue

    @ApiProperty({
        example: '1020304410',
        description: 'Número de documento del conductor. Dato personal (Ley 1581).',
    })
    @Transform(trimAndUppercaseText)
    @IsString({ message: FIELD_MESSAGES.numeroDocumento })
    @MaxLength(15, { message: FIELD_MESSAGES.numeroDocumento })
    @Validate(DocumentNumberMatchesTypeConstraint, { message: FIELD_MESSAGES.numeroDocumento })
    readonly numeroDocumento!: string

    @ApiProperty({
        example: '3104427781',
        description: 'Teléfono del conductor: celular o fijo de 10 dígitos. Dato personal.',
    })
    @Transform(trimText)
    @IsString({ message: FIELD_MESSAGES.telefono })
    @Matches(PHONE_PATTERN, { message: FIELD_MESSAGES.telefono })
    readonly telefono!: string
}
