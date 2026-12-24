import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const portal = read('api/portal/[...path].js');
const adminApi = read('api/portal-admin.js');
const security = read('api/_cp-security.js');
const login = read('web/iniciar-sesion.html');
const recuperar = read('web/recuperar.html');
const admin = read('web/administracion.html');
const portalUi = read('web/assets/lexpuente-portal.js');
const app = read('web/assets/scp-supabase-app.js');
const pub = read('web/publicaciones.html');
const luminoso = read('web/assets/cp-luminoso.css');

// Rutas antiguas cerradas con lista cerrada
assert.match(portal, /Lista cerrada/);
assert.match(portal, /Ruta antigua cerrada/);
// Feed público sin descripción y con escaneo de contacto
assert.doesNotMatch(adminApi, /details: r\.description|details: o\.description/);
assert.match(adminApi, /contactoEnTexto/);
assert.match(adminApi, /owner_status !== 'APPROVED'/);
// Alta directa Especialista en fuente única, sin número completo
assert.match(adminApi, /admin\/direct-especialista/);
assert.match(adminApi, /identityLast4/);
assert.match(adminApi, /redirect_to: 'https:\/\/servicios-canal-puente-pi\.vercel\.app\/recuperar\.html'/);
assert.match(portalUi, /admin\/direct-especialista/);
assert.doesNotMatch(portalUi, /api\('admin\/collaborators'/);
assert.doesNotMatch(portalUi, /api\('admin\/activate'/);
// Sintaxis del portal arreglada (rompía todo el script)
assert.match(portalUi, /select\.append\(o\);l\.append\(select\)/);
// Archivo antiguo honesto, sin romper Administración
assert.match(portalUi, /Archivo anterior cerrado/);
// Recuperación Titular/Especialista completa y en español
assert.match(login, /He olvidado mi contraseña/);
assert.match(login, /cpRecovery=general/); // recuperación general vía servidor con límite (sustituye la llamada directa)
assert.match(read('api/supabase-config.js'), /recuperar\.html/); // destino del enlace: ahora lo fija el servidor
assert.match(recuperar, /Pon tu contraseña nueva/);
assert.match(recuperar, /Ver mis contraseñas/);
assert.match(recuperar, /updateUser/);
// Rol comprobado tras login real
assert.match(login, /Rol comprobado en servidor/);
assert.match(login, /Tu cuenta es de /);
// Script muerto de recuperación admin fuera
assert.doesNotMatch(admin, /cp-recuperacion-admin\.js/);
// Servidor: tablas antiguas cerradas, trigger anti-contacto, apply solo admin
assert.match(security, /portal_admin_codes/);
assert.match(security, /enable row level security/);
assert.match(security, /cp_block_contact_in_listing/);
assert.match(security, /security\/apply.*ok: true/s); // aplicar cierres no bloquea al registro normal
assert.match(security, /owner_canary/);
// Administración: canario fuera de avisos reales, refresco sin vaciar ni solapar
assert.match(app, /!p\.is_canary/);
assert.match(app, /PRUEBA CANARIO · NO ES PERSONA REAL/);
assert.match(app, /cpRenderAdminEnCurso/);
// Publicaciones: match con anuncio y error visible
assert.match(pub, /mi-cuenta\.html\?anuncio=/);
assert.match(pub, /Anuncios reales no cargaron/);
// Contraste luminoso
assert.match(luminoso, /body\.cp-luminoso dialog/);
assert.match(luminoso, /\.status\{color:#005c33/);
console.log('cp-recorrido-recuperacion-admin OK');
