import assert from 'node:assert';
import { readFileSync } from 'node:fs';
const cargar = (f, nombre) => { const s = {};
  new Function('window', readFileSync(new URL(f, import.meta.url), 'utf8'))(s);
  return s[nombre]; };
const rec = cargar('../web/assets/cp-recuperacion-admin.js', 'CPRecuperacionAdmin');
const esp = cargar('../scripts/demo-local/cp-espacio-compartido.js', 'CPEspacioCompartido');
const store = () => { const m = new Map(); return {
  getItem: k => m.has(k) ? m.get(k) : null,
  setItem: (k, v) => m.set(k, String(v)) }; };

// Recuperación: sin Supabase, hueco honesto, nada inventado
assert.equal(rec.estadoConexion({}).conectado, false);
assert.match(rec.estadoConexion({}).mensaje, /nunca.*chat/i);
assert.equal((await rec.pedirEnlace({}, 'no-es-correo')).ok, false);
const r = await rec.pedirEnlace({}, 'aina@ejemplo.es');
assert.equal(r.ok, false); assert.equal(r.pendienteConexion, true);
assert.equal(rec.validarNueva('corta1A', 'corta1A').ok, false);
assert.equal(rec.validarNueva('ClaveSegura2026', 'otra').ok, false);
assert.equal(rec.validarNueva('ClaveSegura2026', 'ClaveSegura2026').ok, true);

// Espacio: sin pago no hay espacio ni chat
let s = store();
assert.equal(esp.estadoEspacio(s).abierto, false);
assert.equal(esp.enviarChat(s, 'titular', 'Hola').ok, false);
assert.equal(esp.abrirIncidencia(s, 'Incidencia larga de prueba').ok, false);

// Con pago simulado ligado al anuncio: abre y guarda todo
s.setItem(esp.CLAVE_MATCH, JSON.stringify({ pagado: true, anuncioId: 'ad-dental' }));
s.setItem('cp-anuncios-titular-v1', JSON.stringify([{ id: 'ad-dental', estado: 'activado' }]));
assert.equal(esp.estadoEspacio(s).abierto, true);
assert.equal(esp.enviarChat(s, 'titular', 'Hola, gracias por atenderme dentro').ok, true);
// Engaño: fuga por teléfono/correo/por fuera bloqueada y no guardada
for (const fuga of ['llámame al 612 345 678', 'mi correo es a@b.es',
  'escríbeme por whatsapp', 'mejor por fuera y pagame fuera',
  'mi numero es seis uno dos']) {
  const f = esp.enviarChat(s, 'especialista', fuga);
  assert.equal(f.ok, false, fuga);
}
assert.equal(esp.espacio(s).chat.length, 1);
assert.equal(esp.pedirCita(s, '2026-12-29 10:00', 'Revisión').ok, true);
assert.equal(esp.subirDocumento(s, 'presupuesto.pdf').ok, true);
assert.equal(esp.subirDocumento(s, 'virus.exe').ok, false);
assert.equal(esp.fijarPresupuesto(s, '0').ok, false);
assert.equal(esp.fijarPresupuesto(s, '1200', 'Implante cerrado').ok, true);
assert.equal(esp.confirmarPresupuesto(s, true).ok, true);
assert.equal(esp.abrirIncidencia(s, 'Dolor tras el tratamiento, adjunto foto').ok, true);
assert.equal(esp.espacio(s).incidencias[0].estado, 'en_mediacion');

// Desactivar el anuncio desactiva el espacio; el pago sigue en custodia
s.setItem('cp-anuncios-titular-v1', JSON.stringify([{ id: 'ad-dental', estado: 'desactivado' }]));
assert.equal(esp.estadoEspacio(s).abierto, false);
assert.match(esp.estadoEspacio(s).mensaje, /custodia/);
assert.equal(esp.enviarChat(s, 'titular', 'Hola').ok, false);
// Reactivar lo devuelve, con todo lo guardado
s.setItem('cp-anuncios-titular-v1', JSON.stringify([{ id: 'ad-dental', estado: 'activado' }]));
assert.equal(esp.estadoEspacio(s).abierto, true);
assert.equal(esp.espacio(s).chat.length, 1);
console.log('cp-noche-recuperacion-espacio: OK');
