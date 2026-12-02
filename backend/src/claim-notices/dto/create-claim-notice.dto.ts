import { ApiProperty } from '@nestjs/swagger'
import { Transform, Type } from 'class-transformer'
import {
    IsIn,
    IsISO8601,
    IsObject,
    IsString,
    Matches,
    MaxLength,
    ValidateNested,
} from 'class-validator'
import {
    CITY_PATTERN,
    DESCRIPTION_PATTERN,
    EVENT_TYPES,
    type EventTypeValue,
    FIELD_MESSAGES,
    OCCURRED_AT_PATTERN,
    PLATE_PATTERN,
} from './claim-notice.patterns'
import { DriverDto } from './driver.dto'
import { trimAndUppercaseText, trimText } from './normalize-text'

export class CreateClaimNoticeDto {
    @ApiProperty({ example: 'JKP482', description: 'Placa del vehículo asegurado.' })
    @Transform(trimAndUppercaseText)
    @IsString({ message: FIELD_MESSAGES.placa })
    @Matches(PLATE_PATTERN, { message: FIELD_MESSAGES.placa })
    readonly placa!: string

    @ApiProperty({
        example: '2026-11-17T21:30:00-05:00',
        description: 'Fecha y hora del evento en ISO 8601 con desplazamiento; se trunca al minuto.',
    })
    @Transform(trimText)
    @IsString({ message: FIELD_MESSAGES.fechaOcurrencia })
    @Matches(OCCURRED_AT_PATTERN, { message: FIELD_MESSAGES.fechaOcurrencia })
    @IsISO8601({ strict: true, strictSeparator: true }, { message: FIELD_MESSAGES.fechaOcurrencia })
    readonly fechaOcurrencia!: string

    @ApiProperty({ enum: EVENT_TYPES, example: 'CHOQUE_SIMPLE', description: 'Tipo de evento.' })
    @IsIn(EVENT_TYPES, { message: FIELD_MESSAGES.tipoEvento })
    readonly tipoEvento!: EventTypeValue

    @ApiProperty({ example: 'Bogotá', description: 'Ciudad donde ocurrió el evento.' })
    @Transform(trimText)
    @IsString({ message: FIELD_MESSAGES.ciudad })
    @Matches(CITY_PATTERN, { message: FIELD_MESSAGES.ciudad })
    readonly ciudad!: string

    @ApiProperty({
        example: 'Choque leve por alcance en un semáforo, sin heridos.',
        description: 'Relato del asegurado, de 10 a 500 caracteres.',
    })
    @Transform(trimText)
    @IsString({ message: FIELD_MESSAGES.descripcion })
    @MaxLength(500, { message: FIELD_MESSAGES.descripcion })
    @Matches(DESCRIPTION_PATTERN, { message: FIELD_MESSAGES.descripcion })
    readonly descripcion!: string

    @ApiProperty({ type: DriverDto, description: 'Quien conducía al momento del evento.' })
    @IsObject({ message: FIELD_MESSAGES.conductor })
    @ValidateNested()
    @Type(() => DriverDto)
    readonly conductor!: DriverDto
}
