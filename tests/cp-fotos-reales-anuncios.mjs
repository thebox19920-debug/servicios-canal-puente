import assert from 'node:assert/strict';
import {readFileSync, existsSync} from 'node:fs';
import {createHash} from 'node:crypto';
const pub=readFileSync(new URL('../web/publicaciones.html',import.meta.url),'utf8');

// Cada uno de los 22 anuncios de ejemplo lleva su propia foto real (Pexels), sin repetir ninguna.
const m=pub.match(/const fotos=\[([^\]]+)\]/);
assert.ok(m,'array de fotos por anuncio');
const fotos=[...m[1].matchAll(/'([^']+)'/g)].map(x=>x[1]);
assert.equal(fotos.length,22,'22 anuncios, 22 fotos');
assert.equal(new Set(fotos).size,22,'ninguna foto se repite entre anuncios');
const hashes=new Set();
for(const f of fotos){
  const path=new URL('../web'+f,import.meta.url);
  assert.ok(existsSync(path),'existe la foto '+f);
  const buf=readFileSync(path);
  assert.ok(buf.length>20000,'la foto pesa como foto real: '+f);
  assert.equal(buf[0],0xff,'JPEG 1 '+f); assert.equal(buf[1],0xd8,'JPEG 2 '+f);
  const h=createHash('md5').update(buf).digest('hex');
  assert.ok(!hashes.has(h),'foto duplicada: '+f); hashes.add(h);
  assert.ok(!f.includes('.webp'),'nada de fotos generadas en webp: '+f);
}
// Solicitudes = foto-sol-*, ofertas = foto-ofe-*, en el mismo orden que los anuncios (pares solicitud/oferta por servicio)
for(let i=0;i<22;i+=2){
  assert.ok(fotos[i].includes('foto-sol-'),'la solicitud lleva cara de persona: '+fotos[i]);
  assert.ok(fotos[i+1].includes('foto-ofe-'),'la oferta lleva profesional trabajando: '+fotos[i+1]);
}
// Ni en el feed real ni en la demo privada quedan fotos generadas por IA.
for(const g of ['cp-solicitud-','cp-oferta-','cp-servicio-','cp-sector-','cp-ciudad-plataforma']){
  assert.ok(!pub.includes(g),'Publicaciones ya no usa la foto generada '+g);
}
for(const f of ['foto-feed-sol-dental.jpg','foto-feed-ofe-dental.jpg','foto-feed-sol-derecho.jpg','foto-feed-ofe-derecho.jpg','foto-feed-sol-salud.jpg','foto-feed-ofe-salud.jpg']){
  assert.ok(pub.includes('/assets/anuncios/'+f),'feed real con foto real '+f);
  assert.ok(existsSync(new URL('../web/assets/anuncios/'+f,import.meta.url)),'existe '+f);
}
console.log('cp-fotos-reales-anuncios OK');
