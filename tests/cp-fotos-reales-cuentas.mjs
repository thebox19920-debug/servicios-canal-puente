import assert from 'node:assert/strict';
import {readFileSync, existsSync} from 'node:fs';
import {createHash} from 'node:crypto';

const leer=r=>readFileSync(new URL('../web/'+r,import.meta.url),'utf8');
const titular=leer('cuenta-titular.html');
const especialista=leer('cuenta-especialista.html');
const demo=leer('cuenta-titular-demo.html');
const persistencia=readFileSync(new URL('../web/assets/cp-persistencia.js',import.meta.url),'utf8');

// Fuera el collage generado con las mismas caras repetidas y la foto generada de la cita.
for(const [nombre,txt] of [['cuenta titular',titular],['cuenta especialista',especialista],['demo',demo],['persistencia',persistencia]]){
  for(const g of ['cp-demo-grupo','cp-demo-par','cp-foto-encuentro']){
    assert.ok(!txt.includes(g),nombre+' ya no usa la foto generada '+g);
  }
}
assert.ok(!existsSync(new URL('../web/cp-demo-grupo.jpg',import.meta.url)),'el collage generado ya no se sirve');
assert.ok(!existsSync(new URL('../web/cp-demo-par.jpg',import.meta.url)),'el collage de dos caras ya no se sirve');

// Fotos reales (Pexels), JPEG de verdad, cada una distinta.
const fotos=['foto-perfil-titular.jpg','foto-perfil-especialista.jpg','foto-especialista-chat.jpg','foto-cita-dental.jpg'];
const hashes=new Set();
for(const f of fotos){
  const path=new URL('../web/assets/cuentas/'+f,import.meta.url);
  assert.ok(existsSync(path),'existe la foto real '+f);
  const buf=readFileSync(path);
  assert.ok(buf.length>20000,'la foto pesa como foto real: '+f);
  assert.equal(buf[0],0xff,'JPEG 1 '+f); assert.equal(buf[1],0xd8,'JPEG 2 '+f);
  const h=createHash('md5').update(buf).digest('hex');
  assert.ok(!hashes.has(h),'foto duplicada: '+f); hashes.add(h);
}

// Cada sitio usa su foto: la titular la misma en su perfil y en sus anuncios (es ella),
// la especialista la suya, el especialista del chat otra y la cita la foto de la visita.
assert.ok(titular.includes('/assets/cuentas/foto-perfil-titular.jpg'),'perfil y anuncios de la titular con su foto real');
assert.ok(titular.includes('/assets/cuentas/foto-especialista-chat.jpg'),'el especialista del chat con su foto real');
assert.ok(titular.includes('/assets/cuentas/foto-cita-dental.jpg'),'la cita con foto real de la visita');
assert.ok(especialista.includes('/assets/cuentas/foto-perfil-especialista.jpg'),'perfil de la especialista con su foto real');
// Unificación (2026-12-31): la demo ya no es una página propia; lleva sola
// a la Cuenta Cliente oficial, donde vive la foto real de la titular.
assert.ok(demo.includes('url=cuenta-titular.html'),'la demo retirada redirige a la cuenta oficial');
assert.ok(persistencia.includes('/assets/cuentas/foto-perfil-titular.jpg'),'anuncios recreados con la foto real de la titular');
console.log('cp-fotos-reales-cuentas OK');
