import assert from 'node:assert/strict';
import {readFileSync, existsSync} from 'node:fs';
const r=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const pub=r('web/publicaciones.html');

// 1) SOLICITUD y OFERTA se distinguen en grande, con diseño distinto.
assert.ok(pub.includes('tipo-grande sol')&&pub.includes('tipo-grande ofe'),'bandas grandes SOLICITUD y OFERTA');
assert.ok(pub.includes('>SOLICITUD<span>')||pub.includes('SOLICITUD<span>'),'banda SOLICITUD en grande');
assert.ok(pub.includes('OFERTA<span>'),'banda OFERTA en grande');
assert.ok(pub.includes('La busca un Titular'),'la solicitud la busca un Titular');
assert.ok(pub.includes('La ofrece un Especialista'),'la oferta la ofrece un Especialista');
assert.ok(pub.includes('.tipo-grande.sol{')&&pub.includes('.tipo-grande.ofe{'),'diseños distintos por tipo');

// 2) Foto de SOLICITUD: la cara del Titular. Foto de OFERTA: el profesional trabajando.
for(const f of ['cp-solicitud-dental.webp','cp-solicitud-juridico.webp','cp-solicitud-salud.webp','cp-oferta-dental.webp','cp-oferta-juridico.webp','cp-oferta-salud.webp']){
  assert.ok(pub.includes('/assets/anuncios/'+f),'Publicaciones usa '+f);
  assert.ok(existsSync(new URL('../web/assets/anuncios/'+f,import.meta.url)),'existe el archivo '+f);
}
assert.ok(pub.includes('La cara de quien busca'),'pie de foto de solicitud: la cara');
assert.ok(pub.includes('El profesional, trabajando en su sitio'),'pie de foto de oferta: profesional trabajando');
assert.ok(!pub.includes('La foto de la persona se ve tras el pago'),'fuera el texto que escondía la cara');
assert.ok(!pub.includes('FOTO DEL SECTOR'),'fuera la marca de foto de sector vacía');

// 3) Nombre y contacto siguen protegidos; sin datos antes del pago.
assert.ok(pub.includes('Sin nombre ni contacto hasta el pago'),'nombre y contacto protegidos');

// 4) Nada de chat ni escribir mensajes antes de pagar.
assert.ok(!pub.includes('payDemo'),'fuera payDemo');
assert.ok(!pub.includes('chatinput')&&!pub.includes('sendChat'),'fuera el chat de ejemplo');
assert.ok(!pub.includes('Escribe un mensaje'),'ningún campo de mensaje antes de pagar');
assert.ok(pub.includes('Sin pago no hay match, ni chat, ni datos'),'el chat solo existe tras el pago');

// 5) El botón se entiende: «Solicitar match» y paso de pago en custodia en llano.
assert.ok(pub.includes('>Solicitar match</button>')||pub.includes('>Solicitar match<'),'botón Solicitar match');
assert.ok(!pub.includes('Solicitar match (ejemplo, sin pagar)'),'fuera el texto raro del botón');
assert.ok(!pub.includes('Ver el ejemplo (sin pagar nada)'),'fuera «ver el ejemplo sin pagar nada»');
assert.ok(pub.includes('El paso siguiente es el pago en custodia'),'el match lleva al pago en custodia');
assert.ok(pub.includes('pago de prueba separado, de un euro, que no se cobra'),'pago de prueba segregado dicho en llano');
assert.ok(pub.includes('EJEMPLO'),'los ejemplos siguen etiquetados EJEMPLO');

console.log('cp-publicaciones-solicitud-oferta OK');
