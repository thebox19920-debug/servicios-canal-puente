import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const r=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const tit=r('web/cuenta-titular.html'),esp=r('web/cuenta-especialista.html'),pub=r('web/publicaciones.html'),css=r('web/assets/cp-cuenta.css'),js=r('web/assets/cp-cuenta.js');
// Norma de Aina (2026-12-31): el Método se aplica en la app, no se explica al
// cliente. Los bloques «Tu camino, paso a paso» y «Cómo funciona el match en
// cinco pasos» están retirados de la Cuenta Cliente.
assert.ok(!tit.includes('<h2>Tu camino, paso a paso</h2>')&&!tit.includes('<h2>Cómo funciona el match en cinco pasos</h2>')&&!tit.includes('aria-label="Empieza aquí"')&&!tit.includes('aria-label="Tu circuito, en orden"'),'Cliente: sin discursos del Método al cliente');
assert.ok(tit.includes('sin nombre ni clínica hasta el pago'));
assert.ok(esp.includes('Tu identidad sigue protegida'));
assert.ok(css.includes('.ruta-principal')&&css.includes('@media(max-width:900px)'));
assert.ok(js.includes('[data-ruta-panel]'));
assert.ok(!pub.includes('Sin nombre ni contacto hasta el pago')&&!pub.includes('se ve la cara')&&pub.includes('Solicitar match'),'Publicaciones: anuncios hacia clientes, sin textos meta, con botón Solicitar match');
assert.ok(!tit.includes('ISABEL SOLER')&&tit.includes('Aún no están conectados'));
console.log('circuito claro ok');
