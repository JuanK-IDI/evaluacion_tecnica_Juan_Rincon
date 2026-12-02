# Registro de decisiones — DS-FS-20261119-wto0
Inicio: 15:48 · Fin de la Parte 1: 16:45 · Fin: 17:36

## Supuestos
| # | Supuesto | Por qué | Si es falso |
|---|---|---|---|
| S-01 | Los avisos semilla usan el documento `1020304410` y el teléfono `3104427781`. | Solo se conocen los últimos 4 dígitos. | Cambiar el seed. |
| S-02 | Una póliza sintética con 41.200 avisos sirve para medir rendimiento. | Las flotas están fuera del corte. | Medir con el volumen real. |
| S-03 | La vigencia se evalúa en la fecha de ocurrencia, no con el estado actual. | Lo dice el enunciado. | Rechazar los avisos de pólizas vencidas. |
| S-04 | El plazo son 3 días calendario después del día de ocurrencia (hora de Colombia). | Mismo criterio que la vigencia. | Usar 72 horas. |
| S-05 | El año del radicado es el de la fecha de aviso. | El radicado identifica la radicación. | Usar el año de ocurrencia. |
| S-06 | Secuencia global, sin reinicio anual. | 840.000 avisos al año caben en 7 dígitos. | Contador por año. |
| S-07 | Mismo evento = póliza + ocurrencia al minuto + tipo de evento. | El contrato no trae clave de idempotencia. | Agregar `Idempotency-Key`. |
| S-08 | Reenviar el mismo evento con otros datos devuelve `200` con el original. | El contrato solo prevé `200`. | Responder `409`. |
| S-09 | Todos los códigos de error van en español. | Un solo idioma de cara al cliente. | Renombrarlos. |
| S-10 | El `GET` también devuelve `poliza` y `siguienteCursor`. | La pantalla los necesita y no se admiten más endpoints. | Crear `GET /polizas/{numero}`. |
| S-11 | Patrones propios para ciudad, descripción, documento y teléfono. | El enunciado no los define. | Ajustar las constantes. |
| S-12 | La respuesta del `POST` también sale enmascarada. | Mínima exposición. | Enmascarar solo el `GET`. |
| S-13 | Documento y teléfono se cifran en la aplicación con una llave por ambiente, leída de la configuración. | El negocio pide que la base no los tenga en claro (Ley 1581), y el corte no tiene KMS. | Guardar la llave en un KMS o gestor de secretos con cifrado de sobre; el prefijo de versión (`v1.`) permite migrar. |
| S-14 | El asesor es fijo (`TEST_AGENT_ID`). | No hay autenticación. | Tomarlo del token. |

## Decisiones
| # | Decisión (tema) | Alternativas descartadas | Por qué / trade-off | Dónde |
|---|---|---|---|---|
| D-01 | NestJS 11, Prisma 6 y PostgreSQL; Angular 21 con Tailwind (stack). | Spring Boot; Express sin framework. | TypeScript en ambas capas, con las mismas reglas de validación. Angular 21 porque el 22 exige otra versión de Node. | `package.json` |
| D-02 | Capas: controlador, servicio, repositorio y mapper; reglas como funciones puras (arquitectura). | Hexagonal; Prisma directo en el servicio. | Simple y se prueba sin base de datos. A cambio, más archivos. | `backend/src/claim-notices/` |
| D-03 | Prevalece el contrato: `/api/v1`, `422`, códigos en español y un solo filtro de errores (diseño). | Reglas genéricas del equipo (`400`, inglés). | Es lo que consume el cliente. Cada código nuevo va al catálogo. | `common/errors/`, `common/filters/` |
| D-04 | Idempotencia con `UNIQUE (póliza, ocurrencia, tipo)`: si choca, `200` con el original (datos). | `Idempotency-Key`; leer antes de insertar; bloqueo en memoria. | La base lo garantiza aun con peticiones simultáneas. Otra hora para el mismo siniestro sí se duplica. | `schema.prisma`, repositorio |
| D-05 | Radicado desde una secuencia de PostgreSQL (datos). | `MAX()+1`; UUID. | Atómico y sin bloqueos. Deja huecos en la numeración. | Migración inicial |
| D-06 | Hora de Colombia fija en −05:00, con reloj inyectable (diseño). | Librería de zonas horarias. | Sin dependencias y fácil de probar. Si el país cambiara de hora, se tocan dos archivos. | `colombia-time.ts` |
| D-07 | Invariantes con `CHECK` y `UNIQUE` en la base (datos). | Validar solo en código. | Defensa en profundidad. El SQL se escribe a mano. | `prisma/migrations/` |
| D-08 | Paginación por cursor: 20 por página, máximo 50, solo las columnas necesarias (rendimiento). | Sin paginar (causó el incidente); offset. | El costo no depende del tamaño de la póliza. No se puede saltar a la página N. | `claim-notices.repository.ts` |
| D-09 | Pool explícito: 10 conexiones y 2 s de espera, menor que los 10 s del cliente; si no hay conexión, `503` con `Retry-After` (operación). | Valores por defecto de Prisma. | El servidor responde antes de que el cliente abandone. Falta `statement_timeout`. | `database-url.ts` |
| D-10 | Datos personales: enmascarados en las respuestas, fuera de los logs y nada en el navegador (seguridad). | Enmascarar solo el `GET`; usar `sessionStorage`. | Mínima exposición. En la base van cifrados (D-16). | `claim-notices.mapper.ts` |
| D-11 | Validación por lista blanca con los mismos patrones en cliente y servidor (seguridad). | Paquete compartido entre las dos capas. | Más simple. Un cambio de patrón se hace en dos archivos. | `claim-notice.patterns.ts` |
| D-12 | Helmet, CORS explícito, cuerpo máximo de 10 KB y límite por IP de 600 lecturas y 120 escrituras por minuto (seguridad). | Sin endurecer. | Dimensionado para una oficina de 50 asesores. El contador es por instancia. | `app.setup.ts` |
| D-13 | Store con señales; solo el `GET` se reintenta (2 veces, con retroceso); el `POST` lo reenvía el asesor (patrón). | NgRx; reintentarlo todo. | Evita la amplificación del incidente. El reenvío devuelve el mismo radicado. | `claim-notices.store.ts` |
| D-14 | Aviso de cierre al minuto 4 y cierre al minuto 5; radicado grande y deletreado; errores junto al campo (diseño). | Cerrar sin aviso. | WCAG 2.2 AA y llamadas largas. | `core/session/` |
| D-15 | Pruebas e2e contra PostgreSQL real (esquema `test`), unitarias y Vitest, todo con `pnpm test` (pruebas). | Simular Prisma en todo. | Prueban las restricciones reales. Requiere PostgreSQL local. | `backend/test/`, `*.spec.ts` |
| D-16 | Documento y teléfono se cifran con AES-256-GCM en el repositorio antes de guardarlos, con la llave de `PERSONAL_DATA_ENCRYPTION_KEY`; un `CHECK` hace que la base rechace el texto en claro (seguridad). | pgcrypto (la llave viaja en cada SQL y puede quedar en los logs de PostgreSQL); cifrado de disco o TDE (no protege de quien consulta la base o un respaldo lógico); KMS con cifrado de sobre (más infraestructura); guardar solo los últimos 4 (el trámite necesita el dato completo). | Quien lea la base o un respaldo solo ve texto cifrado, y la llave nunca llega a PostgreSQL. A cambio, no se puede buscar por documento, cada lectura descifra para enmascarar (microsegundos por fila) y si se pierde la llave se pierden los datos. Los avisos existentes se cifran con `pnpm db:encrypt-personal-data`. | `personal-data-cipher.ts`, `claim-notices.repository.ts`, migración `encrypt_driver_personal_data` |

## Qué probé y qué no
- **Probé:**
  - 40 pruebas unitarias y 34 e2e del backend, y 87 unitarias del frontend; todas pasan con `pnpm test`.
  - El cifrado: lo guardado no contiene el dato en claro, se descifra al original, una llave distinta o un texto alterado fallan, y la base rechaza una fila en claro.
  - La colección de Postman.
  - El `429` con `Retry-After`.
  - Un p95 de 54 ms en 100 `GET` secuenciales sobre 41.200 avisos.
- **No probé, por tiempo:**
  - la medición con 50 conexiones concurrentes;
  - axe-core y Playwright.

## Lo que dejé fuera
Autenticación, pólizas de flota, KMS para la llave de cifrado, `Idempotency-Key`, Redis y Docker:
o están fuera de alcance o no hubo tiempo.

## Si tuviera más tiempo
1. Medición con `autocannon -c 50`.
2. Playwright con axe-core.
3. `statement_timeout` en la base.
4. Aviso de posible duplicado.
5. Llave de cifrado en un KMS, con rotación.
