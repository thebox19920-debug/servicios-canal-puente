import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const api = read('api/portal-admin.js');
const pub = read('web/publicaciones.html');
const cuentaCss = read('web/assets/cp-cuenta.css');

// 1) El feed aplica su cierre mínimo ANTES de la consulta verificada:
// las tres columnas que la consulta pide y que faltaban en producción
// (migraciones 202612240003/0004), de forma idempotente.
assert.ok(api.includes('__cpFeedCierre'), 'el feed tiene cierre propio cacheado por instancia');
assert.ok(api.includes("alter table public.specialist_offers add column if not exists expires_at timestamptz"), 'cierre: expires_at en ofertas');
assert.ok(api.includes("alter table public.service_requests add column if not exists expires_at timestamptz"), 'cierre: expires_at en solicitudes');
assert.ok(api.includes("alter table public.profiles add column if not exists is_canary boolean not null default false"), 'cierre: is_canary en perfiles');
// El cierre va antes de la primera consulta del feed.
assert.ok(api.indexOf('__cpFeedCierre') < api.indexOf('const feedSql'), 'el cierre se aplica antes de consultar');
// Backfill: sin él, los ya publicados tendrían expires_at NULL y no saldrían.
assert.ok(api.includes("where status='PUBLISHED' and expires_at is null"), 'backfill de caducidad a los ya publicados');

// 2) El error ya no se traga en silencio: queda en el registro del servidor
// (código y mensaje, sin datos personales) y se sigue fallando cerrado.
assert.ok(api.includes("console.error('[cp-feed] consulta de ofertas falló:'"), 'error de ofertas registrado');
assert.ok(api.includes("console.error('[cp-feed] consulta de solicitudes falló:'"), 'error de solicitudes registrado');
assert.ok(api.includes("console.error('[cp-feed] fallar cerrado:'"), 'fallar cerrado registrado');
assert.ok(api.includes("items: [], visibility: 'Sin anuncios verificados que mostrar ahora mismo.'"), 'se mantiene el fallar cerrado con lista vacía');

// 3) Publicaciones: cada tarjeta de ejemplo lleva su rótulo «Ejemplo» dentro,
// no solo el encabezado de la sección.
assert.ok(pub.includes('<span class=ejemplo>Ejemplo</span>'), 'rótulo Ejemplo dentro de la tarjeta');
assert.ok(pub.includes('id="cp-tramo-1215"'), 'estilo del rótulo Ejemplo presente');
assert.ok(pub.includes('.ejemplo{display:inline-block;font-size:20px!important'), 'rótulo Ejemplo a 20px');

// 4) Cuentas: textos de las tarjetas de anuncio que quedaban a 14-18px, a 20px.
assert.ok(cuentaCss.includes('cp-letra-grande-1215'), 'bloque de letra 1215 en cp-cuenta.css');
assert.ok(cuentaCss.includes('.ad .trust,.ad .muted,.ad .end,.ad .status,.ad .desc,.ad .meta,.ad .details{font-size:20px!important}'), 'tarjetas .ad a 20px');
assert.ok(cuentaCss.includes('.msg{font-size:20px!important}'), 'mensajes del chat a 20px');

console.log('cp-feed-autocierre-1215 OK');
