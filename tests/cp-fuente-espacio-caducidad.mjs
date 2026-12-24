import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const security = read('api/_cp-security.js');
const adminApi = read('api/portal-admin.js');
const portalApi = read('api/portal/[...path].js');
const app = read('web/assets/scp-supabase-app.js');
const admin = read('web/administracion.html');
const pubs = read('web/publicaciones.html');
const schema = read('supabase/schema.sql');

// Una sola fuente de verdad
assert.match(admin, /Archivo histórico de solo lectura/);
assert.match(admin, /una sola fuente de verdad/i);
assert.match(adminApi, /Panel antiguo cerrado[\s\S]*solo lectura/);
assert.match(portalApi, /Panel antiguo cerrado[\s\S]*solo lectura/);
assert.doesNotMatch(adminApi, /FROM scp_marketplace_listings/);

// Espacio real por expediente solo tras pago retenido/prueba
for (const table of ['order_messages','order_appointments','order_documents']) assert.match(security, new RegExp(table));
assert.match(security, /financial_status in \('HELD_IN_ESCROW','RELEASED'\) or \(o\.test_paid_at is not null and o\.test_expires_at>now\(\)\)/);
assert.match(security, /order-space/);
assert.match(security, /Chat vigilado/);
assert.match(app, /Espacio compartido de este expediente/);
assert.match(app, /order-test-pay/);
assert.doesNotMatch(app, /cp-custodia-prueba-/); // ya no es solo navegador

// Match cancelable/caducable sin consumir anuncio
assert.match(security, /Solicitar no consume el anuncio/);
assert.doesNotMatch(security, /update public\.service_requests set status = 'MATCHED'/);
assert.match(security, /cancel_unpaid_order/);
assert.match(security, /Solicitud caducada sin pagar\. El anuncio queda libre/);
assert.match(app, /Cancelar solicitud sin pagar/);
assert.match(schema, /service_orders_one_live_request_idx/);

// Caducidad 24 h y editar/pausar/reactivar
assert.match(security, /expires_at=now\(\)\+interval '24 hours'/);
assert.match(security, /listing-action/);
assert.match(security, /Anuncio reactivado sin reescribirlo/);
assert.match(security, /enviado otra vez a revisión/);
assert.match(adminApi, /expires_at>now\(\)/);
assert.match(pubs, /expiresAt/);
assert.match(app, /Pausar/); assert.match(app, /Reactivar 24 horas/); assert.match(app, /Editar/);

// Diseño luminoso grande
for (const f of ['web/mi-cuenta.html','web/registro.html','web/publicaciones.html','web/cuenta-titular.html','web/cuenta-especialista.html']) {
  const html = read(f);
  assert.match(html, /cp-luminoso/, f);
}
const css = read('web/assets/cp-luminoso.css');
assert.match(css, /min-height:64px/);
assert.match(css, /font-size:20px/);

// Honestidad: nada anunciado como conectado sin estarlo
assert.match(app, /sin dinero real/i);
assert.match(app, /Avisos al móvil todavía no están conectados/);
assert.match(app, /subida de archivos a la nube todavía no está conectada/);
console.log('cp-fuente-espacio-caducidad OK');
