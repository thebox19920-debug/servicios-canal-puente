import assert from 'node:assert';
import { readFileSync } from 'node:fs';
const sandbox = {};
new Function('window', readFileSync(new URL('../web/assets/cp-anuncios-seguros.js', import.meta.url), 'utf8'))(sandbox);
const A = sandbox.CPAnunciosSeguros;
const bueno = { titulo: 'Busco limpieza dental', sector: 'Odontología · Puente Dental',
  precio: '40–70 €', desde: '10:00', hasta: '13:00' };

// publicar sin verificar para; verificada y cuenta de ejemplo pasan
assert.equal(A.puedePublicar({ estado: 'pendiente_revision', puedePublicar: false }), false);
assert.equal(A.puedePublicar({ estado: 'verificado', puedePublicar: true }), true);
assert.equal(A.puedePublicar(null), true);

// anuncio vacío / corto / sin precio / precio basura / 0 / negativo / rango al revés
assert.equal(A.validarAnuncio({}, []).ok, false);
assert.equal(A.validarAnuncio({ ...bueno, titulo: 'x' }, []).ok, false);
assert.equal(A.validarAnuncio({ ...bueno, precio: '' }, []).ok, false);
assert.equal(A.validarAnuncio({ ...bueno, precio: 'gratis' }, []).ok, false);
assert.equal(A.validarAnuncio({ ...bueno, precio: '0 €' }, []).ok, false);
assert.equal(A.validarAnuncio({ ...bueno, precio: '-50 €' }, []).ok, false);
assert.equal(A.validarAnuncio({ ...bueno, precio: '70–40 €' }, []).ok, false);
assert.equal(A.validarAnuncio({ ...bueno, sector: 'Otro' }, []).ok, false);
assert.equal(A.validarAnuncio({ ...bueno, desde: '13:00', hasta: '10:00' }, []).ok, false);
// fuga de contacto en el título para
assert.match(A.validarAnuncio({ ...bueno, titulo: 'Busco limpieza, mi whatsapp 612345678' }, []).errores.join(' '), /WhatsApp/);
assert.match(A.validarAnuncio({ ...bueno, titulo: 'Busco limpieza ana@ejemplo.es' }, []).errores.join(' '), /correos/);
// válido pasa; duplicado exacto (sin acentos/mayúsculas) para; editarse a sí mismo pasa
assert.equal(A.validarAnuncio(bueno, []).ok, true);
const existentes = [{ id: 'ad-1', titulo: 'busco limpieza dental', sector: bueno.sector }];
assert.match(A.validarAnuncio(bueno, existentes).errores.join(' '), /Ya tienes ese mismo anuncio/);
assert.equal(A.validarAnuncio(bueno, existentes, 'ad-1').ok, true);

// editar: vacío/basura para, válido pasa
assert.equal(A.validarEdicion({ precio: '', cita: '' }).ok, false);
assert.equal(A.validarEdicion({ precio: 'abc', cita: 'Primera visita tranquila' }).ok, false);
assert.equal(A.validarEdicion({ precio: '700–1.100 €', cita: 'Primera visita tranquila', desde: '16:00', hasta: '20:00' }).ok, true);

// oferta especialista: visita, ≤1.000, título corto y contacto paran; válida pasa
const oferta = { sector: bueno.sector, tipo: 'tratamiento', titulo: 'Implante completo con garantía', importe: 1050 };
assert.equal(A.validarOferta(oferta).ok, true);
assert.equal(A.validarOferta({ ...oferta, tipo: 'visita', importe: 50 }).ok, false);
assert.equal(A.validarOferta({ ...oferta, importe: 1000 }).ok, false);
assert.equal(A.validarOferta({ ...oferta, importe: 'abc' }).ok, false);
assert.equal(A.validarOferta({ ...oferta, titulo: 'x' }).ok, false);
assert.equal(A.validarOferta({ ...oferta, titulo: 'Implante, llámame 612345678' }).ok, false);

// anuncio válido se guarda y sigue al recargar (simulado); desactivar se guarda
const almacen = {};
const guardar = (k, v) => { almacen[k] = JSON.stringify(v); };
const leer = k => JSON.parse(almacen[k] || 'null');
guardar('cp-anuncios-titular-v1', [{ id: 'ad-1', titulo: bueno.titulo, sector: bueno.sector,
  precio: bueno.precio, dispo: 'Viernes · 10:00–13:00', estado: 'activado', nuevo: true }]);
let alRecargar = leer('cp-anuncios-titular-v1');
assert.equal(alRecargar[0].titulo, bueno.titulo);
assert.equal(alRecargar[0].sector, bueno.sector);
guardar('cp-anuncios-titular-v1', A.alternarEstado(alRecargar, 'ad-1', 'desactivado'));
alRecargar = leer('cp-anuncios-titular-v1');
assert.equal(alRecargar[0].estado, 'desactivado');
assert.equal(alRecargar.length, 1, 'desactivar no borra');
guardar('cp-anuncios-titular-v1', A.alternarEstado(alRecargar, 'ad-1', 'activado'));
assert.equal(leer('cp-anuncios-titular-v1')[0].estado, 'activado');
console.log('cp-anuncios-seguros: todas las pruebas pasan');
