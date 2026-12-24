import fs from 'node:fs';import assert from 'node:assert';
const h=fs.readFileSync(new URL('../web/administracion.html',import.meta.url),'utf8');
const c=fs.readFileSync(new URL('../web/assets/cp-administracion-diseno.css',import.meta.url),'utf8');
assert(h.includes('cp-administracion-diseno.css?v=20261224-serio'));
assert(c.includes('body.lp-access-layout main'));
assert(c.includes('#002e2e')&&c.includes('#fff9e9')&&c.includes('#ffda8b'));
assert(c.includes('font-size:20px')&&c.includes('min-height:64px'));
assert(!c.includes('lex-organized-header')&&!c.toLowerCase().includes('carousel'));
console.log('cp-admin-diseno ok');

// sin exterior: solo botón administradora interior
for(const fuera of ['Iniciar sesión','Membresías','Publica el servicio que buscas','Publica los servicios que ofreces','lex-organized-header','lex-primary-nav','wa.me','api.whatsapp.com','lp-legal-footer']) assert(!h.includes(fuera), fuera);

for(const x of ['Administradora Canal Puente','Solicitudes','Anuncios y ofertas','Pruebas · no son personas reales','Tú no cuentas','Solo cuenta quien pulsó','cp-ejemplos-solicitudes','cp-admin-ejemplos.js']) assert(h.includes(x),x);
const j=fs.readFileSync(new URL('../web/assets/cp-admin-ejemplos.js',import.meta.url),'utf8');
for(const x of ['PRUEBA · INVENTADO','Dar de alta','Denegar','Dar de baja','Bloquear','nadie real']) assert(j.includes(x),x);
for(const x of ['persistentes','Crear Usuario Titular ficticio','Publicaciones, conexiones y cobros']) assert(!h.includes(x),x);

// diseno serio (nota de Aina 2026-12-24): sin dibujos infantiles, avisos por tipos y alta primero
for(const x of ['cp-aviso-linea','Comprobar ahora','Administradora Canal Puente','Anuncios de Titulares y ofertas de Especialistas']) assert(h.includes(x),x);
for(const fuera of ['cp-puente-luz','cp-nav-icono','cp-alta-icono','🔔']) assert(!h.includes(fuera), fuera);
assert(h.indexOf('id="cp-admin-aviso"')<h.indexOf('id="dar-de-alta"'));
for(const x of ['.cp-aviso','.cp-contador','.cp-ficha-cabecera','.cp-aviso-tipos']) assert(c.includes(x),x);
