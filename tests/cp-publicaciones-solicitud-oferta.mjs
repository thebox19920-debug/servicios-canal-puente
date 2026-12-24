import assert from 'node:assert/strict';
import {readFileSync, existsSync} from 'node:fs';
const r=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const pub=r('web/publicaciones.html');

// 1) Los anuncios hablan A LOS CLIENTES: nada de textos meta escritos para la fundadora.
for(const meta of ['La busca un Titular','La ofrece un Especialista','se ve la cara de la persona','Sin nombre ni contacto hasta el pago','La foto de la persona se ve tras el pago','Identidad protegida hasta el pago','tipo-grande','Esperando elegirse','Ya hicieron match','Aceptado en Administración','Anuncio de ejemplo','Anuncio de prueba']){
  assert.ok(!pub.includes(meta),'fuera el texto meta: '+meta);
}

// 2) Tipo solo como etiqueta pequeña y limpia.
assert.ok(pub.includes('class="tipo '),'etiqueta de tipo pequeña');
assert.ok(pub.includes("'Oferta':'Solicitud'")||pub.includes('Oferta</span>'),'etiqueta Oferta/Solicitud sin frases');

// 3) Foto grande REAL y distinta por anuncio: SOLICITUD = cara de quien busca; OFERTA = profesional trabajando.
const fotosReales=['foto-sol-ortodoncia.jpg','foto-ofe-ortodoncia.jpg','foto-sol-alquiler.jpg','foto-ofe-contratos-badalona.jpg','foto-sol-higiene.jpg','foto-ofe-higiene.jpg','foto-sol-herencias.jpg','foto-ofe-herencias.jpg','foto-sol-implantes.jpg','foto-ofe-implantes.jpg','foto-sol-blanqueamiento.jpg','foto-ofe-contratos-girona.jpg','foto-sol-despido.jpg','foto-ofe-endodoncia.jpg','foto-sol-protesis.jpg','foto-ofe-extranjeria.jpg'];
assert.equal(new Set(fotosReales).size,16,'las 16 fotos son distintas');
for(const f of fotosReales){
  assert.ok(pub.includes('/assets/anuncios/'+f),'Publicaciones usa la foto real '+f);
  assert.ok(existsSync(new URL('../web/assets/anuncios/'+f,import.meta.url)),'existe el archivo '+f);
}
for(const g of ['cp-solicitud-dental.webp','cp-oferta-dental.webp','cp-solicitud-juridico.webp','cp-oferta-juridico.webp','cp-solicitud-salud.webp','cp-oferta-salud.webp','cp-ciudad-plataforma.webp']){
  assert.ok(!pub.includes(g),'fuera la foto generada '+g);
}
assert.ok(pub.includes('Un profesional trabajando en su clínica o despacho'),'alt de oferta: profesional trabajando');
assert.ok(pub.includes('Una persona que busca un servicio'),'alt de solicitud: persona que busca');

// 4) La marca de ejemplo va solo en el título de la sección, no dentro de cada anuncio.
assert.ok(pub.includes('Ejemplos de anuncios'),'la sección se titula Ejemplos de anuncios');
assert.ok(!pub.includes('class=marca')&&!pub.includes('class="marca"'),'ninguna marca dentro de la foto de cada anuncio');
assert.ok(!pub.includes('>EJEMPLO<'),'ninguna pastilla EJEMPLO dentro de las tarjetas');

// 5) Un montón de anuncios ficticios completos y creíbles, hacia clientes.
const titulos=['Busco ortodoncia','Ortodoncia para adultos y jóvenes','Quiero revisar mi alquiler','Busco una limpieza dental','Consulta sobre una herencia','Segunda opinión sobre implantes','Busco blanqueamiento dental','Consulta sobre un despido','Endodoncia sin dolor','Trámites de extranjería'];
for(const t of titulos) assert.ok(pub.includes(t),'anuncio presente: '+t);
for(const campo of ['Ubicación','Disponibilidad','Idioma','Presencial']) assert.ok(pub.includes(campo),'campo de anuncio real: '+campo);
assert.ok(pub.includes('Precio cerrado: 60 €')&&pub.includes('Presupuesto: 150–300 €'),'precios y presupuestos de cliente en los anuncios');

// 6) Botón único «Solicitar match»; nada de chat ni mensajes antes de pagar.
assert.ok(pub.includes('>Solicitar match</button>'),'botón Solicitar match');
assert.ok(!pub.includes('Ver la oferta')&&!pub.includes('Ver la solicitud'),'un solo botón por anuncio');
assert.ok(!pub.includes('payDemo')&&!pub.includes('chatinput')&&!pub.includes('sendChat'),'fuera el chat de ejemplo');
assert.ok(!pub.includes('Escribe un mensaje'),'ningún campo de mensaje antes de pagar');
assert.ok(pub.includes('Antes de pagar no hay contacto ni mensajes entre vosotros'),'sin contacto antes de pagar, dicho en el paso de match');
assert.ok(pub.includes('El paso siguiente es el pago en custodia'),'el match lleva al pago en custodia');
assert.ok(pub.includes('pago de prueba de 1 € que no se cobra'),'pago de prueba segregado dicho en llano');

// 7) Sectores de arranque (orden de Aina 2026-12-24): SOLO Odontología y Derecho.
// Medicina Privada no es sector activo: fuera sus anuncios; solo «Próximamente» en el filtro.
for(const med of ["'Medicina Privada'",'Fisioterapia','Dermatología','Busco revisión de lunares','Busco fisioterapia para la espalda','Busco un chequeo general','Chequeo general con analítica','foto-sol-dermatologia.jpg','foto-ofe-medicina.jpg']){
  assert.ok(!pub.includes(med),'fuera medicina privada de los anuncios: '+med);
}
assert.ok(pub.includes('Medicina Privada · Próximamente'),'medicina privada solo como próximamente');
assert.ok(pub.includes("bySector('Odontología')+bySector('Derecho')"),'solo se pintan Odontología y Derecho');

console.log('cp-publicaciones-solicitud-oferta OK');
