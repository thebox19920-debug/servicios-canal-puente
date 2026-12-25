import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const api = read('api/portal-admin.js');
const pub = read('web/publicaciones.html');
const canary = read('scripts/canary-e2e.mjs');

// 1) El feed público trae TAMBIÉN las solicitudes reales aceptadas, no solo ofertas:
// publicadas por Administración, con autorización expresa del Titular para
// compartirlas, alta del Titular aprobada, sin canario y sin caducar.
assert.ok(api.includes("FROM service_requests r JOIN profiles p ON p.id=r.titular_id WHERE r.status='PUBLISHED' AND r.share_with_verified AND p.role='TITULAR' AND p.approval_status='APPROVED'"), 'feed con solicitudes aceptadas y autorizadas');
assert.ok(api.includes("AND r.expires_at>now() AND NOT p.is_canary"), 'feed solicitudes: sin caducadas ni canario');
assert.ok(api.includes("kind: 'demand'"), 'las solicitudes salen como demand');
assert.ok(api.includes('priceCents: r.budget_cents'), 'la solicitud lleva su presupuesto cerrado');

// 2) Sin identidad ni descripción antes del pago: el texto visible es el genérico
// de cuenta, igual que en las ofertas, y nunca la descripción del Titular.
assert.ok(!api.includes('details: r.description'), 'feed sin descripción del Titular');
assert.ok(api.includes("details: 'Descripción completa dentro de tu cuenta, con identidad protegida hasta el pago.'"), 'texto genérico antes del pago');
assert.ok(api.includes("contactoEnTexto(r.sector + ' ' + r.service_title + ' ' + r.city)"), 'feed solicitudes con filtro de contacto');

// 2b) Fallar cerrado (tramo 2026-12-25 10:15): las reservas que no podian
// verificar caducidad ni canario se han eliminado. Antes podian colar anuncios
// caducados o de cuentas canario como reales. Ahora solo sirve la consulta
// verificada y, si falla, el feed contesta 502 sin anuncios.
assert.ok(!api.includes('offs = todas'), 'sin reserva degradada de ofertas');
assert.ok(!api.includes('todasR'), 'sin reserva degradada de solicitudes');
assert.ok(!api.includes('/rest/v1/specialist_offers'), 'sin reserva REST de ofertas en el feed');
assert.ok(!api.includes('/rest/v1/service_requests'), 'sin reserva REST de solicitudes en el feed');
assert.ok(api.includes('Fallar cerrado'), 'politica de fallar cerrado escrita en el codigo');
assert.ok(api.includes('Sin anuncios verificados que mostrar ahora mismo.'), 'si la verificada falla, lista vacia y ningun anuncio sin verificar');
assert.ok(api.includes("AND o.expires_at>now() AND NOT p.is_canary"), 'feed ofertas: sin caducadas ni canario');

// 4) Publicaciones pinta las solicitudes reales: traduce el sector guardado
// (código interno o nombre) a Odontología/Derecho, sectores de arranque, y
// cualquier otro sector real no se cuela.
assert.ok(pub.includes('sectorVista'), 'Publicaciones traduce el sector real');
assert.ok(pub.includes("s==='sanidad'") && pub.includes("s==='administrativo'"), 'códigos reales sanidad/administrativo visibles como Odontología/Derecho');
assert.ok(pub.includes("!!sectorVista(a.sector)"), 'solo sectores de arranque en el feed real');
assert.ok(pub.includes("a.kind==='offer'?'Oferta':'Solicitud'"), 'la demand se pinta como Solicitud');
assert.ok(pub.includes("fotoReal(a.kind,a.sector)"), 'foto según tipo y sector');

// 5) El canario ya no exige un feed sin demandas: acepta ofertas y solicitudes
// aceptadas, y sigue exigiendo que no salga descripción completa ni identidad.
assert.ok(canary.includes("['offer','demand'].includes(i.kind)"), 'canario admite solicitudes aceptadas');
assert.ok(canary.includes('feed sin descripcion completa'), 'canario sin descripción completa');

console.log('cp-feed-publico-solicitudes OK');
