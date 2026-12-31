import assert from 'node:assert';
import { readFileSync } from 'node:fs';
const read = p => readFileSync(new URL('../web/' + p, import.meta.url), 'utf8');

// 1) Dentro de Registro y de las cuentas NO sale la barra de menú pública
for (const f of ['registro.html', 'registrarme.html']) {
  const h = read(f);
  assert.ok(!h.includes('lex-primary-nav'), f + ': sin barra de menú pública');
  assert.ok(!h.includes('lex-organized-header'), f + ': sin cabezal público');
  assert.ok(h.includes('cp-interior-bar'), f + ': barra interior mínima con logo');
  assert.ok(h.includes('canal-puente-logo-orbital-iii.svg'), f + ': logo único');
}
// Unificación (2026-12-31): mi-cuenta.html ya no es una página propia;
// lleva sola a la única Cuenta Cliente oficial.
assert.ok(read('mi-cuenta.html').includes('url=cuenta-titular.html'), 'mi-cuenta: redirige a la cuenta oficial');
for (const f of ['cuenta-titular.html', 'cuenta-titular-demo.html', 'cuenta-especialista.html']) {
  const h = read(f);
  assert.ok(!h.includes('lex-primary-nav'), f + ': sin barra de menú pública');
  assert.ok(!h.includes('lex-organized-header'), f + ': sin cabezal público');
}

// 2) «Titular» pasa a «Cliente» en los textos visibles de la interfaz
for (const f of ['registro.html', 'registrarme.html', 'cuenta-titular.html', 'cuenta-titular-demo.html',
  'cuenta-especialista.html', 'mi-cuenta.html', 'publicaciones.html', 'iniciar-sesion.html', 'administracion.html']) {
  const h = read(f);
  assert.ok(!/Titular/.test(h), f + ': sin «Titular» visible');
}
assert.ok(!read('administracion.html').includes('los titulares'), 'Administración: sin «los titulares» en minúscula');
// Restos en minúscula en la prosa visible de las cuentas de ejemplo (tramo 2026-12-24 16:15):
// solo se cambia la prosa; las claves de datos (titular:), ids, archivos y ?tipo=titular se quedan.
assert.ok(!/el titular|del titular|un titular|El titular/.test(read('cuenta-especialista.html')), 'Especialista: sin «titular» en la prosa visible');
assert.ok(read('cuenta-especialista.html').includes('decide el cliente, que es quien paga'), 'Especialista: «decide el cliente»');
assert.ok(read('cuenta-especialista.html').includes('El cliente paga en custodia'), 'Especialista: «El cliente paga en custodia»');
assert.ok(!read('cuenta-titular.html').includes('CUENTA TITULAR'), 'Cliente: sin «CUENTA TITULAR»');
assert.ok(read('cuenta-titular.html').includes('Cuenta Cliente'), 'Cliente: «Cuenta Cliente»');
assert.ok(!read('cuenta-titular-demo.html').includes('Cuenta titular'), 'Demo Cliente: sin «Cuenta titular»');
assert.ok(read('cuenta-titular-demo.html').includes('url=cuenta-titular.html'), 'Demo Cliente: redirige a la cuenta oficial');
assert.ok(read('administracion.html').includes('Después, los clientes.'), 'Administración: «Después, los clientes»');
// Restos en el código que pinta Administración y en el recorrido (tramo 2026-12-24 18:15):
// etiquetas y frases visibles que genera el JS, no solo el HTML fijo.
const appJs = read('assets/scp-supabase-app.js');
assert.ok(!appJs.includes('FICHA TITULAR'), 'JS Administración: sin «FICHA TITULAR»');
assert.ok(appJs.includes('FICHA CLIENTE'), 'JS Administración: «FICHA CLIENTE»');
assert.ok(!appJs.includes('anuncios de titulares'), 'JS Administración: sin «anuncios de titulares»');
assert.ok(appJs.includes('anuncios de clientes'), 'JS Administración: «anuncios de clientes»');
const marketJs = read('assets/scp-marketplace.js');
assert.ok(!marketJs.includes('SELECCIONADA POR TITULAR'), 'JS cola: sin «SELECCIONADA POR TITULAR»');
assert.ok(marketJs.includes('SELECCIONADA POR CLIENTE'), 'JS cola: «SELECCIONADA POR CLIENTE»');
const recorrido = read('recorrido-canal.html');
assert.ok(!recorrido.includes('Cuenta titular'), 'Recorrido: sin «Cuenta titular»');
assert.ok(!recorrido.includes('confirmación del titular'), 'Recorrido: sin «confirmación del titular»');
assert.ok(recorrido.includes('confirmación del cliente'), 'Recorrido: «confirmación del cliente»');
assert.ok(read('iniciar-sesion.html').includes('Cliente de prueba'), 'acceso ficticio de Cliente');
assert.ok(read('iniciar-sesion.html').includes('Especialista de prueba'), 'acceso ficticio de Especialista');
assert.ok(read('cuenta-titular.html').includes('Espacio compartido'), 'barriga Cliente: espacio compartido');
assert.ok(read('cuenta-especialista.html').includes('Espacio compartido'), 'barriga Especialista: espacio compartido');
console.log('cp-interior-sin-menu-cliente: todas las pruebas pasan');
