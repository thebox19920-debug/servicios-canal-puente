import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import vm from 'node:vm';
const read = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
// Única fuente, paquetes antiguos fuera de público
assert.equal(existsSync(new URL('../web/assets/lexpuente-contract-packs.json.gz', import.meta.url)), false);
assert.equal(existsSync(new URL('../web/assets/lexpuente-contract-packs.js', import.meta.url)), false);
assert.equal(existsSync(new URL('../web/assets/lexpuente-official-contracts.js', import.meta.url)), false);
const ctx = { window: {}, TextEncoder, TextDecoder, Uint8Array, DataView, Blob, URL, setTimeout, console };
vm.createContext(ctx);
vm.runInContext(read('web/assets/cp-contratos-fuente.js'), ctx);
vm.runInContext(read('web/assets/lexpuente-documents.js'), ctx);
vm.runInContext(read('web/assets/lexpuente-document-export.js'), ctx);
const doc = ctx.window.lexpuenteDocuments.signingDocument({ sector:'sanidad', name:'Persona Ejemplo', profession:'Dentista', businessName:'Clínica Ejemplo', identityNumber:'12345678Z' });
assert.match(doc.contract, /CANAL PUENTE/);
assert.match(doc.contract, /BORRADOR PENDIENTE DE REVISIÓN LEGAL/);
assert.match(doc.contract, /CERO COMISIONES/);
assert.match(doc.contract, /proveedor de pagos autorizado esté contratado y activado/);
assert.match(doc.contract, /Nunca se liberará por fases/);
assert.match(doc.contract, /no es aseguradora/);
assert.match(doc.contract, /segunda opinión la paga la parte culpable/i);
assert.doesNotMatch(doc.contract, /LEXPUENTE|comisión de gestión|12345678Z/);
assert.ok(ctx.window.lexpuenteDocumentExport.bytes(doc).length > 1000);
// Alta directa: pendiente sin comprobar; confirmación servidor exige archivos
const api = read('api/portal-admin.js');
assert.match(api, /approval_status: 'APPROVED', is_verified: documentsReviewed/); // Alta directa: nace aprobada; comprobada solo con la casilla «He revisado sus documentos» (decisión de Aina 2026-12-26)
assert.match(api, /direct-especialista\/confirmar-documentos/);
assert.match(api, /specialist_documents/);
assert.match(api, /storage\/v1\/object\/list\/scp-specialist-documents/);
assert.match(api, /Faltan archivos comprobados en servidor/);
const portal = read('web/assets/lexpuente-portal.js');
assert.match(portal, /confirmar-documentos/);
assert.match(portal, /Cuenta aprobada por tu alta directa/); // Textos del alta directa coherentes con el servidor (decisión de Aina 2026-12-26)
// profile_data DNI no reintroducible + security/apply solo admin
const sec = read('api/_cp-security.js');
assert.match(sec, /profiles_cp_strip_identity/);
assert.match(sec, /Solo Administración puede aplicar los cierres de seguridad/);
console.log('cp-contratos-fuente-alta OK');
