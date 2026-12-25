import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const pub = read('web/publicaciones.html');
const css = read('web/assets/cp-cuenta.css');
const tit = read('web/cuenta-titular.html');
// Publicaciones: bloque tardío de letra grande (nada principal < 20px)
assert.ok(pub.includes('cp-letra-grande-1015'), 'Publicaciones con bloque de letra grande');
assert.ok(pub.includes('.tipo{font-size:20px!important}'), 'etiqueta SOLICITUD/OFERTA a 20px');
assert.ok(pub.includes('.desc,.meta,.details,.muted{font-size:20px!important}'), 'descripcion/precio/detalles/sector a 20px');
// Cuentas: botones de fondos y demas etiquetas a 20px en el CSS compartido
for (const sel of ['.fondos button{font-size:20px!important}', '.perfil-resumen span,.perfil-resumen li{font-size:20px!important}', '.identidad-protegida{font-size:20px!important}', '.precio-oferta .custodia{font-size:20px!important}', 'nav.menu button{font-size:21px!important}'])
  assert.ok(css.includes(sel), 'cp-cuenta.css sin ' + sel);
// Titular: sin parrafos en linea por debajo de 19px
assert.ok(!tit.includes('<p style="font-size:17px">') && !tit.includes('font-size:16px">🛡️ Chat vigilado'), 'titular sin parrafos pequenos en linea');
console.log('cp-letra-grande-1015 OK');
