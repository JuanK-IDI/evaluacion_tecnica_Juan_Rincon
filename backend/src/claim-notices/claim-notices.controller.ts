import { Body, Controller, Get, Headers, HttpStatus, Param, Post, Query, Res } from '@nestjs/common'
import { ApiOperation, ApiParam, ApiResponse, ApiTags } from '@nestjs/swagger'
import type { Response } from 'express'
import { ErrorResponseDto } from '../common/errors/error-response.dto'
import { REQUEST_ID_HEADER } from '../common/middleware/request-id.middleware'
import { ClaimNoticesService } from './claim-notices.service'
import { ClaimNoticeResponseDto } from './dto/claim-notice-response.dto'
import { ClaimNoticesPageResponseDto } from './dto/claim-notices-page-response.dto'
import { ClaimNoticesQueryDto } from './dto/claim-notices-query.dto'
import { CreateClaimNoticeDto } from './dto/create-claim-notice.dto'

const POLICY_NUMBER_PARAM = 'numero'

@ApiTags('Avisos de siniestro')
@ApiParam({ name: POLICY_NUMBER_PARAM, example: 'AUT-0004127', description: 'Número de póliza.' })
@ApiResponse({ status: 404, type: ErrorResponseDto, description: 'POLIZA_NO_EXISTE.' })
@ApiResponse({ status: 429, type: ErrorResponseDto, description: 'DEMASIADAS_SOLICITUDES.' })
@ApiResponse({ status: 503, type: ErrorResponseDto, description: 'SERVICIO_NO_DISPONIBLE.' })
@Controller(`polizas/:${POLICY_NUMBER_PARAM}/avisos`)
export class ClaimNoticesController {
    constructor(private readonly claimNoticesService: ClaimNoticesService) {}

    @Post()
    @ApiOperation({
        summary: 'Radica un aviso de siniestro; el mismo evento devuelve su radicado.',
    })
    @ApiResponse({ status: 201, type: ClaimNoticeResponseDto, description: 'Aviso radicado.' })
    @ApiResponse({
        status: 200,
        type: ClaimNoticeResponseDto,
        description: 'El evento ya estaba radicado; devuelve el aviso existente.',
    })
    @ApiResponse({
        status: 422,
        type: ErrorResponseDto,
        description: 'DATOS_INVALIDOS, FECHA_FUTURA, PLACA_NO_CORRESPONDE o POLIZA_NO_VIGENTE.',
    })
    @ApiResponse({ status: 413, type: ErrorResponseDto, description: 'CUERPO_DEMASIADO_GRANDE.' })
    async registerClaimNotice(
        @Param(POLICY_NUMBER_PARAM) policyNumber: string,
        @Body() input: CreateClaimNoticeDto,
        @Headers(REQUEST_ID_HEADER) requestId: string,
        @Res({ passthrough: true }) response: Response,
    ): Promise<ClaimNoticeResponseDto> {
        const { claimNotice, isReplay } = await this.claimNoticesService.registerClaimNotice(
            policyNumber,
            input,
            { requestId },
        )
        response.status(isReplay ? HttpStatus.OK : HttpStatus.CREATED)
        return claimNotice
    }

    @Get()
    @ApiOperation({
        summary: 'Lista paginada de avisos de la póliza, del más reciente al más antiguo.',
    })
    @ApiResponse({ status: 200, type: ClaimNoticesPageResponseDto })
    @ApiResponse({
        status: 422,
        type: ErrorResponseDto,
        description: 'DATOS_INVALIDOS (limite, cursor).',
    })
    listClaimNotices(
        @Param(POLICY_NUMBER_PARAM) policyNumber: string,
        @Query() query: ClaimNoticesQueryDto,
    ): Promise<ClaimNoticesPageResponseDto> {
        return this.claimNoticesService.listClaimNotices(policyNumber, query)
    }
}
