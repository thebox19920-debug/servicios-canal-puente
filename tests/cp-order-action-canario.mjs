import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const security = read('api/_cp-security.js');
const adminApi = read('api/portal-admin.js');
const app = read('web/assets/scp-supabase-app.js');
const borrador = read('web/assets/cp-admin-borrador-fichas.js');
const portal = read('web/assets/lexpuente-portal.js');
const titular = read('web/cuenta-titular.html');

// Ruta segura de acciones del expediente: la RPC antigua está revocada
assert.match(security, /marketPath === 'order-action'/);
assert.match(adminApi, /'order-cancel','order-action'/);
assert.match(app, /cpApiPost\('order-action'/);
assert.doesNotMatch(app, /update_service_order_status/);
assert.match(security, /Sin pago retenido en custodia no se puede avanzar/);
assert.match(security, /INCIDENCIA.*desde/s);

// Reenvío Titular conserva anuncio inicial; bloqueada sin reenvío
assert.match(app, /solicitud=servicio/);
assert.match(app, /Cuenta bloqueada por Administración/);
assert.match(app, /approval_status!=='SUSPENDED'/);

// Canarios decidibles aparte, sin contar como reales; etiqueta PRUEBA en anuncios
assert.match(app, /PRUEBA · NO ES PERSONA REAL/);
assert.match(app, /pending\.filter\(p=>!p\.is_canary\)\.length/);
assert.match(app, /owner_canary\?'🧪 PRUEBA/);
assert.match(app, /Actualizado a las/);

// Borrador no resucita y ficha Especialista queda limpia tras el alta
assert.match(borrador, /cpBorradorBorrado/);
assert.match(portal, /portal-invite'\)\.reset\(\)/);
assert.match(portal, /Ficha limpia para la siguiente alta/);

// Escudo de ejemplo etiquetado, cifras sin decidir
assert.match(titular, /EJEMPLO PARA PROBAR/);
assert.match(titular, /cifras de esta pantalla son de ejemplo, todavía sin decidir/);
console.log('cp-order-action-canario OK');
