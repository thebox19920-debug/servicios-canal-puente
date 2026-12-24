import assert from 'node:assert';
import { readFileSync } from 'node:fs';
const s = {}; new Function('window', readFileSync(new URL('../web/assets/cp-administracion-pendientes.js', import.meta.url), 'utf8'))(s);
const V = s.CPAdministracionPendientes;
const store = () => { const m = new Map(); return {
  getItem: k => m.has(k) ? m.get(k) : null, setItem: (k, v) => m.set(k, String(v)) }; };
const st = store();
st.setItem(V.CLAVES.titular, JSON.stringify({ rol: 'titular', estado: 'pendiente_revision',
  puedePublicar: false, tipoDocumento: 'DNI', documentoHuella: 'abcdef1234567890',
  correoHuella: '123456abcdef', selfieHuella: 'x', verificacionExterna: 'pendiente_proveedor' }));
st.setItem(V.CLAVES.borrador, JSON.stringify({ id: 'ad-pendiente-1', titulo: 'Busco limpieza dental',
  sector: 'Odontología · Puente Dental', precio: '40–70 €', dispo: 'Viernes' }));
// Pendientes sin datos en claro
let p = V.pendientes(st);
assert.equal(p.cuentas.length, 1); assert.equal(p.anuncios.length, 1);
assert.ok(!JSON.stringify(p).includes('abcdef1234567890'), 'huella completa expuesta');
// Rechazar sin motivo para; con motivo queda registrado y no publica
assert.equal(V.decidirCuenta(st, 'titular', false, '').ok, false);
assert.equal(V.decidirAnuncio(st, 'ad-pendiente-1', false, '').ok, false);
assert.equal(V.decidirAnuncio(st, 'ad-pendiente-1', false, 'Foto no legible').ok, true);
p = V.pendientes(st);
assert.equal(p.aprobados.length, 0, 'rechazado no sale en inicio');
assert.equal(p.anuncios[0].motivoRechazo, 'Foto no legible');
// Aceptar anuncio: sale en aprobados (inicio) y cuenta verificada a mano
assert.equal(V.decidirAnuncio(st, 'ad-pendiente-1', true).ok, true);
p = V.pendientes(st);
assert.equal(p.aprobados.length, 1); assert.equal(p.aprobados[0].titulo, 'Busco limpieza dental');
assert.equal(p.cuentas[0].estado, 'verificado_manual'); assert.equal(p.cuentas[0].puedePublicar, true);
// Rechazar cuenta con motivo: deja de poder publicar
assert.equal(V.decidirCuenta(st, 'titular', false, 'Documento dudoso').ok, true);
p = V.pendientes(st);
assert.equal(p.cuentas[0].puedePublicar, false);
assert.ok(p.decisiones.length >= 3 && p.decisiones.some(d => d.motivo === 'Documento dudoso'));
// Cableado en páginas, sin tocar cabezal/carrusel
const ver = readFileSync(new URL('../web/administracion.html', import.meta.url), 'utf8');
const vieja = readFileSync(new URL('../web/verificadora.html', import.meta.url), 'utf8');
const pub = readFileSync(new URL('../web/publicaciones.html', import.meta.url), 'utf8');
assert.ok(!ver.includes('cp-administracion-pendientes.js'), 'Administracion ya lee del servidor, no del navegador');
assert.ok(pub.includes('cp-administracion-pendientes.js'));
console.log('cp-administracion-pendientes: todas las pruebas pasan');
