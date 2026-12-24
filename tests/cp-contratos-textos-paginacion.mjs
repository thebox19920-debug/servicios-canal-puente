import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const exp = read('web/assets/lexpuente-document-export.js');
const admin = read('web/administracion.html');
const sanidad = read('web/areas/sanidad.html');
const security = read('api/_cp-security.js');
const feed = read('api/portal-admin.js');
const app = read('web/assets/scp-supabase-app.js');
// Contratos: única fuente Canal Puente, borrador descargable sin nombre viejo ni comisión
assert.match(exp, /signingDocument/);
assert.doesNotMatch(exp, /Descarga de contrato pausada|contract-packs/);
assert.match(admin, /Descargar contrato borrador Canal Puente/);
assert.match(admin, /cp-contratos-fuente/);
// Textos sanidad/áreas honestos
assert.doesNotMatch(sanidad, /Solicitar con pago protegido/);
assert.doesNotMatch(sanidad, /perfiles verificados/);
assert.match(sanidad, /Precios orientativos en revisión/);
assert.match(sanidad, /custodia aún no activa/);
// Paginación techo 500 en Administración
assert.match(security, /LIMIT 501 OFFSET \?/);
assert.match(security, /truncated/);
assert.match(app, /admin\/data\?page=/);
// Fugas: sector lista cerrada + feed filtra sector + tablas antiguas cerradas
assert.match(security, /Sector no válido/);
assert.match(security, /portal_admin_attempts/);
assert.match(feed, /contactoEnTexto\(o\.sector/);
// Cuenta real: anuncio elegido no se pierde + secciones
assert.match(app, /cp-anuncio-elegido/);
assert.match(app, /Anuncio que elegiste en Publicaciones/);
assert.match(app, /cp-cuenta-secciones/);
console.log('cp-contratos-textos-paginacion OK');
