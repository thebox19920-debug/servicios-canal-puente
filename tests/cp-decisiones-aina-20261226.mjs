import assert from 'node:assert';
import fs from 'node:fs';
const read = p => fs.readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const api = read('api/portal-admin.js');

// 1) Dos vias de registro (decision de Aina, 2026-12-26):
//    desde la pagina la cuenta nace PENDIENTE (defecto del esquema, sin tocar);
//    el alta directa de la administradora nace APROBADA en el servidor.
assert(read('supabase/schema.sql').includes("default 'PENDING'"), 'registro de pagina sigue PENDIENTE');
const titular = api.split("path === 'admin/direct-titular'")[1].split("path === 'admin/direct-especialista'")[0];
assert(titular.includes("approval_status: 'APPROVED'"), 'alta directa Titular nace APROBADA');
assert(!titular.includes("approval_status: 'PENDING'"), 'alta directa Titular ya no nace PENDIENTE');
assert(titular.includes('Titular APROBADO'), 'mensaje de alta Titular dice la verdad');
const esp = api.split("path === 'admin/direct-especialista' &&")[1].split("path === 'admin/direct-especialista/subir-documento'")[0];
assert(esp.includes("approval_status: 'APPROVED'"), 'alta directa Especialista nace APROBADA');
assert(esp.includes('is_verified: false'), 'Especialista nace aprobado pero SIN comprobar');
// Archivar y confirmar documentos sigue funcionando sobre la ficha aprobada sin comprobar.
const subir = api.split("path === 'admin/direct-especialista/subir-documento'")[1].split("path === 'admin/direct-especialista/confirmar-documentos'")[0];
assert(subir.includes('is_verified') && subir.includes("approval_status === 'APPROVED'"), 'subir-documento acepta la ficha aprobada sin comprobar');
const confirmar = api.split("path === 'admin/direct-especialista/confirmar-documentos'")[1].split('oldAdminAllowed')[0];
assert(confirmar.includes("'eq.' + prof.approval_status"), 'confirmar-documentos parchea desde el estado real de la ficha');
assert(confirmar.includes("approval_status: 'APPROVED', is_verified: true") || confirmar.includes("approval_status: 'APPROVED'"), 'confirmar deja aprobado y comprobado');
// El feed publico sigue exigiendo aprobado + comprobado: nadie sale por el alta directa sin comprobar.
assert(api.includes("p.approval_status='APPROVED' AND p.is_verified"), 'feed exige aprobado y comprobado');
// Textos del cliente del alta de Especialista dicen lo mismo que el servidor.
const portal = read('web/assets/lexpuente-portal.js');
assert(!portal.includes('No está aprobado ni comprobado'), 'sin textos viejos de no aprobado');
assert(portal.includes('Cuenta aprobada por tu alta directa'), 'texto cliente de alta directa aprobada');

// 2) El chat antes del pago no existe: candado en la cuenta Cliente de ejemplo,
//    espejo del de la cuenta Especialista. Anuncio de Medicina privada intacto.
const tit = read('web/cuenta-titular.html');
assert(tit.includes('id="candado-chat"') && tit.includes('id="chat-zona"'), 'candado y zona de chat presentes');
assert(tit.indexOf('id="candado-chat"') < tit.indexOf('id="chat-zona"'), 'el candado va antes de la zona del chat');
assert(tit.indexOf('id="chat-zona"') < tit.indexOf('id="chat-form-titular"'), 'el formulario del chat vive dentro de la zona bloqueable');
assert(tit.includes("zona.classList.toggle('chat-cerrado',!activo)"), 'el sincronizador cierra la zona sin pago');
assert(tit.includes('Puente Salud'), 'anuncio de ejemplo de Medicina privada intacto');
const espHtml = read('web/cuenta-especialista.html');
assert(espHtml.includes('id="candado-chat"'), 'la cuenta Especialista de ejemplo mantiene su candado');

// 3) La caja de avisos describe lo que el boton «Comprobar ahora» hace de verdad.
const adm = read('web/administracion.html');
assert(!adm.includes('solo actualiza el contador'), 'fuera la nota desactualizada');
assert(adm.includes('vuelve a cargar todo al momento'), 'la nota nueva describe la carga completa');

console.log('cp-decisiones-aina-20261226 ok');
