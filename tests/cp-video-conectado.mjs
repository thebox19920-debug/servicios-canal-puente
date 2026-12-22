import assert from 'node:assert';
import { readFileSync } from 'node:fs';
const sandbox = {};
new Function('window', readFileSync(new URL('../web/assets/cp-video-conectado.js', import.meta.url), 'utf8'))(sandbox);
const V = sandbox.CPVideoConectado;
const sandboxA = {};
new Function('window', readFileSync(new URL('../web/assets/cp-anuncios-seguros.js', import.meta.url), 'utf8'))(sandboxA);
const A = sandboxA.CPAnunciosSeguros;

const bueno = { titulo: 'Me presento en 30 segundos', anuncioId: 'ad-dental',
  archivo: { name: 'presentacion.mp4', type: 'video/mp4', size: 5 * 1024 * 1024 },
  permisoRedes: false };

// sin archivo para; sin título para; sin destino para
assert.equal(V.validarVideo({ ...bueno, archivo: null }).ok, false);
assert.match(V.validarVideo({ ...bueno, archivo: null }).errores.join(' '), /sin archivo no se avanza/);
assert.equal(V.validarVideo({ ...bueno, titulo: '' }).ok, false);
assert.equal(V.validarVideo({ ...bueno, anuncioId: '' }).ok, false);

// archivo que no es vídeo para: foto, pdf, foto disfrazada de .mp4, vacío, gigante
assert.equal(V.validarVideo({ ...bueno, archivo: { name: 'casa.jpg', type: 'image/jpeg', size: 1000 } }).ok, false);
assert.equal(V.validarVideo({ ...bueno, archivo: { name: 'dni.pdf', type: 'application/pdf', size: 1000 } }).ok, false);
assert.match(V.validarVideo({ ...bueno, archivo: { name: 'casa.mp4', type: 'image/jpeg', size: 1000 } }).errores.join(' '), /no es un vídeo/);
assert.equal(V.validarVideo({ ...bueno, archivo: { name: 'v.mp4', type: 'video/mp4', size: 0 } }).ok, false);
assert.match(V.validarVideo({ ...bueno, archivo: { name: 'v.mp4', type: 'video/mp4', size: V.MAX_BYTES + 1 } }).errores.join(' '), /100 MB/);
// mp4/webm/mov de verdad pasan
for (const [name, type] of [['v.mp4', 'video/mp4'], ['v.webm', 'video/webm'], ['v.mov', 'video/quicktime']])
  assert.equal(V.validarVideo({ ...bueno, archivo: { name, type, size: 1000 } }).ok, true, name);

// sin permiso (defecto NO) no va a redes; con permiso explícito sí, pendiente
let r = V.crearRegistro(bueno, null, '2026-12-22').registro;
assert.equal(r.permisoRedes, false);
assert.deepEqual(r.redes, []);
assert.ok(!V.destinosDe(r).includes('redes-con-permiso'));
const r2 = V.crearRegistro({ ...bueno, permisoRedes: true }, r, '2026-12-22').registro;
assert.equal(r2.permisoRedes, true);
assert.ok(V.destinosDe(r2).includes('redes-con-permiso'));
// permiso que no es un sí claro (texto, 1) no cuenta como permiso
assert.equal(V.crearRegistro({ ...bueno, permisoRedes: 'si' }, null).registro.permisoRedes, false);
assert.equal(V.crearRegistro({ ...bueno, permisoRedes: 1 }, null).registro.permisoRedes, false);
// quitar el permiso limpia las redes al momento
const sinPermiso = V.cambiarPermiso(r2, false);
assert.equal(sinPermiso.permisoRedes, false);
assert.deepEqual(sinPermiso.redes, []);

// un solo registro alimenta anuncio y perfil (y carrusel solo preparado)
assert.deepEqual(V.destinosDe(r), ['anuncio', 'perfil', 'carrusel-preparado']);
assert.equal(r.estado, 'pendiente');
assert.equal(r.carrusel.preparado, true);
assert.equal(r.carrusel.tocado, false);
assert.equal(r.servidor.url, null, 'sin fingir nube: hueco listo, sin conectar');
// volver a subir actualiza el MISMO registro, no crea otro
const r3 = V.crearRegistro({ ...bueno, titulo: 'Mi vídeo nuevo' }, r, '2026-12-23').registro;
assert.equal(r3.id, r.id);
assert.equal(r3.creado, r.creado);
assert.equal(r3.titulo, 'Mi vídeo nuevo');
// la ficha no guarda el archivo: solo nombre, tipo y tamaño
assert.deepEqual(Object.keys(r.archivo).sort(), ['nombre', 'tamano', 'tipo']);

// desactivar el anuncio no borra el vídeo (claves separadas, como en la página)
const almacen = {};
almacen['cp-video-conectado-titular-v1'] = JSON.stringify(r);
almacen['cp-anuncios-titular-v1'] = JSON.stringify([{ id: 'ad-dental', estado: 'activado' }]);
almacen['cp-anuncios-titular-v1'] = JSON.stringify(
  A.alternarEstado(JSON.parse(almacen['cp-anuncios-titular-v1']), 'ad-dental', 'desactivado'));
assert.equal(JSON.parse(almacen['cp-anuncios-titular-v1'])[0].estado, 'desactivado');
assert.equal(JSON.parse(almacen['cp-video-conectado-titular-v1']).titulo, bueno.titulo,
  'el vídeo sigue guardado tras desactivar');
console.log('cp-video-conectado: todas las pruebas pasan');
