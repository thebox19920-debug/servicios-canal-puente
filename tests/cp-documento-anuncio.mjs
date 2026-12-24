import assert from 'node:assert';
import { readFileSync } from 'node:fs';
const load = f => { const s = {}; new Function('window', readFileSync(new URL(f, import.meta.url), 'utf8'))(s); return s; };
const R = load('../web/assets/cp-registro-seguro.js').CPRegistroSeguro;
const A = load('../web/assets/cp-anuncios-seguros.js').CPAnunciosSeguros;
// Foto cualquiera de casa (vertical/cuadrada) no parece DNI: para
assert.match(R.evaluarDocumento({width:1080,height:1350,type:'image/jpeg',varianza:900},'anverso').join(' '), /no parece el anverso/);
assert.match(R.evaluarDocumento({width:800,height:800,type:'image/jpeg',varianza:900},'reverso').join(' '), /tarjeta apaisada/);
// Foto pequeña o en blanco: para
assert.match(R.evaluarDocumento({width:320,height:200,type:'image/jpeg',varianza:900},'anverso').join(' '), /demasiado pequeña/);
assert.match(R.evaluarDocumento({width:1600,height:1000,type:'image/jpeg',varianza:10},'anverso').join(' '), /en blanco/);
// Misma foto anverso y reverso: para
const meta = {width:1600,height:1010,type:'image/jpeg',varianza:900,detalle:0.12,huella:'abc'};
// Foto apaisada de una mesa/casa sin letras de tarjeta: para
assert.match(R.evaluarDocumento({...meta,detalle:0.002},'anverso').join(' '), /mesa o de casa no vale/);
assert.match(R.evaluarDocumentos(meta, {...meta}).join(' '), /misma foto/);
// Tarjeta apaisada legible distinta: pasa heurística (NO queda verificada)
assert.deepEqual(R.evaluarDocumentos(meta, {...meta, huella:'xyz'}), []);
// validar con meta mala para aunque el resto esté bien
const hoy = new Date('2026-12-22T12:00:00');
const foto = {size:1000,type:'image/jpeg'};
const bueno = {rol:'titular',nombre:'Ana',apellidos:'García López',fechaNacimiento:'1990-05-01',documentoId:'12345678Z',caducidadDocumento:'2030-01-01',correo:'ana@ejemplo.es',telefono:'612345678',direccion:'Calle Mayor 1, Barcelona',docAnverso:foto,docReverso:foto,selfieEnDirecto:true,aceptaNormas:true,
  docAnversoMeta:{width:900,height:1200,type:'image/jpeg',varianza:900,huella:'a'},docReversoMeta:{...meta,huella:'b'}};
assert.equal(R.validar(bueno,hoy).ok,false);
// Cuenta pendiente nunca publica fuera
assert.equal(A.puedePublicar({estado:'pendiente_revision',puedePublicar:false}),false);
assert.equal(A.puedePublicar({estado:'verificado',puedePublicar:true}),true);
// Demo: Ver mi anuncio ya no manda a inicio; anuncio guardado local
const demo = readFileSync(new URL('../web/cuenta-titular-demo.html', import.meta.url),'utf8');
assert.ok(!demo.includes("location.href='/#publicaciones'"), 'Ver mi anuncio sigue yendo a inicio');
assert.ok(demo.includes('cp-anuncio-pendiente-v1') && demo.includes('Mi anuncio'));
assert.ok(demo.includes('no parece el ') && demo.includes('misma foto como anverso'));
assert.ok(demo.includes('canal-puente-logo-orbital-iii.svg') && !demo.includes('orbital-iii-oro') && !demo.includes("'Registro seguro'"));
assert.ok(demo.includes('Volver a la portada') && demo.includes('detalle<0.01'));
const titular = readFileSync(new URL('../web/cuenta-titular.html', import.meta.url),'utf8');
assert.ok(titular.includes('Ver mi anuncio') && titular.includes("querySelectorAll('.row .muted')[1].textContent=sector"));
console.log('cp-documento-anuncio: todas las pruebas pasan');
