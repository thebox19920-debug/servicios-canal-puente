import fs from 'node:fs';
import assert from 'node:assert';
const read = p => fs.readFileSync(p, 'utf8');
const stats = read('worker/statistics.mjs');
const recovery = read('api/supabase-config.js');
const login = read('web/iniciar-sesion.html');

// Visitas firmadas: la cookie lp_visitor lleva firma HMAC y recordStatsView
// solo acepta cookies firmadas; sin firma no cuenta.
assert(stats.includes('statsSignedToken'), 'verificación de firma de visita');
assert(stats.includes("'visitor-token:'+"), 'firma ligada al token de visitante');
assert(stats.includes('lp_visitor=\'+token+\'.\'+firma'), 'cookie emitida con firma');
assert(stats.includes('const token=await statsSignedToken'), 'recordStatsView exige firma');
// Consentimiento con límite durable por IP con huella.
assert(stats.includes('statsConsentLimited'), 'límite de consentimiento');
assert(stats.includes('portal_admin_attempts'), 'límite durable consentimiento');
assert(stats.includes("digest('SHA-256'"), 'IP solo como huella');
// Recuperación general por servidor: genérica, con límite durable y por IP,
// sin revelar si el correo existe, y el formulario ya no llama directo a Supabase.
assert(recovery.includes('generalRecovery'), 'recuperación general en servidor');
assert(recovery.includes("cpRecovery==='general'"), 'ruta general conectada');
assert(recovery.includes('general-recovery-ip:'), 'límite por IP recuperación general');
assert(recovery.includes('Si ese correo tiene cuenta Canal Puente'), 'respuesta genérica sin enumeración');
assert(login.includes('cpRecovery=general'), 'formulario usa servidor');
assert(!login.includes('resetPasswordForEmail'), 'formulario sin llamada directa');
// Cifras sin ok: planes no se pueden activar sin aprobación expresa de precios,
// tienda sin importes en tarjetas y pagar se titula demostración Sandbox.
const memberships = read('worker/memberships.mjs');
assert(memberships.includes("SCP_PRICES_APPROVED==='true'"), 'planes bloqueados sin ok de precios');
const tienda = read('web/tienda.html');
assert(!/\d[\d\.\,]*\s*€/.test(tienda), 'tienda sin importes sin cerrar');
assert(tienda.includes('Precio por cerrar'), 'tienda: precio por cerrar');
const pagar = read('web/pagar.html');
assert(pagar.includes('Demostración de pago (Sandbox)'), 'pagar titulado demostración');
const especialista = read('web/cuenta-especialista.html');
assert(especialista.includes('Caja de ejemplo, sin dinero real'), 'caja especialista honesta');
const titular = read('web/cuenta-titular.html');
assert(!titular.includes('Devolución del 100 % si algo sale mal'), 'sin titular de devolución garantizada');
console.log('cp-limites-visitas-recuperacion OK');
