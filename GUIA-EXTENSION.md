# Guía de extensión: consultar un aviso por su radicado

Esta guía lleva paso a paso, sin ayuda de otra persona, a agregar al corte la consulta de un aviso
por radicado: el endpoint en el API, la pantalla y las pruebas. El código de cada paso está
copiado de una implementación que compila y pasa el lint con las reglas del proyecto; si lo
copias tal cual, funciona.

**Resultado esperado**

```http
GET /api/v1/avisos/SIN-2026-0418733
```

```json
{
    "poliza": {
        "numero": "AUT-0004127",
        "placa": "JKP482",
        "clase": "AUTOMOVIL",
        "tomador": "Laura Gómez Pardo",
        "vigenciaDesde": "2026-03-01",
        "vigenciaHasta": "2027-02-28",
        "estado": "ACTIVA"
    },
    "aviso": {
        "radicado": "SIN-2026-0418733",
        "placa": "JKP482",
        "fechaOcurrencia": "2026-10-02T18:40:00-05:00",
        "fechaAviso": "2026-10-03T09:12:00-05:00",
        "tipoEvento": "CHOQUE_SIMPLE",
        "ciudad": "Medellín",
        "conductor": { "tipoDocumento": "CC", "numeroDocumento": "XXXXXX4410", "telefono": "XXXXXX7781" },
        "extemporaneo": false,
        "estado": "REGISTRADO"
    }
}
```

Un radicado que no existe, o con formato inválido (`abc`), responde
`404 {"codigo": "AVISO_NO_EXISTE", "mensaje": "El aviso no existe.", "requestId": "..."}`.

---

## 0. Antes de empezar

1. Deja el proyecto corriendo con los pasos del [README](README.md): `pnpm install`,
   `pnpm db:migrate`, `pnpm db:seed`, `pnpm backend:dev` y `pnpm frontend:dev`. Comprueba que
   `GET http://localhost:3000/api/v1/polizas/AUT-0004127/avisos` responde `200`.
2. Usa Node 22 (`.nvmrc`) y pnpm. No mezcles npm ni yarn.
3. Lee estas reglas del proyecto. Una revisión rechaza el cambio si no se cumplen:
   - El código va **en inglés** (clases, métodos, variables, archivos). Solo van en español las
     claves JSON del contrato (`radicado`, `poliza`, `aviso`), los códigos de error y los textos
     que ve el asesor.
   - **Sin comentarios** en el código: los nombres deben explicarlo.
   - Los errores de negocio se lanzan con `DomainError` y un código del catálogo. Nunca uses
     `NotFoundException` ni otras `HttpException`, y nunca pongas `try/catch` en el controlador.
   - Las respuestas **nunca** devuelven el modelo de Prisma: pasan por el mapper, que enmascara el
     documento y el teléfono del conductor (Ley 1581).
   - Nada de datos personales en logs, en la URL ni en el almacenamiento del navegador.

### Cómo está organizado el backend

Una petición recorre estas capas, cada una en su archivo dentro de
`backend/src/claim-notices/`:

```
HTTP ─▶ Controller ─▶ Service ─▶ Repository ─▶ PrismaService ─▶ PostgreSQL
                         │
                         └─▶ Mapper (fila de la base → JSON del contrato)
```

| Archivo | Qué hace | Qué vas a cambiar |
|---|---|---|
| `dto/claim-notice.patterns.ts` | Expresiones regulares y constantes de validación | Agregar el patrón del radicado |
| `../common/errors/error-codes.ts` | Catálogo de códigos de error y su estado HTTP | Agregar `AVISO_NO_EXISTE` |
| `claim-notices.repository.ts` | Consultas con Prisma | Agregar `findByClaimNumber` |
| `dto/claim-notice-detail-response.dto.ts` | Forma de la respuesta (y documentación Swagger) | Archivo nuevo |
| `claim-notices.mapper.ts` | Convierte filas en respuestas y enmascara datos | Agregar `toClaimNoticeDetailResponse` |
| `claim-notices.service.ts` | Reglas de negocio | Agregar `findClaimNotice` |
| `claim-notice-lookup.controller.ts` | Ruta HTTP | Archivo nuevo |
| `claim-notices.module.ts` | Registra controladores y proveedores | Registrar el controlador nuevo |

## 1. Decisiones ya tomadas (no tienes que decidirlas)

| Tema | Decisión | Por qué | Alternativa descartada |
|---|---|---|---|
| Ruta | `GET /api/v1/avisos/{radicado}` | El radicado es único en todo el sistema y es lo único que el asegurado tiene cuando llama a preguntar. | `GET /polizas/{numero}/avisos/{radicado}`: obliga a conocer la póliza. |
| Dónde vive | En el módulo `claim-notices`, con un controlador nuevo | El dominio es el mismo, y el controlador existente tiene el prefijo `polizas/:numero/avisos`. Un archivo nuevo no toca código que ya funciona. | Un módulo nuevo: duplicaría repositorio y mapper. |
| Respuesta | `{ poliza, aviso }` | Reutiliza los dos DTO y mappers existentes y sigue la forma de la lista, que también trae `poliza`. El asesor necesita saber de qué póliza es el aviso. | Solo el aviso: no dice a qué póliza pertenece. |
| Formato inválido | `404 AVISO_NO_EXISTE`, sin consultar la base | Mismo criterio que el número de póliza (`POLIZA_NO_EXISTE`). Una ruta inválida no puede existir. | `422 DATOS_INVALIDOS`: abre un segundo comportamiento para la misma pregunta ("¿existe?"). |
| Descripción | No se devuelve | Es texto libre y puede contener datos personales (ver `RIESGOS.md`, R-10). | Devolverla: requeriría filtrar o enmascarar texto libre. |
| Índice | Ninguno nuevo | `claim_number` ya es `UNIQUE`, y eso crea su índice. | — |
| Logs | Ninguno de negocio | Las lecturas no se registran en este corte; el filtro de errores ya registra los `404` con `requestId`. | — |
| Límite de peticiones | Nada que hacer | Todo `GET` entra solo en el cupo de lecturas (`rate-limit.options.ts`). | — |

## 2. Backend paso a paso

### Paso 1. Patrón del radicado

En `backend/src/claim-notices/dto/claim-notice.patterns.ts`, debajo de `POLICY_NUMBER_PATTERN`:

```ts
export const CLAIM_NUMBER_PATTERN = /^SIN-[0-9]{4}-[0-9]{7}$/
```

Es el mismo formato que exige el `CHECK` de la base sobre `claim_number`.

### Paso 2. Código de error

En `backend/src/common/errors/error-codes.ts`, debajo de `POLIZA_NO_EXISTE`:

```ts
    AVISO_NO_EXISTE: { status: HttpStatus.NOT_FOUND, message: 'El aviso no existe.' },
```

Con esto no necesitas tocar `AllExceptionsFilter`: convierte cualquier `DomainError` en la
respuesta `{codigo, mensaje, requestId}` con el estado del catálogo.

### Paso 3. Consulta en el repositorio

En `backend/src/claim-notices/claim-notices.repository.ts`:

1. Debajo de `CLAIM_NOTICE_SELECT`, agrega la selección con la póliza. Solo trae las columnas que
   se devuelven:

   ```ts
   const CLAIM_NOTICE_WITH_POLICY_SELECT = {
       ...CLAIM_NOTICE_SELECT,
       policy: { select: POLICY_SELECT },
   } satisfies Prisma.ClaimNoticeSelect
   ```

2. Debajo de `export type ClaimNoticeRecord ...`, agrega su tipo:

   ```ts
   export type ClaimNoticeWithPolicyRecord = Prisma.ClaimNoticeGetPayload<{
       select: typeof CLAIM_NOTICE_WITH_POLICY_SELECT
   }>
   ```

3. Dentro de la clase `ClaimNoticesRepository`, agrega el método:

   ```ts
       findByClaimNumber(claimNumber: string): Promise<ClaimNoticeWithPolicyRecord | null> {
           return this.prisma.claimNotice.findUnique({
               where: { claimNumber },
               select: CLAIM_NOTICE_WITH_POLICY_SELECT,
           })
       }
   ```

Una sola consulta trae el aviso y su póliza, así que no hay N+1.

### Paso 4. DTO de respuesta

Crea `backend/src/claim-notices/dto/claim-notice-detail-response.dto.ts`:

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

### Paso 5. Mapper

En `backend/src/claim-notices/claim-notices.mapper.ts`:

1. Amplía las importaciones:

   ```ts
   import {
       ClaimNoticeRecord,
       ClaimNoticeWithPolicyRecord,
       PolicyRecord,
   } from './claim-notices.repository'
   import { ClaimNoticeDetailResponseDto } from './dto/claim-notice-detail-response.dto'
   ```

2. Al final del archivo, agrega la función. Reutiliza los mappers existentes, que son los que
   enmascaran:

   ```ts
   export const toClaimNoticeDetailResponse = (
       record: ClaimNoticeWithPolicyRecord,
   ): ClaimNoticeDetailResponseDto => ({
       poliza: toPolicyResponse(record.policy),
       aviso: toClaimNoticeResponse(record, record.policy.plate),
   })
   ```

La placa sale de la póliza porque el aviso no la guarda: en este corte cada póliza ampara un solo
vehículo.

### Paso 6. Servicio

En `backend/src/claim-notices/claim-notices.service.ts`:

1. Agrega `toClaimNoticeDetailResponse` a la importación del mapper, `CLAIM_NUMBER_PATTERN` a la
   de `./dto/claim-notice.patterns` y la importación del DTO:

   ```ts
   import { ClaimNoticeDetailResponseDto } from './dto/claim-notice-detail-response.dto'
   ```

2. Agrega el método público, junto a `listClaimNotices`:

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

La primera guarda evita consultar la base con valores que no pueden existir.

### Paso 7. Controlador

Crea `backend/src/claim-notices/claim-notice-lookup.controller.ts`:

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
    @ApiParam({
        name: CLAIM_NUMBER_PARAM,
        example: 'SIN-2026-0418733',
        description: 'Radicado del aviso.',
    })
    @ApiResponse({ status: 200, type: ClaimNoticeDetailResponseDto })
    @ApiResponse({ status: 404, type: ErrorResponseDto, description: 'AVISO_NO_EXISTE.' })
    @ApiResponse({ status: 429, type: ErrorResponseDto, description: 'DEMASIADAS_SOLICITUDES.' })
    @ApiResponse({ status: 503, type: ErrorResponseDto, description: 'SERVICIO_NO_DISPONIBLE.' })
    findClaimNotice(
        @Param(CLAIM_NUMBER_PARAM) claimNumber: string,
    ): Promise<ClaimNoticeDetailResponseDto> {
        return this.claimNoticesService.findClaimNotice(claimNumber)
    }
}
```

El prefijo `/api/v1` lo pone `configureApp` (`backend/src/app.setup.ts`); no lo repitas en
`@Controller`.

### Paso 8. Registrar el controlador

En `backend/src/claim-notices/claim-notices.module.ts`:

```ts
import { ClaimNoticeLookupController } from './claim-notice-lookup.controller'
```

```ts
    controllers: [ClaimNoticesController, ClaimNoticeLookupController],
```

Si olvidas este paso, la ruta responde `404 RUTA_NO_EXISTE`.

### Paso 9. Probar a mano

Con `pnpm backend:dev` corriendo:

| Petición | Esperado |
|---|---|
| `GET http://localhost:3000/api/v1/avisos/SIN-2026-0418733` | `200` con el JSON del inicio de esta guía |
| `GET http://localhost:3000/api/v1/avisos/SIN-2026-9999999` | `404`, `"codigo": "AVISO_NO_EXISTE"` |
| `GET http://localhost:3000/api/v1/avisos/abc` | `404`, `"codigo": "AVISO_NO_EXISTE"` |
| http://localhost:3000/api/docs | La ruta aparece en Swagger con sus respuestas |

Revisa que el `200` muestre `XXXXXX4410` y no `1020304410`.

Agrega estas tres peticiones a la colección `docs/postman/claim-notices.postman_collection.json`,
en la carpeta "Consulta", con una aserción de estado en cada una, y córrela:
`pnpm dlx newman@6 run docs/postman/claim-notices.postman_collection.json`.

## 3. Pruebas del backend

No hay una regla de negocio nueva (la búsqueda es por clave única), así que **no hace falta una
prueba unitaria**: el contrato se prueba con e2e contra PostgreSQL real, igual que el resto de la
suite (`.claude/rules/testing-nestjs.md`).

Crea `backend/test/claim-notice-lookup.e2e-spec.ts`. Usa los mismos ayudantes de
`backend/test/setup/` que las demás suites. La base semilla incluye la póliza AUT-0004127 y sus
dos avisos.

```ts
import { NestExpressApplication } from '@nestjs/platform-express'
import request from 'supertest'
import { ClaimNoticeDetailResponseDto } from '../src/claim-notices/dto/claim-notice-detail-response.dto'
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
        await seedBaseData(prisma)
    })

    afterAll(async () => {
        await app.close()
    })

    it('findClaimNotice_withExistingClaimNumber_returns200WithPolicyAndMaskedDriver', async () => {
        const response = await request(app.getHttpServer()).get('/api/v1/avisos/SIN-2026-0418733')

        const body = response.body as ClaimNoticeDetailResponseDto
        expect(response.status).toBe(200)
        expect(body.poliza.numero).toBe('AUT-0004127')
        expect(body.aviso).toMatchObject({
            radicado: 'SIN-2026-0418733',
            conductor: { numeroDocumento: 'XXXXXX4410', telefono: 'XXXXXX7781' },
        })
        expect(JSON.stringify(body)).not.toContain('1020304410')
    })

    it('findClaimNotice_whenClaimNumberDoesNotExist_returns404', async () => {
        const response = await request(app.getHttpServer()).get('/api/v1/avisos/SIN-2026-9999999')

        expect(response.status).toBe(404)
        expect(response.body).toMatchObject({ codigo: 'AVISO_NO_EXISTE' })
    })

    it('findClaimNotice_withMalformedClaimNumber_returns404', async () => {
        const response = await request(app.getHttpServer()).get('/api/v1/avisos/abc')

        expect(response.status).toBe(404)
        expect(response.body).toMatchObject({ codigo: 'AVISO_NO_EXISTE' })
    })
})
```

Para correr solo esta suite:

```bash
cd backend
pnpm exec jest --config ./test/jest-e2e.json --runInBand claim-notice-lookup --verbose
```

Las líneas `WARN [AllExceptionsFilter] Request rejected` en los casos de `404` son esperadas.

## 4. Frontend paso a paso

La pantalla nueva vive en la misma feature (`frontend/src/app/features/claim-notices/`) porque
reutiliza sus componentes de resumen de póliza y de tabla.

### Paso 10. Modelo y patrón

En `claim-notices.models.ts`, encima de `PAGE_SIZE`:

```ts
export type ClaimNoticeDetail = {
    readonly poliza: Policy
    readonly aviso: ClaimNotice
}

export const CLAIM_NUMBER_PATTERN = /^SIN-[0-9]{4}-[0-9]{7}$/
```

El patrón es el mismo del backend. Úsalo si agregas un campo para digitar el radicado, con
`trimmedPatternValidator(CLAIM_NUMBER_PATTERN, normalizeUppercaseText)` de
`claim-notice.validators.ts`, como el campo de número de póliza.

### Paso 11. Servicio

En `claim-notices.service.ts`, agrega `ClaimNoticeDetail` a la importación de los modelos y este
método:

```ts
    findClaimNotice(claimNumber: string): Observable<ClaimNoticeDetail> {
        return this.http
            .get<ClaimNoticeDetail>(
                `${environment.apiBaseUrl}/avisos/${encodeURIComponent(claimNumber)}`,
            )
            .pipe(retryTransientErrors())
    }
```

`retryTransientErrors()` es seguro aquí porque es un `GET`. Nunca lo agregues a un `POST`.

### Paso 12. Página

Crea `claim-notice-detail.page.ts`:

```ts
import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core'
import { toObservable, toSignal } from '@angular/core/rxjs-interop'
import { catchError, map, of, startWith, switchMap } from 'rxjs'
import { ApiError, isApiError, UNEXPECTED_ERROR_CODE } from '../../core/api-error.model'
import { AlertComponent } from '../../shared/ui/alert.component'
import { ClaimNoticeDetail } from './claim-notices.models'
import { ClaimNoticesService } from './claim-notices.service'
import { AsyncState } from './claim-notices.store'
import { ClaimNoticesTableComponent } from './components/claim-notices-table.component'
import { PolicySummaryComponent } from './components/policy-summary.component'

const CLAIM_NOTICE_NOT_FOUND_CODE = 'AVISO_NO_EXISTE'

const UNEXPECTED_ERROR: ApiError = {
    statusCode: 0,
    code: UNEXPECTED_ERROR_CODE,
    message: 'Ocurrió un error inesperado.',
}

@Component({
    selector: 'app-claim-notice-detail-page',
    imports: [AlertComponent, ClaimNoticesTableComponent, PolicySummaryComponent],
    changeDetection: ChangeDetectionStrategy.OnPush,
    templateUrl: './claim-notice-detail.page.html',
})
export class ClaimNoticeDetailPage {
    readonly radicado = input.required<string>()

    private readonly claimNoticesService = inject(ClaimNoticesService)

    private readonly detailState = toSignal(
        toObservable(this.radicado).pipe(
            switchMap(claimNumber =>
                this.claimNoticesService.findClaimNotice(claimNumber).pipe(
                    map((detail): AsyncState<ClaimNoticeDetail> => ({
                        status: 'success',
                        value: detail,
                    })),
                    catchError((error: unknown) =>
                        of<AsyncState<ClaimNoticeDetail>>({
                            status: 'error',
                            error: isApiError(error) ? error : UNEXPECTED_ERROR,
                        }),
                    ),
                    startWith<AsyncState<ClaimNoticeDetail>>({ status: 'loading' }),
                ),
            ),
        ),
        { initialValue: { status: 'loading' } satisfies AsyncState<ClaimNoticeDetail> },
    )

    protected readonly isLoading = computed(() => this.detailState().status === 'loading')
    protected readonly detail = computed(() => {
        const state = this.detailState()
        return state.status === 'success' ? state.value : undefined
    })
    protected readonly loadError = computed(() => {
        const state = this.detailState()
        return state.status === 'error' ? state.error : undefined
    })
    protected readonly isNotFound = computed(
        () => this.loadError()?.code === CLAIM_NOTICE_NOT_FOUND_CODE,
    )
}
```

- `input.required` recibe `:radicado` de la URL porque el router usa
  `withComponentInputBinding()` (`app.config.ts`).
- `switchMap` cancela la consulta anterior si el radicado cambia.
- `catchError` va **dentro** del `switchMap`; si va afuera, un error mata el flujo.

Crea `claim-notice-detail.page.html`:

```html
<main id="contenido" class="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-6">
    <h1 class="text-2xl font-bold">Aviso {{ radicado() }}</h1>

    @if (isLoading()) {
        <p role="status">Cargando el aviso…</p>
    }

    @if (loadError(); as error) {
        <app-alert
            variant="danger"
            [heading]="isNotFound() ? 'El aviso no existe' : 'No se pudo cargar el aviso'"
            role="alert"
        >
            <p>{{ error.message }}</p>
        </app-alert>
    }

    @if (detail(); as detail) {
        <section
            aria-labelledby="policy-title"
            class="rounded-lg border border-border bg-surface p-4"
        >
            <h2 id="policy-title" class="mb-3 text-xl font-bold">Datos de la póliza</h2>
            <app-policy-summary [policy]="detail.poliza" />
        </section>
        <section
            aria-labelledby="claim-notice-title"
            class="rounded-lg border border-border bg-surface p-4"
        >
            <h2 id="claim-notice-title" class="mb-3 text-xl font-bold">Datos del aviso</h2>
            <app-claim-notices-table [claimNotices]="[detail.aviso]" />
        </section>
    }
</main>
```

Accesibilidad que ya trae este marcado: el `id="contenido"` es el destino del enlace "Saltar al
contenido", los encabezados van en orden (h1, h2), cada región tiene nombre, la carga se anuncia
con `role="status"` y el error con `role="alert"`, y la tabla reutilizada ya tiene `caption`,
`th scope` y desplazamiento accesible por teclado. Usa solo clases con los tokens de
`styles.css`; nada de colores en hexadecimal.

### Paso 13. Ruta

En `frontend/src/app/app.routes.ts`:

```ts
const loadClaimNoticeDetailPage = () =>
    import('./features/claim-notices/claim-notice-detail.page').then(
        module => module.ClaimNoticeDetailPage,
    )
```

y en `routes`, **antes** de `'**'`:

```ts
    { path: 'avisos/:radicado', loadComponent: loadClaimNoticeDetailPage },
```

Abre http://localhost:4200/avisos/SIN-2026-0418733. El radicado puede ir en la URL porque es un
identificador del trámite, no un dato personal.

### Paso 14. Pruebas del frontend

- **Unitarias:** solo si agregas lógica propia, por ejemplo un validador nuevo. Ponlas en
  `<archivo>.spec.ts` junto al archivo y córrelas con `pnpm --filter frontend test`.
- **Navegador (Playwright):** agrega a la suite de accesibilidad los estados *cargado* y *aviso
  no existe* de `/avisos/:radicado`, con la API simulada por `page.route`. El resultado esperado
  de axe-core es una lista de violaciones vacía.

## 5. Antes de pedir revisión

```bash
pnpm backend:lint && pnpm backend:build && pnpm backend:test && pnpm backend:test:e2e
pnpm frontend:lint && pnpm frontend:build
```

- [ ] Todo lo anterior pasa sin errores.
- [ ] Identificadores en inglés, sin comentarios, sin expresiones regulares en línea (todas son
      constantes con nombre).
- [ ] El `200` enmascara documento y teléfono; ninguna respuesta trae `descripcion`.
- [ ] Los `404` usan `DomainError('AVISO_NO_EXISTE')`, no excepciones HTTP.
- [ ] Swagger muestra la ruta con `200`, `404`, `429` y `503`.
- [ ] La colección de Postman tiene las tres peticiones nuevas.
- [ ] Hay una entrada en `DECISIONES.md` con la decisión de la ruta y su alternativa (tabla de la
      sección 1).
- [ ] Los commits son pequeños y descriptivos: uno para el API, uno para las pruebas y uno para la
      pantalla.

## 6. Errores comunes

| Síntoma | Causa | Solución |
|---|---|---|
| `404 RUTA_NO_EXISTE` en `/api/v1/avisos/...` | El controlador no está en `controllers` del módulo | Paso 8 |
| La ruta responde en `/api/v1/api/v1/avisos` | Se repitió el prefijo en `@Controller` | Usa `@Controller('avisos')` |
| La respuesta trae `1020304410` | Se devolvió el registro de Prisma sin pasar por el mapper | Usa `toClaimNoticeDetailResponse` |
| `500 ERROR_INTERNO` en lugar de `404` | Se lanzó `new Error(...)` o `NotFoundException` | Lanza `new DomainError('AVISO_NO_EXISTE')` |
| Error de TypeScript en `record.policy` | Falta `policy: { select: POLICY_SELECT }` en la selección | Paso 3 |
| `429 DEMASIADAS_SOLICITUDES` al probar en bucle | Superaste el cupo de lecturas por minuto | Espera lo que indique `Retry-After` o sube `RATE_LIMIT_READS_PER_MINUTE` en tu `.env` local |
| La página muestra "No se pudo cargar" y en red se ve `/api/v1/avisos` con `404` en `pnpm frontend:dev` | El backend no está corriendo o no tiene la ruta | Reinicia `pnpm backend:dev` y repite el paso 9 |
| La página nueva redirige a `/polizas` | La ruta quedó después de `'**'` | Paso 13 |
