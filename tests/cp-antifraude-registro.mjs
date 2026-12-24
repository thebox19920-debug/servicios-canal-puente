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
const E = d => R.validar(d, hoy).errores.join(' ');

// a) Campo obligatorio vacío: para y nombra el campo que falta
assert.match(E({...bueno, nombre:''}), /Falta tu nombre/);
assert.match(E({...bueno, correo:''}), /correo electrónico válido/);
assert.match(E({...bueno, docAnverso:null}), /Falta la foto o PDF del anverso/);
assert.match(E({...bueno, selfieEnDirecto:false}), /cámara en directo/);
assert.match(E({...bueno, aceptaNormas:false}), /Acepta las normas/);

// b) Documento caducado: para
assert.match(E({...bueno, caducidadDocumento:'2020-01-01'}), /caducado/);

// e) Formato inválido inventado: correo y DNI mal formados paran
assert.match(E({...bueno, correo:'ana@ejemplo'}), /correo electrónico válido/);
assert.match(E({...bueno, correo:'anaejemplo.es'}), /correo electrónico válido/);
assert.match(E({...bueno, documentoId:'12345678A'}), /letra del DNI no coincide/);
assert.match(E({...bueno, documentoId:'1234'}), /DNI \(8 números y letra\) o un NIE/);
assert.match(E({...bueno, telefono:'12345'}), /teléfono español válido/);

// c) Foto de una taza u objeto sin letras (vertical, sin forma de tarjeta): para sin avanzar
const metaTaza = { type:'image/jpeg', width:900, height:1200, varianza:900, detalle:0.03, huella:'taza-1' };
const metaTaza2 = { type:'image/jpeg', width:900, height:1200, varianza:850, detalle:0.028, huella:'taza-2' };
assert.match(R.evaluarDocumentos(metaTaza, metaTaza2).join(' '), /tarjeta apaisada/);
assert.equal(R.validar({...bueno, docAnversoMeta:metaTaza, docReversoMeta:metaTaza2}, hoy).ok, false);

// d) Foto sin documento (casa/mesa sin texto: paisaje grande y casi sin detalle de letras): para
const metaMesa = { type:'image/jpeg', width:1600, height:1200, varianza:300, detalle:0.004, huella:'mesa-1' };
const metaMesa2 = { type:'image/jpeg', width:1600, height:1200, varianza:280, detalle:0.003, huella:'mesa-2' };
assert.match(R.evaluarDocumentos(metaMesa, metaMesa2).join(' '), /no se ven las letras y datos de una tarjeta/);
assert.equal(R.validar({...bueno, docAnversoMeta:metaMesa, docReversoMeta:metaMesa2}, hoy).ok, false);

// Extras: misma foto en las dos caras para; foto en blanco para; foto diminuta para
const metaTarjeta = { type:'image/jpeg', width:1200, height:760, varianza:1500, detalle:0.05, huella:'misma' };
assert.match(R.evaluarDocumentos(metaTarjeta, {...metaTarjeta}).join(' '), /misma foto como anverso y reverso/);
assert.match(R.evaluarDocumento({ type:'image/jpeg', width:1200, height:760, varianza:40, detalle:0.05 }, 'anverso').join(' '), /en blanco o sin detalle/);
assert.match(R.evaluarDocumento({ type:'image/jpeg', width:320, height:200, varianza:1500, detalle:0.05 }, 'anverso').join(' '), /demasiado pequeña/);

// Lo válido pasa la criba pero NUNCA queda verificado ni puede publicar: pendiente de Administración
const r = await R.guardarPendiente({...bueno});
assert.equal(r.ok, true);
assert.equal(r.registro.estado, 'pendiente_revision');
assert.equal(r.registro.puedePublicar, false);
assert.equal(r.registro.verificacionExterna, 'pendiente_proveedor');
console.log('cp-antifraude-registro: todas las pruebas pasan');
