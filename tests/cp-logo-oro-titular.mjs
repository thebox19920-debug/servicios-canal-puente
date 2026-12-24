import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
// Logo único (orden de Aina 2026-12-24): solo existe el logo del inicio,
// canal-puente-logo-orbital-iii.svg. Fuera la variante dorada y el logo antiguo.
const titular = readFileSync(new URL('../web/registro.html', import.meta.url), 'utf8');
const portada = readFileSync(new URL('../web/index.html', import.meta.url), 'utf8');
const admin = readFileSync(new URL('../web/administracion.html', import.meta.url), 'utf8');
assert.match(titular, /canal-puente-logo-orbital-iii\.svg\?v=20261222-orbital-iii/);
assert.doesNotMatch(titular, /orbital-iii-oro/);
assert.doesNotMatch(portada, /orbital-iii-oro/);
assert.match(admin, /canal-puente-logo-orbital-iii\.svg/);
assert.doesNotMatch(admin, /orbital-iii-oro/);
function htmls(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap(e => {
    const p = dir + '/' + e.name;
    return e.isDirectory() ? htmls(p) : (e.name.endsWith('.html') ? [p] : []);
  });
}
const webDir = new URL('../web/', import.meta.url).pathname;
for (const f of htmls(webDir)) {
  const h = readFileSync(f, 'utf8');
  assert.ok(!h.includes('canal-puente-logo-orbital-iii-oro'), 'variante dorada en ' + f);
  assert.ok(!h.includes('scp-logo-profesor-final'), 'logo antiguo en ' + f);
}
console.log('cp-logo-oro-titular OK (logo único)');
