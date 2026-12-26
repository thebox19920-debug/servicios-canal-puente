import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { cpContactLeak } from '../api/_cp-security.js';
const read = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8');

// Payloads de la auditoria: TODOS deben ser cazados por el filtro unico
const malos = [
  'hablamos por wasap', 'escribeme por guasap', 'mi watsap es este',
  '612345678', // digitos devanagari
  '612345678', // digitos bengalies
  '612345678', // digitos tailandeses
  '612345678', // digitos arabigos extendidos (06F0)
  'whаtsаpp', // a cirilica
  'what­sapp', // guion suave U+00AD
  'whatsapp⁠', // U+2060
  'escribeme a casa.eu', 'mi web es puente.online',
  'uno dos tres cuatro cinco seis 789',
  'deux trois quatre cinq six sept 123',
  'buscame en ig maria.lopez',
  '61234' + '5678', // fragmentado sin separador (corpus acumulado)
];
for (const m of malos) assert.equal(cpContactLeak(m), true, 'debe cazar: ' + JSON.stringify(m));
// Limpios que no deben bloquearse
for (const ok of ['Busco dentista en Barcelona', 'Presupuesto cerrado antes de empezar', 'Primera visita el lunes a las diez'])
  assert.equal(cpContactLeak(ok), false, 'no debe bloquear: ' + ok);

// 1) El "Pagar" local ya no existe en las cuentas de ejemplo ni en Publicaciones
for (const f of ['web/cuenta-titular.html', 'web/cuenta-especialista.html', 'web/publicaciones.html']) {
  const html = read(f);
  assert.ok(!html.includes('Pagar en custodia de prueba y abrir'), f);
  assert.ok(!html.includes("?'pagado'"), f + ' sin estado pagado local');
  assert.ok(!html.includes("estado==='pagado'"), f + ' sin estado pagado local');
}
// 2) El espacio local falsificable ya no se sirve desde web/
assert.throws(() => read('web/assets/cp-espacio-compartido.js'));
// 3) Publicaciones sin nombres propios de ejemplo en los datos
const pub = read('web/publicaciones.html');
for (const n of ['Isabel Soler', 'Layla Haddad', 'Jordi Vidal', 'Daniel Costa', 'Marc Font', 'Marta Ferrer', 'Nora Ríos', 'Pau Serra'])
  assert.ok(!pub.includes(n), 'sin nombre en Publicaciones: ' + n);
assert.ok(!pub.includes('openSpace'), 'Publicaciones ya no abre ningún espacio: el espacio vive solo en la cuenta, tras pago confirmado por el servidor');
// 4-5) Servidor: INSERT cerrado y expire solo service_role
const sec = read('api/_cp-security.js');
assert.ok(sec.includes('revoke insert on public.specialist_offers, public.service_orders from anon, authenticated'));
assert.ok(sec.includes("grant execute on function public.expire_cp_listings_and_unpaid_orders() to service_role"));
assert.ok(!sec.includes("grant execute on function public.expire_cp_listings_and_unpaid_orders() to authenticated,service_role"));
// 6) Nadie fabrica share_with_verified
// listing-action ya no lo fabrica; el unico share=true restante es el
// reenvio, que exige la autorizacion expresa del propio Titular (rq.share).
assert.ok(!sec.split('application-resubmit')[0].includes(",share_with_verified=true"));
assert.ok(sec.includes("if (rq.share !== true)"));
const portal = read('api/portal-admin.js');
assert.ok(!portal.includes("share_with_verified=CASE WHEN ?='PUBLISHED' THEN true"));
// 7) safe-requests sin descripcion en la SELECT
assert.ok(!sec.includes('r.time_window,r.description,r.budget_cents'));
// 10) Feed publico sin escrituras
const feed = portal.split('publicFeed')[1] || '';
assert.ok(!feed.includes("UPDATE service_requests SET status='PAUSED'"), 'feed sin escrituras');
// Extras: checkout 410, alta directa de administradora APROBADA (decisión de Aina 2026-12-26; el registro desde la página sigue PENDIENTE por defecto en el esquema), test-pay solo =on, sin fallback de correos
assert.ok(read('api/checkout/resolve.js').includes('410'));
assert.ok(portal.includes("approval_status: 'APPROVED'"));
assert.ok(read('supabase/schema.sql').includes("default 'PENDING'"));
assert.ok(sec.includes("CP_TEST_PAYMENTS !== 'on'"));
assert.ok(!read('api/supabase-config.js').includes("||'thebox"));
console.log('cp-auditoria-circuito OK');
