import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const adminApi=read('api/portal-admin.js'), portalApi=read('api/portal/[...path].js');
const security=read('api/_cp-security.js'), app=read('web/assets/scp-supabase-app.js');
const canary=read('scripts/canary-e2e.mjs'), portalWorker=read('worker/portal.mjs'), portalUi=read('web/assets/lexpuente-portal.js');
// Panel antiguo cerrado
assert.match(adminApi,/Panel antiguo cerrado/);
assert.match(portalApi,/Panel antiguo cerrado/);
assert.match(adminApi,/oldAdminAllowed/);
assert.doesNotMatch(adminApi,/syncAdminProfile\(context, input\.email/);
assert.match(portalWorker,/specialistChoices=\[\]; \/\/ Panel antiguo: nunca directorio/);
assert.doesNotMatch(portalUi,/Elige tu Usuario Especialista por negocio y dirección/);
// Pausa con dueño
for(const who of ['OWNER','ADMIN','EXPIRY']) assert.match(security,new RegExp(who));
assert.match(security,/Lo dio de baja Administración: solo Administración puede reactivarlo/);
assert.match(security,/La pausó su dueño: solo el dueño puede reactivarla/);
assert.match(app,/paused_by==='ADMIN'/);
assert.match(app,/Pausado por su dueño · no reactivar/);
// Pago prueba solo canario, confirmado y caduca
assert.match(security,/is_canary/);
assert.match(security,/PRUEBA SIN DINERO REAL/);
assert.match(security,/test_expires_at=now\(\)\+interval '24 hours'/);
assert.match(security,/Pago de prueba solo entre cuentas canario/);
assert.match(app,/Abrir espacio canario de prueba \(sin pagar\)/);
assert.match(app,/PRUEBA CANARIO · NO ES UN PAGO/);
assert.match(security,/total_cents<=100/);
assert.match(security,/no se mezclan con cuentas reales/);
assert.match(security,/p\.is_canary=\?/);
assert.match(adminApi,/NOT p\.is_canary/);
assert.match(adminApi,/Sistema antiguo cerrado/);
assert.doesNotMatch(security,/o\.titular_id,o\.specialist_id,o\.service_title/);
assert.match(security,/revoke insert,update,delete on public\.order_messages/);
assert.doesNotMatch(app,/service_order_events'\)\.select\('\*'\)/);
assert.match(app,/order\.is_test/);
// Canario E2E atacando fugas
for(const x of ['admin/dashboard cerrado','admin/queue cerrado','safe-offers sin identidad','No se intenta pago de prueba sobre expedientes reales','espacio cerrado sin pago']) assert.match(canary,new RegExp(x.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')));
console.log('cp-p0-antiguo-canario OK');
