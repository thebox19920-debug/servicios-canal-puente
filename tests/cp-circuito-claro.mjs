import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const r=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const tit=r('web/cuenta-titular.html'),esp=r('web/cuenta-especialista.html'),pub=r('web/publicaciones.html'),css=r('web/assets/cp-cuenta.css'),js=r('web/assets/cp-cuenta.js');
for(const x of [tit,esp]){assert.ok(x.includes('EMPIEZA AQUÍ')&&x.includes('Tu camino, paso a paso'));assert.ok(x.includes('Administración acepta o rechaza'));assert.ok(x.includes('custodia real aún no están conectadas'));}
assert.ok(tit.includes('Sin nombre ni clínica antes de pagar'));
assert.ok(esp.includes('Tu identidad sigue protegida'));
assert.ok(css.includes('.ruta-principal')&&css.includes('@media(max-width:900px)'));
assert.ok(js.includes('[data-ruta-panel]'));
assert.ok(pub.includes('Sin nombre ni contacto hasta el pago')&&pub.includes('se ve la cara'),'Publicaciones: cara visible, nombre y contacto protegidos hasta el pago');
assert.ok(!tit.includes('ISABEL SOLER')&&tit.includes('Aún no están conectados'));
console.log('circuito claro ok');
