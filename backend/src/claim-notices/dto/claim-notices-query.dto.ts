import { ApiPropertyOptional } from '@nestjs/swagger'
import { Type } from 'class-transformer'
import { IsInt, IsOptional, IsString, Matches, Max, Min } from 'class-validator'
import {
    CURSOR_PATTERN,
    DEFAULT_PAGE_SIZE,
    FIELD_MESSAGES,
    MAX_PAGE_SIZE,
} from './claim-notice.patterns'

export class ClaimNoticesQueryDto {
    @ApiPropertyOptional({
        example: DEFAULT_PAGE_SIZE,
        minimum: 1,
        maximum: MAX_PAGE_SIZE,
        description: 'Cantidad de avisos por página.',
    })
    @IsOptional()
    @Type(() => Number)
    @IsInt({ message: FIELD_MESSAGES.limite })
    @Min(1, { message: FIELD_MESSAGES.limite })
    @Max(MAX_PAGE_SIZE, { message: FIELD_MESSAGES.limite })
    readonly limite?: number

    @ApiPropertyOptional({
        example: 'MjAyNi0xMC0wMlQyMzo0MDowMC4wMDBafDNmYjE...',
        description: 'Cursor opaco devuelto en siguienteCursor de la página anterior.',
    })
    @IsOptional()
    @IsString({ message: FIELD_MESSAGES.cursor })
    @Matches(CURSOR_PATTERN, { message: FIELD_MESSAGES.cursor })
    readonly cursor?: string
}
