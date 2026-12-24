// admin/data: solo las columnas que la pantalla de Administración usa.
// La ruta devolvía SELECT * de perfiles, ofertas, anuncios, expedientes,
// documentos, valoraciones e historial: salían también el número de
// documento, las referencias de pago y notas internas que la pantalla
// nunca pinta. Este test fija las listas explícitas por tabla.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const api = readFileSync(new URL('../api/_cp-security.js', import.meta.url), 'utf8');
const app = readFileSync(new URL('../web/assets/scp-supabase-app.js', import.meta.url), 'utf8');

const inicio = api.indexOf("marketPath === 'admin/data'");
assert.ok(inicio > 0, 'existe la ruta admin/data');
const bloque = api.slice(inicio, api.indexOf("return json(404", inicio));

// Sin comodines en ninguna consulta de la ruta.
assert.ok(!/SELECT \*/i.test(bloque), 'admin/data no usa SELECT *');
assert.ok(!/SELECT o\.\*/.test(bloque) && !/SELECT r\.\*/.test(bloque), 'admin/data no usa o.* ni r.*');

// Columnas sensibles que la pantalla NO usa y no deben pedirse en las
// consultas (la lista de saneado de profile_data sí las nombra, en JS).
const bloqueSql = bloque.slice(0, bloque.indexOf('const docs'));
for (const prohibida of ['identity_number', 'identity_type', 'payment_reference',
  'test_payment_reference', 'scp_fee_cents', 'specialist_net_cents', 'admin_review_note',
  'license_number', 'college_number', 'address', 'actor_id', 'mime_type', 'size_bytes']) {
  assert.ok(!new RegExp(`\\b${prohibida}\\b`).test(bloqueSql),
    `admin/data no pide la columna ${prohibida}`);
}

// Columnas que la pantalla SÍ pinta (renderAdminInner) y deben seguir viniendo.
for (const necesaria of ['display_name', 'profile_data', 'review_note', 'is_canary',
  'public_name', 'qualifications_summary', 'fixed_fee_cents', 'paused_by',
  'budget_cents', 'total_cents', 'financial_status', 'is_test',
  'titular_display_name', 'specialist_display_name', 'owner_canary',
  'document_kind', 'file_name', 'object_path', 'rating', 'private_note',
  'order_id', 'event_type']) {
  assert.ok(new RegExp(`\\b${necesaria}\\b`).test(bloque),
    `admin/data sigue devolviendo ${necesaria}, que la pantalla usa`);
}

// Los documentos de identidad salen ya como specialist_id (alias en SQL):
// el profile_id crudo no viaja en la respuesta.
assert.ok(bloque.includes('profile_id AS specialist_id'), 'identidad mapeada a specialist_id en SQL');
assert.ok(!bloque.includes('specialist_id: d.profile_id'), 'sin remapeo que deje profile_id en la fila');

// La ficha (profile_data) se sanea en servidor: fuera número y huella.
assert.ok(bloque.includes('identidadHuella') && bloque.includes("startsWith('sha256:')"),
  'profile_data se limpia en servidor antes de responder');

// La pantalla sigue consumiendo admin/data (no se rompió el contrato).
assert.ok(app.includes("cpApi('admin/data')"), 'la pantalla sigue pidiendo admin/data');

console.log('cp-admin-data-columnas OK');
