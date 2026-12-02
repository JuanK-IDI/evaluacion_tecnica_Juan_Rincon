# Riesgos técnicos del corte

Probabilidad e impacto: Alta / Media / Baja.

| # | Riesgo | Prob. | Impacto | Mitigación | Cómo se verifica |
|---|---|---|---|---|---|
| R-01 | El mismo siniestro se radica dos veces con otra hora o tipo (pago doble). | Media | Alta | Advertir de un posible duplicado: misma póliza en ±24 h. | Prueba e2e con dos avisos a 15 min de diferencia. |
| R-02 | Detrás de un proxy sin `TRUST_PROXY_HOPS`, toda la empresa comparte el límite de peticiones. | Media | Alta | Configurar el número exacto de proxies; con autenticación, limitar por usuario. | Los logs muestran IPs de cliente distintas. |
| R-03 | No hay autenticación ni autorización. | Alta | Alta | SSO (OIDC) con un guard global; asesor tomado del token. | Prueba e2e: sin token responde `401`. |
| R-04 | Se pierde o se filtra la llave que cifra documento y teléfono (`PERSONAL_DATA_ENCRYPTION_KEY`): si se pierde, esos datos no se recuperan; si se filtra, quien tenga la base los lee. | Baja | Alta | La llave en un gestor de secretos o KMS, con respaldo y acceso auditado; rotación con un nuevo prefijo (`v1.` → `v2.`) y un script como `db:encrypt-personal-data`. | Prueba unitaria: otra llave no descifra. En SQL: cero filas sin el prefijo `v1.`, y las restricciones `*_encrypted_check` validadas. |
| R-05 | Sin `statement_timeout`, una consulta lenta supera el timeout del cliente. | Baja | Alta | `statement_timeout = 4s` en el rol de la aplicación, con respuesta `503`. | `SHOW statement_timeout` y prueba del filtro. |
| R-06 | Lecturas y escrituras comparten el pool: una ráfaga de `GET` puede bloquear el `POST`. | Baja | Alta | Pool o instancia aparte para escrituras. | Carga mixta: `POST` con p95 ≤ 500 ms. |
| R-07 | Con varias instancias, el límite en memoria se multiplica y el pool puede superar `max_connections`. | Baja | Alta | Redis para el limitador; fórmula instancias × 10 + reserva < máximo. | Contar en `pg_stat_activity` bajo carga. |
| R-08 | La secuencia de radicados se agota en ~11 años y la numeración tiene huecos. | Baja | Alta | Alerta al 80 % y secuencia por año. | Monitorear `last_value` de la secuencia. |
| R-09 | La sesión se cierra mientras el asesor trabaja en otra ventana. | Media | Media | Aviso en el título de la pestaña y revisar la sesión al volver a ella (`visibilitychange`). | Prueba de navegador con reloj simulado. |
| R-10 | La descripción libre contiene datos personales. | Media | Media | Rechazar secuencias de 7 o más dígitos. | Prueba e2e con un teléfono en la descripción: `422`. |
| R-11 | El reloj del navegador está atrasado y la fecha de un evento reciente parece futura. | Baja | Media | Corregir con la cabecera `Date` del servidor. | Prueba unitaria con un reloj desfasado. |
| R-12 | "Cargar más avisos" acumula filas sin límite en el navegador. | Baja | Media | Tope de 500 filas visibles. | Prueba de navegador con páginas infinitas. |
| R-13 | El rendimiento se midió solo en local. | Media | Media | Medir en un ambiente de pruebas antes de producción. | `autocannon -c 50`: `GET` p95 ≤ 300 ms. |
| R-14 | Swagger queda expuesto si falta `NODE_ENV` (por defecto toma `development`). | Media | Baja | Quitar el valor por defecto. | Arrancar sin la variable falla. |
| R-15 | Vulnerabilidades en dependencias. | Media | Media | Versiones fijadas y `pnpm audit` en la integración continua. | `pnpm audit --prod` sin hallazgos altos. |
