import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import vm from 'node:vm';
const read = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8');

// Fuente única de contratos también en servidor; antiguas fuera de build/config
assert.equal(existsSync(new URL('../config/contract-templates.json', import.meta.url)), false);
assert.equal(existsSync(new URL('../config/contracts', import.meta.url)), false);
assert.equal(existsSync(new URL('../docs/archivo-contratos-antiguos/README.md', import.meta.url)), true);
for (const p of ['worker/signing.mjs', 'worker/contract-templates.mjs', 'scripts/build.mjs']) {
  assert.doesNotMatch(read(p), /config\/contract-templates/, p);
}
assert.match(read('worker/signing.mjs'), /cp-contratos-fuente\.mjs/);
assert.match(read('scripts/build.mjs'), /cp-contratos-fuente\.mjs/);

const { cpContratosTemplates, cpContratosVersion } = await import('../worker/cp-contratos-fuente.mjs');
const { signingDocument } = await import('../worker/signing.mjs');
const { createContractDraft } = await import('../worker/contract-templates.mjs');
const doc = signingDocument({ sector: 'sanidad', name: 'Persona Prueba', profession: 'Dentista', businessName: 'Negocio Prueba', identityNumber: '12345678Z' });
assert.equal(doc.templateVersion, cpContratosVersion);
assert.match(doc.contract, /CANAL PUENTE · Plataforma integral de servicios/);
assert.match(doc.contract, /CERO COMISIONES/);
assert.doesNotMatch(doc.contract, /LEXPUENTE|12345678Z/);
const draft = createContractDraft({ sector: 'sanidad', name: 'Persona Prueba', profession: 'Dentista', businessName: 'Negocio Prueba' });
assert.equal(draft.source, 'worker/cp-contratos-fuente.mjs');
assert.equal(Buffer.from(draft.bytes.slice(0, 2)).toString(), 'PK');

// La vista web coincide con la fuente del servidor
const ctx = { window: {} };
vm.createContext(ctx);
vm.runInContext(read('web/assets/cp-contratos-fuente.js'), ctx);
assert.deepEqual(JSON.parse(JSON.stringify(ctx.window.canalPuenteContratos.templates)),
  JSON.parse(JSON.stringify(cpContratosTemplates)));
assert.equal(ctx.window.canalPuenteContratos.version, cpContratosVersion);

// Filtro único de identidad antes del pago: casos que deben bloquearse
const { cpContactLeak } = await import('../api/_cp-security.js');
for (const bad of [
  'Soy la Dra. García, Clínica Sonrisa, calle Mallorca 214, 08008 Barcelona',
  'visita clinicasonrisa.es', 'juan (at) gmail (dot) com', 'juan @ gmail . com',
  'mi insta es juanperez', 'IG: juanperez', '６１２３４５６７８', 'seis12tres45',
  'llámame al 612 34 56 78', 'whatsapp 612345678', 'me llamo Ana Ejemplo',
  'despacho jurídico Ejemplo Asociados', 'carrer de Mallorca 214'
]) assert.equal(cpContactLeak(bad), true, bad);
for (const good of [
  'Implante dental en Barcelona, precio cerrado',
  'Higiene dental zona Gràcia, dos sesiones',
  'Abogado laboralista, primera visita con presupuesto cerrado',
  'tres sesiones de bienestar, 450 euros en total'
]) assert.equal(cpContactLeak(good), false, good);
assert.match(read('api/portal-admin.js'), /contactoEnTexto = cpContactLeak/);

// Trigger espejo + anti-mutación tras aprobación, en DDL vivo y migración
const sec = read('api/_cp-security.js');
const mig = read('supabase/migrations/202612240008_identidad_semantica_anti_mutacion.sql');
for (const src of [sec, mig]) {
  assert.match(src, /cp_block_contact_in_listing/);
  assert.match(src, /public_name/);
  assert.match(src, /qualifications_summary/);
  assert.match(src, /cp_listing_anti_mutation/);
  assert.match(src, /cp_profile_anti_mutation/);
  assert.match(src, /PENDING_REVIEW/);
  assert.match(src, /Cambios tras aprobación pendientes de revisión/);
}
console.log('cp-fuente-servidor-identidad OK');
