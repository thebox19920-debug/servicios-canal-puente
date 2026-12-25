import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const sec = read('api/_cp-security.js');
const app = read('web/assets/scp-supabase-app.js');
const css = read('web/assets/cp-cuenta.css');

// 1) admin/data entrega paused_by TAMBIEN para los anuncios de Cliente
// (service_requests), igual que ya lo hacia para las ofertas de Especialista.
// Sin ese campo, la pantalla no puede distinguir la baja del dueño y ofrece
// una reactivacion que el servidor siempre rechaza con 409.
// paused_by es una columna ya existente (la SELECT de ofertas de la misma
// consulta ya la pide), asi que no se pide ninguna columna nueva.
assert.ok(sec.includes('r.status,r.paused_by,p.is_canary AS owner_canary FROM service_requests'), 'admin/data: falta r.paused_by en service_requests');
assert.ok(sec.includes('o.status,o.paused_by,p.is_canary AS owner_canary FROM specialist_offers'), 'admin/data: ofertas conservan o.paused_by');

// 2) La pantalla de Administracion refleja la guarda en los anuncios de
// Cliente vivos, espejo exacto de las ofertas: si lo pauso su dueño, el
// boton lo dice y queda desactivado.
assert.ok(app.includes("req.paused_by==='OWNER'?'Pausado por su dueño · no reactivar'"), 'admin Cliente: falta el texto de pausado por su dueño');
assert.ok(app.includes("if(req.status==='PAUSED'&&req.paused_by==='OWNER')b.disabled=true"), 'admin Cliente: falta desactivar el boton si lo pauso su dueño');
assert.ok(app.includes("o.paused_by==='OWNER'?'Pausado por su dueño · no reactivar'"), 'admin Especialista: se conserva la guarda de ofertas');

// 3) El servidor sigue siendo el que manda: reactivar desde Administracion
// un anuncio de Cliente pausado por su dueño sigue devolviendo 409.
const portal = read('api/portal-admin.js');
assert.ok(portal.includes("found.paused_by === 'OWNER'"), 'portal-admin: se conserva el 409 de pausado por su dueño');

// 4) Letra de los mensajes de estado/ayuda de ambas cuentas: el !important
// compartido de cp-cuenta.css los dejaba a 17px y anulaba la regla general
// de 20-22px; ahora quedan a 20px como minimo.
assert.ok(css.includes('.estado,.ayuda,.nota,.hint{font-size:20px!important;line-height:1.5}'), 'cp-cuenta.css: estados y ayudas a 20px');
assert.ok(!css.includes('.estado,.ayuda,.nota,.hint{font-size:17px!important'), 'cp-cuenta.css: ya no quedan estados a 17px');

console.log('cp-admin-paused-by-cliente OK');
