import assert from 'node:assert';
import { readFileSync } from 'node:fs';
const sandbox = {};
new Function('window', readFileSync(new URL('../web/assets/cp-registro-seguro.js', import.meta.url), 'utf8'))(sandbox);
const R = sandbox.CPRegistroSeguro;
const hoy = new Date('2026-12-22T12:00:00');
const foto = { size: 1000, type: 'image/jpeg' };
const bueno = { rol:'titular', nombre:'Ana', apellidos:'García López', fechaNacimiento:'1990-05-01',
  documentoId:'12345678Z', caducidadDocumento:'2030-01-01', correo:'ana@ejemplo.es', telefono:'612345678',
  direccion:'Calle Mayor 1, Barcelona', docAnverso:foto, docReverso:foto, selfieEnDirecto:true, aceptaNormas:true };
// sin datos
assert.equal(R.validar({}, hoy).ok, false);
// bueno pasa validación (no verificación de identidad)
assert.equal(R.validar(bueno, hoy).ok, true, R.validar(bueno, hoy).errores.join('|'));
// letra DNI mala / NIE bueno
assert.equal(R.validarDocumentoId('12345678A').ok, false);
assert.equal(R.validarDocumentoId('X1234567L').ok, true);
// caducado, menor, nombre prueba, sin selfie, foto falsa tipo texto
assert.match(R.validar({...bueno, caducidadDocumento:'2020-01-01'}, hoy).errores.join(' '), /caducado/);
assert.match(R.validar({...bueno, fechaNacimiento:'2015-01-01'}, hoy).errores.join(' '), /mayor de edad/);
assert.match(R.validar({...bueno, nombre:'Prueba'}, hoy).errores.join(' '), /nombre real/);
assert.match(R.validar({...bueno, selfieEnDirecto:false}, hoy).errores.join(' '), /cámara en directo/);
assert.match(R.validar({...bueno, docAnverso:{size:10,type:'text/plain'}}, hoy).errores.join(' '), /JPG\/PNG o PDF/);
// especialista sanidad sin colegiación
const esp = {...bueno, rol:'especialista', sector:'sanidad', negocio:'Clínica Sol'};
assert.match(R.validar(esp, hoy).errores.join(' '), /colegio profesional/);
assert.equal(R.validar({...esp, colegio:'COEC', numeroColegiacion:'1234'}, hoy).ok, true);
// datos inventados con formato perfecto: pasan validación, quedan pendientes sin publicar
const r = await R.guardarPendiente(bueno);
assert.equal(r.ok, true); assert.equal(r.registro.estado, 'pendiente_revision');
assert.equal(r.registro.puedePublicar, false); assert.equal(r.registro.verificacionExterna, 'pendiente_proveedor');
assert.ok(!JSON.stringify(r.registro).includes('12345678Z'), 'DNI en claro');
console.log('cp-registro-seguro: todas las pruebas pasan');
