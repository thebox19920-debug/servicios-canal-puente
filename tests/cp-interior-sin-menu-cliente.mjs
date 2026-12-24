import assert from 'node:assert';
import { readFileSync } from 'node:fs';
const read = p => readFileSync(new URL('../web/' + p, import.meta.url), 'utf8');

// 1) Dentro de Registro y de las cuentas NO sale la barra de menú pública
for (const f of ['registro.html', 'registrarme.html', 'mi-cuenta.html']) {
  const h = read(f);
  assert.ok(!h.includes('lex-primary-nav'), f + ': sin barra de menú pública');
  assert.ok(!h.includes('lex-organized-header'), f + ': sin cabezal público');
  assert.ok(h.includes('cp-interior-bar'), f + ': barra interior mínima con logo');
  assert.ok(h.includes('canal-puente-logo-orbital-iii.svg'), f + ': logo único');
}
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
assert.ok(read('cuenta-titular.html').includes('CUENTA DE CLIENTE'), 'Cliente: «CUENTA DE CLIENTE»');
assert.ok(!read('cuenta-titular-demo.html').includes('Cuenta titular'), 'Demo Cliente: sin «Cuenta titular»');
assert.ok(read('cuenta-titular-demo.html').includes('Cuenta de cliente'), 'Demo Cliente: «Cuenta de cliente»');
assert.ok(read('administracion.html').includes('Después, los clientes.'), 'Administración: «Después, los clientes»');
assert.ok(read('iniciar-sesion.html').includes('Cliente de prueba'), 'acceso ficticio de Cliente');
assert.ok(read('iniciar-sesion.html').includes('Especialista de prueba'), 'acceso ficticio de Especialista');
assert.ok(read('cuenta-titular.html').includes('Espacio compartido'), 'barriga Cliente: espacio compartido');
assert.ok(read('cuenta-especialista.html').includes('Espacio compartido'), 'barriga Especialista: espacio compartido');
console.log('cp-interior-sin-menu-cliente: todas las pruebas pasan');
