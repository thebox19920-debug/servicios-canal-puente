import fs from 'node:fs';import assert from 'node:assert';
const h=fs.readFileSync(new URL('../web/administracion.html',import.meta.url),'utf8');
const c=fs.readFileSync(new URL('../web/assets/cp-administracion-diseno.css',import.meta.url),'utf8');
assert(h.includes('cp-administracion-diseno.css?v=20261224-centro-mando'));
assert(c.includes('body.lp-access-layout main'));
assert(c.includes('#002e2e')&&c.includes('#fff9e9')&&c.includes('#ffda8b'));
assert(c.includes('font-size:20px')&&c.includes('min-height:64px'));
assert(!c.includes('lex-organized-header')&&!c.toLowerCase().includes('carousel'));
console.log('cp-admin-diseno ok');

// sin exterior: solo botón administradora interior
for(const fuera of ['Iniciar sesión','Membresías','Publica el servicio que buscas','Publica los servicios que ofreces','lex-organized-header','lex-primary-nav','WhatsApp','lp-legal-footer']) assert(!h.includes(fuera), fuera);

for(const x of ['Administrador Canal Puente','Solicitudes','Anuncios y ofertas','Pruebas · no son personas reales','Tú no cuentas','El número 2 no eres tú','cp-ejemplos-solicitudes','cp-admin-ejemplos.js']) assert(h.includes(x),x);
const j=fs.readFileSync(new URL('../web/assets/cp-admin-ejemplos.js',import.meta.url),'utf8');
for(const x of ['PRUEBA · INVENTADO','Dar de alta','Denegar','Dar de baja','Bloquear','nadie real']) assert(j.includes(x),x);
for(const x of ['persistentes','Crear Usuario Titular ficticio','Publicaciones, conexiones y cobros']) assert(!h.includes(x),x);

// chispa: referencias visuales y alta primero en orden visual
for(const x of ['cp-puente-luz','cp-alta-icono','cp-nav-icono','🩺','🙋','📥','📣','👥','💰']) assert(h.includes(x),x);
assert(h.indexOf('id="dar-de-alta"')<h.indexOf('class="cp-admin-nav"'));
for(const x of ['#portal-admin{display:flex','#portal-admin>#dar-de-alta{order:1}','#portal-admin>#solicitudes{order:4}','#portal-admin>#scp-marketplace-admin{order:5}','cp-puente-luz']) assert(c.includes(x),x);
