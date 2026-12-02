# Incidente del lunes 16 de noviembre

## Resumen
Desde las 08:00 la pantalla de la póliza dejó de responder para casi todos los asesores. Los
errores `5xx` llegaron al 63 %, con un p95 de 10 s. El reinicio de las 08:09 no lo resolvió: a las
08:11 el pool volvió a agotarse.

## Hipótesis descartadas
| Hipótesis | Evidencia en el registro | Conclusión |
|---|---|---|
| El respaldo nocturno cargó la base | Terminó a las 07:30; entre 07:52 y 07:58 las consultas tardan 38–88 ms. | Descartada |
| Falta un índice | `plan=INDEX RANGE SCAN IDX_AVISO_POLIZA_FECHA` | Descartada |
| La base está saturada | `cpu_pct=37`; la espera principal es `SQL*Net message to client` (enviar filas, no buscarlas). | Descartada |
| El pool es pequeño | Con 20/20 el heap ya está en 91 % y hay una pausa de GC de 1,4 s: más conexiones significan más memoria. | Es un efecto, no la causa |
| Basta con subir el timeout del cliente | A las 08:02 una respuesta llegó en 7,8 s y congeló el navegador (4,1 s y 640 MB). | Descartada |
| Un reinicio lo arregla | 08:10 sano; 08:11 el pool está agotado de nuevo al reabrir la póliza de flota. | Descartada |

## Causa raíz y capa
**Capa API (servidor).** `GET /avisos` devolvía todos los avisos de la póliza, sin paginar y con
`SELECT *`. La póliza de flota AUT-FL-000031 tiene 41.200 avisos. Cerca de dos tercios del tiempo
se van en serializar (`serializacion_ms` de 5,0–6,9 s frente a `db_ms` de 2,5–3,0 s). Las pólizas
pequeñas, con la misma consulta, tardan unos 40 ms.

**Amplificadores:**
- **Cliente:** timeout de 8 s, menor que los 9–10 s del servidor; 3 reintentos sin espera; recargas manuales.
- **Servidor:** sigue trabajando aunque el cliente se desconecte; la espera del pool (10 s) es mayor que el timeout del cliente.
- **Operación:** 9 asesores abren la misma póliza a las 08:00, y todos los endpoints comparten un solo pool, así que el `POST` también falló.

## Corrección
- **Inmediata:** límite fijo de filas en la consulta y desactivar los reintentos sin espera.
- **Definitiva:**
  - paginación por cursor con solo las columnas necesarias;
  - timeouts coherentes (pool < cliente);
  - reintentos solo del `GET`, con retroceso.

## Prevención
- Toda lista se pagina en el servidor con un tamaño máximo.
- Prueba de rendimiento con el peor caso real (41.200 avisos y 50 usuarios).
- Alertas por uso del pool y por tamaño de respuesta, no solo por la tasa de `5xx`.
- Revisar la consulta más costosa antes de reiniciar.

## ¿Este corte lo tiene?
| Medida | Estado | Dónde |
|---|---|---|
| Paginación por cursor (máximo 50) e índice alineado | Sí | `claim-notices.repository.ts`, migración |
| Solo las columnas necesarias | Sí | `CLAIM_NOTICE_SELECT` |
| Pool con 2 s de espera, menor que los 10 s del cliente; `503` con `Retry-After` | Sí | `database-url.ts`, `all-exceptions.filter.ts` |
| Reintentos del `GET` con retroceso, nunca del `POST` | Sí | `retry-transient-errors.ts` |
| Pantalla con "Cargar más avisos" | Sí | `claim-notices.page.html` |
| Dataset de 41.200 avisos para medir | Sí | `pnpm db:seed:performance` |
| Cancelar el trabajo si el cliente se desconecta, `statement_timeout` y pools separados | No | Ver `RIESGOS.md` |
