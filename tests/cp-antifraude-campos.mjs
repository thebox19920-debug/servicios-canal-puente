import assert from 'node:assert';
import { readFileSync } from 'node:fs';
const sandbox = {};
new Function('window', readFileSync(new URL('../web/assets/cp-registro-seguro.js', import.meta.url), 'utf8'))(sandbox);
const R = sandbox.CPRegistroSeguro;
const hoy = new Date('2026-12-24T12:00:00');
const foto = { size: 1000, type: 'image/jpeg' };
const bueno = { rol:'titular', nombre:'Ana', apellidos:'García López', fechaNacimiento:'1990-05-01',
  documentoId:'12345678Z', caducidadDocumento:'2030-01-01', correo:'ana@ejemplo.es', telefono:'612345678',
  direccion:'Calle Mayor 1, Barcelona', docAnverso:foto, docReverso:foto, selfieEnDirecto:true, aceptaNormas:true };
assert.equal(R.validar(bueno, hoy).ok, true, 'el registro correcto pasa');

// Pregunta literal de Aina: un dato con el formato de otro campo (o mal formado)
// en un campo -> aviso claro junto a ESE campo y no se avanza.
const casos = [
  // [campo, valor malo, qué debe decir el aviso]
  ['fechaNacimiento', '612345678', /fecha de nacimiento.*no es una fecha/i],   // el teléfono en la fecha
  ['fechaNacimiento', '1990-13-40', /fecha de nacimiento.*no es una fecha/i],  // fecha imposible
  ['fechaNacimiento', 'ana@ejemplo.es', /fecha de nacimiento.*no es una fecha/i], // el correo en la fecha
  ['fechaNacimiento', '2015-01-01', /mayor de edad/],                          // menor: fecha no plausible para registrarse
  ['telefono', '1990-05-01', /campo de teléfono.*teléfono español válido/],    // la fecha en el teléfono
  ['telefono', '61234', /campo de teléfono.*teléfono español válido/],         // teléfono corto
  ['telefono', 'abcdefghi', /campo de teléfono.*teléfono español válido/],     // letras en el teléfono
  ['correo', '612345678', /campo de correo electrónico.*correo electrónico válido/], // el teléfono en el correo
  ['correo', 'anaejemplo.es', /campo de correo electrónico.*correo electrónico válido/],
  ['correo', 'ana@ejemplo', /campo de correo electrónico.*correo electrónico válido/],
  ['documentoId', '612345678', /DNI \(8 números y letra\) o un NIE/],          // el teléfono como documento
  ['documentoId', '12345678A', /letra del DNI no coincide/],                   // letra inventada
  ['caducidadDocumento', '612345678', /caducidad del documento.*fecha de verdad/],
  ['caducidadDocumento', '2020-01-01', /caducado/],
  ['direccion', 'Calle', /dirección completa/],
  ['nombre', '', /Falta tu nombre/],
  ['apellidos', 'García', /dos apellidos/],
];
for (const [campo, malo, patron] of casos) {
  const r = R.validar({ ...bueno, [campo]: malo }, hoy);
  assert.equal(r.ok, false, campo + ' con «' + malo + '» no debe avanzar');
  assert.ok(r.erroresPorCampo[campo], 'el aviso debe ir ligado al campo ' + campo);
  assert.match(r.erroresPorCampo[campo].join(' '), patron, 'aviso claro en ' + campo);
  const otros = Object.keys(r.erroresPorCampo).filter(c => c !== campo);
  assert.deepEqual(otros, [], 'solo debe fallar ' + campo + ', no: ' + otros.join(','));
}

// El avance queda bloqueado: guardarPendiente devuelve ok=false con el campo señalado
const r2 = await R.guardarPendiente({ ...bueno, fechaNacimiento: '612345678' });
assert.equal(r2.ok, false);
assert.ok(r2.erroresPorCampo.fechaNacimiento, 'guardarPendiente señala el campo fechaNacimiento');

// La interfaz pinta el aviso junto al campo (no solo una lista general)
const js = readFileSync(new URL('../web/assets/cp-registro-seguro.js', import.meta.url), 'utf8');
assert.ok(js.includes('data-cp-error-campo'), 'la interfaz crea el aviso junto al campo');
assert.ok(js.includes('pintarErroresCampo'), 'la interfaz pinta errores por campo al enviar');
assert.ok(js.includes('No se puede avanzar: hay campos mal'), 'mensaje general de bloqueo');
console.log('cp-antifraude-campos: todas las pruebas pasan');
