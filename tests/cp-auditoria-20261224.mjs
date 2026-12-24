import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const adminCss = read('web/assets/cp-administracion-diseno.css');
const app = read('web/assets/scp-supabase-app.js');
const registro = read('web/assets/cp-registro-seguro.js');
const security = read('api/_cp-security.js');
const portal = read('api/portal-admin.js');
const market = read('worker/marketplace.mjs');
const schema = read('supabase/schema.sql');

// Tramo A contraste
for (const needle of ['#portal-invite legend', '#portal-invite small', '.scp-market__status:not(:empty)',
  '#portal-real-registration-result h2', '.specialist-section', '.lp-contract-paper',
  'input[type=file]::file-selector-button', 'font-size:25px', 'min-height:64px']) {
  assert.ok(adminCss.includes(needle), 'CSS contraste: ' + needle);
}
// Fugas graves
assert.ok(security.includes('offers_read_owner_or_admin'));
assert.ok(security.includes('requests_read_own_or_admin'));
assert.ok(security.includes('orders_read_admin'));
assert.ok(security.includes("status in ('DRAFT'"));
assert.ok(security.includes('cp-identity-documents'));
assert.ok(security.includes('identity_documents'));
assert.ok(security.includes("identity_number=''"));
assert.ok(security.includes('scp_fee_cents = 0') || security.includes('scp_fee_cents=0'));
assert.ok(security.includes("financial_status IN ('HELD_IN_ESCROW','RELEASED')"));
assert.ok(!security.includes('public_name FROM specialist_offers'));
assert.ok(app.includes("cpApi('safe-offers')") && app.includes("cpApi('safe-requests')"));
assert.ok(app.includes("cpApi('my-orders')") && app.includes("cpApi('admin/data')"));
assert.ok(app.includes("share:v.requestShare==='on'")) // compartir se guarda en servidor al reenviar;
assert.ok(!portal.includes("share_with_verified=CASE WHEN ?='PUBLISHED' THEN true")); // nadie fabrica el consentimiento
assert.ok(portal.includes('No consta la autorización expresa del Titular'));
assert.ok(portal.includes('No lo convierto en Titular'));
assert.ok(registro.includes('subirDocumentosIdentidad'));
assert.ok(registro.includes('identity_front') && registro.includes('selfie'));
assert.ok(registro.includes("tipo === 'Pasaporte'"));
assert.ok(!app.includes('identity_number:await cpIdentityFingerprint'));
// Administración no borra lo escrito
assert.ok(app.includes('data-cp-borrador'));
assert.ok(app.includes('borradores'));
// Verificado / comisión / precios / adorno
for (const [name, text] of [['ofertas', read('web/ofertas-verificadas.html')],
  ['especialista', read('web/cuenta-especialista.html')], ['market', market]]) {
  assert.ok(!text.includes('comisión de gestión'), name);
  assert.ok(!text.includes('especialistas verificados'), name);
}
assert.ok(!market.includes('scpFeeCents>=1') && !market.includes('fee<1'));
assert.ok(market.includes('cero comisiones'));
assert.ok(read('web/planes.html').includes('Precios en revisión'));
assert.ok(read('web/tienda.html').includes('Precios orientativos de ejemplo'));
assert.ok(read('web/cuenta-titular.html').includes('EJEMPLO: incidencia') ||
          read('web/cuenta-titular.html').includes('EJEMPLO: así se abriría tu incidencia'));
assert.ok(!schema.includes("status = 'PUBLISHED'::public.scp_listing_status and (select public.is_scp_active_user"));
console.log('cp-auditoria-20261224 OK');
