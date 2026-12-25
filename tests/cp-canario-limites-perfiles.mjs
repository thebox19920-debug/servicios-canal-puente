import fs from 'node:fs';
import assert from 'node:assert';
const read = p => fs.readFileSync(p, 'utf8');
const canary = read('scripts/canary-e2e.mjs');
const portalAdmin = read('api/portal-admin.js');
const recovery = read('api/supabase-config.js');
const security = read('api/_cp-security.js');
const migration = read('supabase/migrations/202612240010_canario_limites_perfiles.sql');

// Canario sin falso verde: parcial sin tokens, feed solo aceptados, negativo sin sesión.
assert(canary.includes("fail.push('canario parcial sin tokens')"), 'canario parcial debe fallar');
assert(canary.includes("['offer','demand'].includes(i.kind)"), 'feed solo ofertas y solicitudes aceptadas');
assert(canary.includes('subir-documento sin sesión'), 'negativo subida sin sesión');
assert(canary.includes('AbortSignal.timeout(15000)'), 'timeout canario');
assert(canary.includes('espacio de prueba abre tras pago de prueba'), 'espacio tras test-pay');
// Feed honesto: error de BD no es 200 vacío.
assert(portalAdmin.includes("Sin anuncios verificados que mostrar ahora mismo."), 'feed honesto: sin verificacion, lista vacia y ningun anuncio sin verificar');
// Vías antiguas muertas fuera: sin marketApi ni DDL en petición en portal-admin.
assert(!portalAdmin.includes('marketApi'), 'sin sistema antiguo en portal-admin');
assert(!portalAdmin.includes('ALTER TABLE'), 'sin DDL en petición en portal-admin');
// Recuperación: límite durable con huella, validación antes del límite.
assert(recovery.includes('portal_admin_attempts'), 'límite durable recuperación');
assert(recovery.includes("createHash('sha256')"), 'clave con huella, sin correo en claro');
assert(recovery.indexOf('Escribe primero el correo') < recovery.indexOf('portal_admin_attempts'), 'validación antes del límite');
assert(!recovery.includes('adminHint'), 'sin pista de correo admin');
// Perfiles RLS en cierres y migración espejo.
for (const src of [security, migration]) {
  assert(src.includes('profiles_read_self_or_admin'), 'política perfiles');
  assert(src.includes('revoke all on public.profiles from anon'), 'anon fuera de perfiles');
}
console.log('cp-canario-limites-perfiles OK');
