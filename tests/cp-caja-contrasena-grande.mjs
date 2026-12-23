import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const root = new URL('..', import.meta.url).pathname;
const js = readFileSync(root + 'web/assets/lexpuente-admin-code.js', 'utf8');
// La caja no se encoge: bloque entero, sin flex que la aplaste junto al ojo.
assert(js.includes("wrap.style.cssText='display:block;width:100%'"));
assert(!js.includes("input.style.flex='1'"), 'sin flex que encoge la caja');
assert(js.includes('min-height:4.75rem;font-size:1.55rem'));
assert(js.includes("b.textContent='👁 Ver'"));
assert(js.includes('min-height:4.25rem;font-size:1.35rem'));
assert(readFileSync(root+'web/acceso-scp.html','utf8').includes("location.replace('/butaina/'"));
for (const page of ['web/butaina/index.html']) {
  const html = readFileSync(root + page, 'utf8');
  assert(html.includes('.cp-admin input{display:block;width:100%;min-height:4.75rem;font-size:1.55rem'), page);
  assert(html.includes('.cp-admin button{min-height:4.5rem;font-size:1.45rem'), page);
  assert(html.includes('caja-contrasena-grande-v11'), page);
}
console.log('cp-caja-contrasena-grande OK');
