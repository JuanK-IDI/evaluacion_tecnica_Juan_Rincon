# Guía: consultar un aviso por radicado

**Objetivo:** `GET /api/v1/avisos/{radicado}` → `200 { poliza, aviso }`, con documento y teléfono
enmascarados. Un radicado que no existe o con formato inválido → `404 AVISO_NO_EXISTE`.

El código de esta guía compila y pasa el lint del proyecto.

## Antes de empezar
- Levanta el proyecto con el [README](README.md) y usa Node 22 con pnpm.
- Reglas del proyecto:
  - el código va en inglés y sin comentarios;
  - los errores de negocio se lanzan con `DomainError`, nunca con `HttpException`;
  - las respuestas siempre pasan por el mapper, que es el que enmascara los datos;
  - el documento y el teléfono del conductor están **cifrados en la base**: el repositorio los
    cifra al guardar y los descifra al leer con `decryptPersonalData`. Nunca devuelvas esas
    columnas sin pasar por él.

## Decisiones ya tomadas
| Tema | Decisión | Por qué |
|---|---|---|
| Ruta | `/avisos/{radicado}` | El asegurado llama solo con el radicado, sin el número de póliza. |
| Ubicación | Un controlador nuevo dentro del módulo `claim-notices` | Reutiliza el repositorio y el mapper sin tocar código que ya funciona. |
| Respuesta | `{ poliza, aviso }`, sin `descripcion` | Reutiliza los DTO existentes; la descripción puede contener datos personales. |
| Formato inválido | `404`, sin consultar la base | Mismo criterio que con el número de póliza. |

## Backend (`backend/src/`)

**1. Patrón del radicado**, en `claim-notices/dto/claim-notice.patterns.ts`:
```ts
export const CLAIM_NUMBER_PATTERN = /^SIN-[0-9]{4}-[0-9]{7}$/
```

**2. Código de error**, en `common/errors/error-codes.ts`. El filtro de errores ya lo convierte en
`404` sin más cambios:
```ts
    AVISO_NO_EXISTE: { status: HttpStatus.NOT_FOUND, message: 'El aviso no existe.' },
```

**3. Repositorio**, en `claim-notices/claim-notices.repository.ts`. Una sola consulta trae el
aviso y su póliza, sin N+1, y `decryptPersonalData` descifra el documento y el teléfono para que el
mapper los enmascare:
```ts
const CLAIM_NOTICE_WITH_POLICY_SELECT = {
    ...CLAIM_NOTICE_SELECT,
    policy: { select: POLICY_SELECT },
} satisfies Prisma.ClaimNoticeSelect

export type ClaimNoticeWithPolicyRecord = Prisma.ClaimNoticeGetPayload<{
    select: typeof CLAIM_NOTICE_WITH_POLICY_SELECT
}>
```
Y dentro de la clase:
```ts
    async findByClaimNumber(claimNumber: string): Promise<ClaimNoticeWithPolicyRecord | null> {
        const record = await this.prisma.claimNotice.findUnique({
            where: { claimNumber },
            select: CLAIM_NOTICE_WITH_POLICY_SELECT,
        })
        return record ? this.decryptPersonalData(record) : null
    }
```

**4. DTO de respuesta**: crea `claim-notices/dto/claim-notice-detail-response.dto.ts`:
```ts
import { ApiProperty } from '@nestjs/swagger'
import { ClaimNoticeResponseDto } from './claim-notice-response.dto'
import { PolicyResponseDto } from './policy-response.dto'

export class ClaimNoticeDetailResponseDto {
    @ApiProperty({ type: PolicyResponseDto, description: 'Datos básicos de la póliza del aviso.' })
    readonly poliza!: PolicyResponseDto

    @ApiProperty({
        type: ClaimNoticeResponseDto,
        description: 'Aviso con documento y teléfono del conductor enmascarados.',
    })
    readonly aviso!: ClaimNoticeResponseDto
}
```

**5. Mapper**, en `claim-notices/claim-notices.mapper.ts`. Importa
`ClaimNoticeWithPolicyRecord` y el DTO nuevo, y agrega:
```ts
export const toClaimNoticeDetailResponse = (
    record: ClaimNoticeWithPolicyRecord,
): ClaimNoticeDetailResponseDto => ({
    poliza: toPolicyResponse(record.policy),
    aviso: toClaimNoticeResponse(record, record.policy.plate),
})
```

**6. Servicio**, en `claim-notices/claim-notices.service.ts`. Importa
`toClaimNoticeDetailResponse`, `CLAIM_NUMBER_PATTERN` y el DTO, y agrega:
```ts
    async findClaimNotice(claimNumber: string): Promise<ClaimNoticeDetailResponseDto> {
        if (!CLAIM_NUMBER_PATTERN.test(claimNumber)) {
            throw new DomainError('AVISO_NO_EXISTE')
        }
        const record = await this.claimNoticesRepository.findByClaimNumber(claimNumber)
        if (!record) {
            throw new DomainError('AVISO_NO_EXISTE')
        }
        return toClaimNoticeDetailResponse(record)
    }
```

**7. Controlador**: crea `claim-notices/claim-notice-lookup.controller.ts`. El prefijo `/api/v1`
ya lo pone `app.setup.ts`; no lo repitas:
```ts
import { Controller, Get, Param } from '@nestjs/common'
import { ApiOperation, ApiParam, ApiResponse, ApiTags } from '@nestjs/swagger'
import { ErrorResponseDto } from '../common/errors/error-response.dto'
import { ClaimNoticesService } from './claim-notices.service'
import { ClaimNoticeDetailResponseDto } from './dto/claim-notice-detail-response.dto'

const CLAIM_NUMBER_PARAM = 'radicado'

@ApiTags('Avisos de siniestro')
@Controller('avisos')
export class ClaimNoticeLookupController {
    constructor(private readonly claimNoticesService: ClaimNoticesService) {}

    @Get(`:${CLAIM_NUMBER_PARAM}`)
    @ApiOperation({ summary: 'Consulta un aviso por su radicado.' })
    @ApiParam({ name: CLAIM_NUMBER_PARAM, example: 'SIN-2026-0418733' })
    @ApiResponse({ status: 200, type: ClaimNoticeDetailResponseDto })
    @ApiResponse({ status: 404, type: ErrorResponseDto, description: 'AVISO_NO_EXISTE.' })
    findClaimNotice(
        @Param(CLAIM_NUMBER_PARAM) claimNumber: string,
    ): Promise<ClaimNoticeDetailResponseDto> {
        return this.claimNoticesService.findClaimNotice(claimNumber)
    }
}
```

**8. Módulo**, en `claim-notices/claim-notices.module.ts`. Si lo olvidas, la ruta responde
`404 RUTA_NO_EXISTE`:
```ts
    controllers: [ClaimNoticesController, ClaimNoticeLookupController],
```

**9. Prueba a mano**:
- `GET http://localhost:3000/api/v1/avisos/SIN-2026-0418733` → `200`, con `XXXXXX4410` en el documento.
- `GET http://localhost:3000/api/v1/avisos/abc` → `404 AVISO_NO_EXISTE`.

## Prueba e2e (`backend/test/claim-notice-lookup.e2e-spec.ts`)
No hace falta una prueba unitaria porque no hay una regla de negocio nueva.
```ts
import { NestExpressApplication } from '@nestjs/platform-express'
import request from 'supertest'
import { ClaimNoticeDetailResponseDto } from '../src/claim-notices/dto/claim-notice-detail-response.dto'
import { PersonalDataCipher } from '../src/claim-notices/personal-data-cipher'
import { PrismaService } from '../src/prisma/prisma.service'
import { createTestApp } from './setup/create-test-app'
import { resetDatabase, seedBaseData } from './setup/test-database'

describe('Claim notice lookup (e2e)', () => {
    let app: NestExpressApplication
    let prisma: PrismaService

    beforeAll(async () => {
        ;({ app } = await createTestApp())
        prisma = app.get(PrismaService)
    })

    beforeEach(async () => {
        await resetDatabase(prisma)
        await seedBaseData(prisma, app.get(PersonalDataCipher))
    })

    afterAll(async () => {
        await app.close()
    })

    it('findClaimNotice_withExistingClaimNumber_returns200WithMaskedDriver', async () => {
        const response = await request(app.getHttpServer()).get('/api/v1/avisos/SIN-2026-0418733')

        const body = response.body as ClaimNoticeDetailResponseDto
        expect(response.status).toBe(200)
        expect(body.poliza.numero).toBe('AUT-0004127')
        expect(body.aviso.conductor.numeroDocumento).toBe('XXXXXX4410')
    })

    it('findClaimNotice_whenClaimNumberDoesNotExist_returns404', async () => {
        const response = await request(app.getHttpServer()).get('/api/v1/avisos/SIN-2026-9999999')

        expect(response.status).toBe(404)
        expect(response.body).toMatchObject({ codigo: 'AVISO_NO_EXISTE' })
    })
})
```

## Frontend (`frontend/src/app/`)

**10. Modelo**, en `features/claim-notices/claim-notices.models.ts`:
```ts
export type ClaimNoticeDetail = { readonly poliza: Policy; readonly aviso: ClaimNotice }
```

**11. Servicio**, en `claim-notices.service.ts`. Puede usar `retryTransientErrors()` porque es un
`GET`; nunca lo uses en un `POST`:
```ts
    findClaimNotice(claimNumber: string): Observable<ClaimNoticeDetail> {
        return this.http
            .get<ClaimNoticeDetail>(
                `${environment.apiBaseUrl}/avisos/${encodeURIComponent(claimNumber)}`,
            )
            .pipe(retryTransientErrors())
    }
```

**12. Página**: crea `features/claim-notices/claim-notice-detail.page.ts` y su `.html`.
- Recibe `radicado = input.required<string>()` desde la URL.
- Carga los datos con `toObservable(radicado)` + `switchMap`, con `catchError` dentro del
  `switchMap`, igual que `initialLoads()` en `claim-notices.store.ts`.
- Muestra tres estados:
  - cargando, con `role="status"`;
  - error, con `<app-alert role="alert">`, que distingue el código `AVISO_NO_EXISTE`;
  - resultado, reutilizando `<app-policy-summary [policy]="detail.poliza" />` y
    `<app-claim-notices-table [claimNotices]="[detail.aviso]" />`.

**13. Ruta**, en `app.routes.ts`, **antes** de `'**'`:
```ts
    { path: 'avisos/:radicado', loadComponent: loadClaimNoticeDetailPage },
```

## Antes de pedir revisión
- [ ] Pasan `pnpm backend:lint`, `pnpm backend:build`, `pnpm test` y `pnpm frontend:build`.
- [ ] El `200` no trae `1020304410` ni `descripcion`.
- [ ] La ruta aparece en Swagger (`/api/docs`).
- [ ] Hay una entrada nueva en `DECISIONES.md`.

## Errores comunes
| Síntoma | Solución |
|---|---|
| `404 RUTA_NO_EXISTE` | Registra el controlador en el módulo (paso 8). |
| `500` en lugar de `404` | Usa `DomainError('AVISO_NO_EXISTE')`, no `new Error`. |
| La respuesta trae el documento completo | Devuelve el resultado del mapper, no el registro de Prisma. |
| El documento sale como `XXXX…` de unos 60 caracteres | Se enmascaró el texto cifrado: falta `decryptPersonalData` en el repositorio (paso 3). |
| `500` con `Unsupported personal data format` en el log | Hay filas guardadas antes del cifrado: corre `pnpm db:encrypt-personal-data`. |
| El backend no arranca: `PERSONAL_DATA_ENCRYPTION_KEY must be 32 random bytes` | Falta la llave en `backend/.env`; genérala como indica el README. |
| La página redirige a `/polizas` | La ruta quedó después de `'**'`. |
