import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const r=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');

// Orden de Aina (2026-12-24 13:19): sectores de arranque SOLO Odontología y Derecho.
// Medicina Privada no está en marcha en ningún sitio visible: como mucho, «Próximamente».

const pub=r('web/publicaciones.html');
assert.ok(!pub.includes("'Medicina Privada'"),'Publicaciones sin sector Medicina Privada en los datos');
assert.ok(!pub.includes('Fisioterapia')&&!pub.includes('Dermatología'),'Publicaciones sin anuncios de medicina');
assert.ok(pub.includes('Medicina Privada · Próximamente'),'Medicina Privada solo próximamente en el filtro');

const idx=r('web/index.html');
// El carrusel es intocable: solo se comprueba la tarjeta de áreas bajo el carrusel.
assert.ok(!idx.includes('Odontología y medicina privada'),'portada sin medicina privada como sector en marcha');
assert.ok(idx.includes('Medicina privada: próximamente'),'portada: medicina privada próximamente');

const adm=r('web/administracion.html');
assert.ok(!adm.includes('Odontología y medicina privada'),'Administración sin medicina privada como sector');

console.log('cp-sectores-arranque OK');
