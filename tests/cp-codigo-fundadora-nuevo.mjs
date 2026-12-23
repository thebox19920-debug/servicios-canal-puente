import assert from 'node:assert';
import fs from 'node:fs';
const js = fs.readFileSync('web/assets/lexpuente-admin-code.js', 'utf8');
const html = fs.readFileSync('web/butaina/index.html', 'utf8');
const worker = fs.readFileSync('worker/admin-access.mjs', 'utf8');
const portal = fs.readFileSync('worker/portal.mjs', 'utf8');
for (const x of [
  'No recuerdo mi código: crear uno nuevo',
  'Crear mi código nuevo',
  'Nunca lo pongas por chat',
  'Tu contraseña actual',
  'Código nuevo de 8 números',
  'lexpuente-admin-code.js?v=20261224-codigo-fundadora-v13'
]) assert(html.includes(x), x);
for (const x of [
  "/api/portal/admin/code-reset",
  'Código nuevo creado y guardado',
  'exactamente 8 números'
]) assert(js.includes(x), x);
for (const x of [
  'portal_admin_codes',
  'verifyCurrentPassword',
  'canal-puente-founder-code:',
  'Contraseña actual incorrecta. No se ha cambiado tu código.'
]) assert(worker.includes(x), x);
assert(portal.includes("path==='admin/code-reset'"));
assert(!worker.includes('console.log(code'));
console.log('ok código fundadora nuevo seguro');
