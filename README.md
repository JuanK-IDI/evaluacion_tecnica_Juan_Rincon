# Registro de avisos de siniestro de autos — DS-FS-20261119-wto0


## Requisitos

| Componente | Versión |
|---|---|
| Node.js | 22.20.0 (`.nvmrc`) |
| pnpm | 12.4.2 |
| PostgreSQL | 17 (local) |
| NestJS | 11.2.12 (CLI 11.0.24) |
| Prisma / @prisma/client | 6.19.3 |
| TypeScript | 5.9.3 |
| Jest / ts-jest / supertest | 29.7.0 / 29.4.15 / 7.3.2 |
| ESLint / Prettier | 9.39.5 / 3.10.1 |
| @nestjs/config / @nestjs/swagger / @nestjs/throttler | 4.0.4 / 11.4.8 / 6.8.0 |
| class-validator / class-transformer / helmet | 0.15.1 / 0.5.1 / 8.3.0 |
| Angular / Angular CLI | 21.2.26 / 21.2.31 |
| RxJS | 7.8.2 |
| Tailwind CSS (`@tailwindcss/postcss`) | 4.3.5 |
| angular-eslint / typescript-eslint | 21.4.0 / 8.74.0 |
| Vitest (runner por defecto de Angular 21) | 4.1.12 |

## Variables de entorno (`backend/.env`, ignorado por git)

| Variable | Valor local de ejemplo |
|---|---|
| `DATABASE_URL` | `postgresql://<usuario>:<clave>@localhost:5432/claim_notices?schema=public` |
| `DATABASE_CONNECTION_LIMIT` | `10` |
| `DATABASE_POOL_TIMEOUT_SECONDS` | `2` |
| `DATABASE_CONNECT_TIMEOUT_SECONDS` | `5` |
| `PORT` | `3000` |
| `CORS_ORIGIN` | `http://localhost:4200` |
| `TRUST_PROXY_HOPS` | `0` |
| `TEST_AGENT_ID` | `A-0001` |
| `NODE_ENV` | `development` (Swagger se desactiva en `production`) |
| `RATE_LIMIT_READS_PER_MINUTE` | `600` |
| `RATE_LIMIT_WRITES_PER_MINUTE` | `120` |
| `PERSONAL_DATA_ENCRYPTION_KEY` | 32 bytes aleatorios en base64; se generan con `node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"` |

`PERSONAL_DATA_ENCRYPTION_KEY` cifra el documento y el teléfono del conductor en la base
(AES-256-GCM). Cada ambiente tiene su propia llave, que nunca se versiona. **Si se pierde, esos
datos no se pueden recuperar**; si se filtra, hay que rotarla.

## Comandos (desde la raíz)

| Acción | Comando |
|---|---|
| Instalar dependencias | `pnpm install` |
| Aplicar migraciones | `pnpm db:migrate` |
| Cifrar documento y teléfono de avisos guardados antes del cifrado (solo bases existentes, idempotente) | `pnpm db:encrypt-personal-data` |
| Cargar datos semilla (idempotente) | `pnpm db:seed` |
| Cargar dataset de rendimiento (póliza AUT-0999999 con 41.200 avisos, idempotente) | `pnpm db:seed:performance` |
| Iniciar el backend en desarrollo | `pnpm backend:dev` |
| Compilar / lint | `pnpm backend:build` / `pnpm backend:lint` |
| Iniciar el frontend (proxy `/api` → `localhost:3000`) | `pnpm frontend:dev` → http://localhost:4200 |
| Compilar / lint del frontend | `pnpm frontend:build` / `pnpm frontend:lint` |
| Documentación de la API (Swagger) | http://localhost:3000/api/docs |
| Colección Postman (con el backend arriba) | `pnpm dlx newman@6 run docs/postman/claim-notices.postman_collection.json` |

