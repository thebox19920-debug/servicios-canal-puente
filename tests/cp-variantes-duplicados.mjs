import assert from 'node:assert';import fs from 'node:fs';
const pub=fs.readFileSync('web/publicaciones.html','utf8');
// Fotos reales de banco de imagenes: una distinta por anuncio y mapas de reserva reales
for(const x of ['fotoSolicitud','fotoOferta','foto-feed-sol-dental.jpg','foto-feed-ofe-dental.jpg','foto-feed-sol-derecho.jpg','foto-feed-ofe-derecho.jpg','fotoDeTipo','fotoReal(a.kind,a.sector'])
  assert(pub.includes(x),x);
for(const g of ['cp-solicitud-','cp-oferta-','cp-servicio-','cp-sector-','cp-ciudad-plataforma'])
  assert(!pub.includes(g),'fuera foto generada '+g);
// Sin plazo de revision de 48 horas laborables en ningun JS.
// Registro: el plazo pasa a ser «máximo de 12 horas» (orden de Aina, 2026-12-24).
const regJsDup=fs.readFileSync('web/assets/lexpuente-registration.js','utf8');
assert(!regJsDup.includes('48 horas laborables'),'registro: 48 horas laborables');
assert(regJsDup.includes('máximo de 12 horas'),'registro: falta el plazo de 12 horas');
const portalJsDup=fs.readFileSync('web/assets/lexpuente-portal.js','utf8');
assert(!portalJsDup.includes('48 horas laborables'),'portal: 48 horas laborables');
assert(portalJsDup.includes('sin plazo prometido')||portalJsDup.includes('no tiene plazo prometido'),'portal: frase de plazo');
// Duplicados por directorio fuera y redirects a la pagina unica
const cfg=JSON.parse(fs.readFileSync('vercel.json','utf8'));
const red=cfg.redirects.map(r=>r.source+'->'+r.destination);
for(const x of ['/agenda/->/agenda.html','/tienda/->/tienda.html','/areas/comunica/->/comunica.html','/servicios/analisis-documental/->/servicios/analisis-documental.html','/servicios_catalogo_anterior/->/areas-de-actividad.html','/comprobar-version.html->/','/comprobar-version/->/'])
  assert(red.includes(x),x);
for(const d of ['web/agenda/index.html','web/tienda/index.html','web/areas/comunica/index.html','web/servicios/index.html','web/comprobar-version.html','web/comprobar-version/index.html','web/servicios_catalogo_anterior/index.html'])
  assert(!fs.existsSync(d),d);
assert(fs.existsSync('web/index.html'));assert(fs.existsSync('web/butaina/index.html'));
// Agenda antigua sin promesas ni recogida de datos
const ag=fs.readFileSync('web/agenda.html','utf8');
for(const x of ['Reservar esta hora','lex-sms-optin','lex-sms-number','lexpuente-agenda.js','Elige una hora disponible'])assert(!ag.includes(x),x);
assert(ag.includes('Las reservas online todavía no están abiertas'));
// Planes sin prometer lo no conectado
const pl=fs.readFileSync('web/planes.html','utf8');
assert(!pl.includes('lexpuente-memberships.js'));
assert(pl.includes('Todavía no se puede contratar'));
assert(pl.indexOf('Todavía no hay suscripciones conectadas')<pl.indexOf('la renovación será automática'));
// Anuncio elegido que no se pierde
const app=fs.readFileSync('web/assets/scp-supabase-app.js','utf8');
assert(app.includes("localStorage.setItem('cp-anuncio-elegido'"));
assert(app.includes("localStorage.removeItem('cp-anuncio-elegido')"));
const mk=fs.readFileSync('web/assets/scp-marketplace.js','utf8');
assert(mk.includes("?anuncio='+encodeURIComponent(item.id)"));
const login=fs.readFileSync('web/iniciar-sesion.html','utf8');
assert(login.includes('cpDestinoCuenta')&&login.includes("localStorage.setItem('cp-anuncio-elegido'"));
console.log('cp-variantes-duplicados ok');
