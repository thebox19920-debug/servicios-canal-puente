// Tramo 2026-12-27 21:45 — botones de sección de las cuentas de ejemplo.
// Aina y la comprobación en vivo: los botones solo cambiaban el resaltado y
// ninguna sección se desplegaba. Causa: en cp-cuenta.css faltaba la llave de
// cierre de «section.panel», y esa falta se tragaba la regla
// «section.panel.activo{display:block}» (y la de «.ruta-principal h2»).
// Esta prueba vigila que no vuelva a pasar.
import { readFileSync } from 'node:fs';
let ok = 0, total = 0;
const css = readFileSync('web/assets/cp-cuenta.css', 'utf8');
const sinComentarios = css.replace(/\/\*[\s\S]*?\*\//g, '');

total++;
if (sinComentarios.split('{').length - 1 === sinComentarios.split('}').length - 1) {
  ok++; console.log('OK cp-cuenta.css: llaves equilibradas');
} else console.log('FALLO cp-cuenta.css: llaves desequilibradas');

total++;
if (/section\.panel\{[^}]*display:none[^}]*\}/.test(css) && css.includes('section.panel.activo{display:block}')) {
  ok++; console.log('OK panel: oculto por defecto y visible con .activo');
} else console.log('FALLO panel: falta la regla de panel activo');

total++;
if (/\.ruta-principal\{[^}]*\}/.test(css) && /\.ruta-principal h2\{/.test(css)) {
  ok++; console.log('OK ruta-principal: regla cerrada y su h2 presente');
} else console.log('FALLO ruta-principal: regla sin cerrar');

for (const f of ['web/cuenta-titular.html', 'web/cuenta-especialista.html']) {
  const src = readFileSync(f, 'utf8');
  const botones = [...src.matchAll(/data-panel="([^"]+)"/g)].map(m => m[1]);
  const unicos = [...new Set(botones)];
  const faltan = unicos.filter(id => !src.includes(`<section class="panel`) || !new RegExp(`<section class="panel[^"]*" id="${id}"`).test(src));
  total++;
  if (faltan.length === 0) { ok++; console.log(`OK ${f}: cada botón tiene su panel (${unicos.join(', ')})`); }
  else console.log(`FALLO ${f}: botones sin panel: ${faltan.join(', ')}`);
}

console.log(`${ok}/${total}`);
process.exit(ok === total ? 0 : 1);
