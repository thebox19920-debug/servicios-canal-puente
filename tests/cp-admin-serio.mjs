import fs from 'node:fs';
import assert from 'node:assert';
const h=fs.readFileSync(new URL('../web/administracion.html',import.meta.url),'utf8');
const c=fs.readFileSync(new URL('../web/assets/cp-administracion-diseno.css',import.meta.url),'utf8');
const tit=fs.readFileSync(new URL('../web/assets/cp-alta-titular.js',import.meta.url),'utf8');
const portal=fs.readFileSync(new URL('../web/assets/lexpuente-portal.js',import.meta.url),'utf8');
// Titulo correcto: ella es administradora
assert(h.includes('<title>Administradora Canal Puente</title>'));
assert(h.includes('<h1>Administradora Canal Puente</h1>'));
assert(!h.includes('Administrador Canal Puente'));
// Logo verdadero Orbital III sin redibujar
assert(h.includes('canal-puente-logo-orbital-iii.svg'));
// Avisos por tipos y honestidad sobre lo que NO llega
for(const x of ['solicitudes de alta','anuncios pendientes','incidencias','expedientes parados','Qué NO llega aquí','notificaciones al móvil todavía no están conectadas','WhatsApp','se actualizan solos cada 30 segundos','Comprobar ahora']) assert(h.includes(x),x);
assert(!h.includes('Actualizar ahora'));
// Apartado 3 separado y en llano
assert(h.includes('Anuncios de Titulares y ofertas de Especialistas'));
assert(h.includes('Anuncios de Titulares:</strong> lo que una persona pide'));
assert(h.includes('Ofertas de Especialistas:</strong> el servicio que un profesional ofrece'));
// Sin dibujos infantiles en la pagina de administracion
for(const fuera of ['cp-puente-luz','cp-nav-icono','cp-alta-icono','cp-ficha-icono','🔔','🩺','🙋']) assert(!h.includes(fuera),fuera);
// Posiciones fijas: sin scroll automatico al cambiar de ficha y fila de botones fija
assert(!tit.includes('scrollIntoView'));
assert(!portal.includes("portal-invite').scrollIntoView"));
assert(c.includes('.cp-alta-botones{position:sticky'));
assert(c.includes('Rediseño serio'));
console.log('cp-admin-serio ok');
