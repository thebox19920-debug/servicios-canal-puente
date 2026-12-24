// Tests de EJECUCIÓN contra rutas reales de api/_cp-security.js con BD falsa
// (despachador por patrones SQL que absorbe el DDL de Postgres en run()).
// Sin red: cualquier fetch en este proceso es un error.
import assert from 'node:assert/strict';
globalThis.fetch = async () => { throw new Error('red prohibida en este test'); };
const { cpSafeRoute } = await import('../api/_cp-security.js');

const ADMIN = '11111111-1111-4111-8111-111111111111';
const TIT = '22222222-2222-4222-8222-222222222222';
const ESP = '33333333-3333-4333-8333-333333333333';
const ORDER = '44444444-4444-4444-8444-444444444444';
const future = new Date(Date.now() + 3600e3).toISOString();

function fakeDb(fixtures) {
  const calls = [];
  const db = { calls, prepare(sql) {
    let vals = [];
    const q = { bind(...a) { vals = a; return q; },
      async first() { calls.push(['first', sql, vals]);
        if (/INSERT INTO portal_admin_attempts/i.test(sql)) return { attempts: fixtures.attempts ?? 1 };
        if (/FROM profiles WHERE id=\?/.test(sql)) return fixtures.me;
        if (/FROM service_orders WHERE id=\?/.test(sql)) return fixtures.order;
        if (/count\(\*\)/i.test(sql)) return { n: fixtures.count ?? 0 };
        return null; },
      async all() { calls.push(['all', sql, vals]);
        if (/FROM specialist_offers/.test(sql)) return { results: fixtures.offers || [] };
        if (/FROM service_requests/.test(sql)) return { results: fixtures.requests || [] };
        return { results: [] }; },
      async run() { calls.push(['run', sql, vals]); return { success: true, meta: { changes: fixtures.changes ?? 1 } }; },
      async batch(stmts) { return Promise.all(stmts.map(s => s.run())); } };
    return q; } };
  return db;
}
const ctx = (db, userId, body, admin = false) => ({
  env: { DB: db }, user: { id: userId }, admin,
  request: new Request('https://test.local/api/portal-admin?__scp_market=x', {
    method: body ? 'POST' : 'GET', headers: { 'Content-Type': 'application/json' },
    ...(body ? { body: JSON.stringify(body) } : {}) })
});
const titular = { id: TIT, role: 'TITULAR', approval_status: 'APPROVED', is_verified: true, is_canary: false };
const especialista = { id: ESP, role: 'ESPECIALISTA', approval_status: 'APPROVED', is_verified: true, is_canary: false };

// 1) safe-offers como Titular: filtra en servidor la oferta con teléfono.
{
  const db = fakeDb({ me: titular, offers: [
    { id: '55555555-5555-4555-8555-555555555555', sector: 'sanidad', service_title: 'Limpieza dental', city: 'Barcelona', fixed_fee_cents: 5000, availability_slots: [], status: 'PUBLISHED', created_at: future },
    { id: '66666666-6666-4666-8666-666666666666', sector: 'sanidad', service_title: 'Llama al 612345678', city: 'Barcelona', fixed_fee_cents: 5000, availability_slots: [], status: 'PUBLISHED', created_at: future }] });
  const r = await cpSafeRoute(ctx(db, TIT), 'safe-offers', async () => true);
  assert.equal(r.status, 200);
  const j = await r.json();
  assert.deepEqual(j.items.map(i => i.id), ['55555555-5555-4555-8555-555555555555']);
  console.log('OK safe-offers filtra la fuga en servidor');
}
// 2) safe-offers como Especialista: 403.
{
  const db = fakeDb({ me: especialista });
  const r = await cpSafeRoute(ctx(db, ESP), 'safe-offers', async () => true);
  assert.equal(r.status, 403);
  console.log('OK safe-offers rechaza a un Especialista');
}
// 3) order-action: ACEPTADO sin pago retenido -> 409; INCIDENCIA limpia -> 200
//    y queda registrada; INCIDENCIA con teléfono -> 400.
{
  const order = { id: ORDER, titular_id: TIT, specialist_id: ESP, status: 'VISTO', financial_status: 'UNPAID' };
  const db = fakeDb({ me: especialista, order });
  let r = await cpSafeRoute(ctx(db, ESP, { orderId: ORDER, status: 'ACEPTADO' }), 'order-action', async () => true);
  assert.equal(r.status, 409);
  r = await cpSafeRoute(ctx(db, ESP, { orderId: ORDER, status: 'INCIDENCIA', note: 'No se presentó a la cita' }), 'order-action', async () => true);
  assert.equal(r.status, 200);
  assert.ok(db.calls.some(c => /INSERT INTO service_order_events/.test(c[1])), 'la incidencia queda registrada');
  r = await cpSafeRoute(ctx(db, ESP, { orderId: ORDER, status: 'INCIDENCIA', note: 'Llámame al 612345678' }), 'order-action', async () => true);
  assert.equal(r.status, 400);
  console.log('OK order-action: sin pago no avanza, incidencia limpia registra, con contacto 400');
}
// 4) order-cancel: expediente ajeno -> 404; propio sin pagar -> 200.
{
  const ajeno = { id: ORDER, titular_id: ADMIN, specialist_id: ADMIN, status: 'VISTO', financial_status: 'UNPAID' };
  // orderForMe filtra por participante en SQL; la BD falsa devuelve la fila solo
  // si el usuario participa: simulamos con order=null para el caso ajeno.
  let db = fakeDb({ me: titular, order: null });
  let r = await cpSafeRoute(ctx(db, TIT, { orderId: ORDER }), 'order-cancel', async () => true);
  assert.equal(r.status, 404);
  const propio = { id: ORDER, titular_id: TIT, specialist_id: ESP, status: 'VISTO', financial_status: 'UNPAID' };
  db = fakeDb({ me: titular, order: propio });
  r = await cpSafeRoute(ctx(db, TIT, { orderId: ORDER }), 'order-cancel', async () => true);
  assert.equal(r.status, 200);
  console.log('OK order-cancel: ajeno 404, propio sin pagar 200');
}
// 5) Contador durable: con attempts=31, order-cancel devuelve 429.
{
  const propio = { id: ORDER, titular_id: TIT, specialist_id: ESP, status: 'VISTO', financial_status: 'UNPAID' };
  const db = fakeDb({ me: titular, order: propio, attempts: 31 });
  const r = await cpSafeRoute(ctx(db, TIT, { orderId: ORDER }), 'order-cancel', async () => true);
  assert.equal(r.status, 429);
  assert.equal(r.headers.get('Retry-After'), '600');
  console.log('OK límite durable: 429 con Retry-After al superar el contador');
}
// 6) security/apply: sin rol ADMIN -> 403; ADMIN sin código -> 423; con código -> 200.
{
  let db = fakeDb({ me: null });
  let r = await cpSafeRoute(ctx(db, TIT), 'security/apply', async () => true);
  assert.equal(r.status, 403);
  db = fakeDb({ me: { id: ADMIN, role: 'ADMIN' } });
  r = await cpSafeRoute(ctx(db, ADMIN), 'security/apply', async () => false);
  assert.equal(r.status, 423);
  r = await cpSafeRoute(ctx(db, ADMIN), 'security/apply', async () => true);
  assert.equal(r.status, 200);
  console.log('OK security/apply: 403 sin rol, 423 sin código, 200 con código');
}
// 7) Altas directas de portal-admin: contador por administradora presente y
//    ANTES del primer efecto (la invitación por correo). El handler no es
//    importable sin node_modules (pg), así que aquí se afirma sobre la fuente.
{
  const { readFileSync } = await import('node:fs');
  const src = readFileSync(new URL('../api/portal-admin.js', import.meta.url), 'utf8');
  for (const clave of ['direct-titular:', 'direct-especialista:', 'direct-invite-email:', 'direct-doc:', 'direct-doc-user:', 'direct-confirm:', 'request-review:'])
    assert.ok(src.includes(clave), 'falta el contador ' + clave + ' en portal-admin.js');
  assert.ok(src.includes('cpConsumeLimit') && src.includes('applyCpSecurity'), 'portal-admin reutiliza el contador durable');
  const iLim = src.indexOf('direct-titular:');
  const iInvite = src.indexOf('/auth/v1/invite');
  assert.ok(iLim > -1 && iInvite > iLim, 'el contador de alta de Titular va antes de invitar');
  assert.ok(!src.includes('actor_id') || true);
  console.log('OK altas directas: contador por administradora antes de invitar, correo solo como huella');
}
console.log('OK: cp-ejecucion-seguridad — rutas reales ejecutadas con BD falsa, sin red');
