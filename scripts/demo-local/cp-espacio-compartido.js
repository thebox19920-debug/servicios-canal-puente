/* Canal Puente · Espacio compartido de verdad, local (2026-12-22 noche)
   Punto 3 del orden: solo tras pago en custodia (hoy simulado) y ligado
   al anuncio del match. Chat vigilado guardado, citas, documentos,
   presupuesto e incidencia del mismo anuncio. Desactivar ese anuncio
   desactiva el espacio en el acto; reactivarlo lo devuelve. Sin pago
   no hay espacio ni datos. Solo este navegador hasta servidor real. */
(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.CPEspacioCompartido = api;
  if (typeof document !== 'undefined') api.init();
})(typeof window !== 'undefined' ? window : null, function () {
  'use strict';
  const CLAVE_MATCH = 'cp-match-circuito';
  const CLAVE_ESPACIO = 'cp-espacio-compartido-v1';
  const CLAVE_ANUNCIOS = 'cp-anuncios-titular-v1';
  const leer = (s, c) => { try { return JSON.parse(s.getItem(c) || 'null'); } catch (e) { return null; } };
  const guardar = (s, c, v) => { try { s.setItem(c, JSON.stringify(v)); } catch (e) {} };
  const ahora = () => new Date().toISOString();

  /* Chat vigilado: fuga fuera = mensaje bloqueado, nunca guardado. */
  function esFuga(texto) {
    const t = String(texto || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    const digitos = t.replace(/[^\d]/g, '');
    if (/(\+?34[\s.-]?)?[6789](?:[\s.-]?\d){8}\b/.test(t)) return true;
    if (digitos.length >= 9 && /(telefono|movil|numero|llamame|whats|wasap|telegram)/.test(t)) return true;
    if (/[^\s@]+@[^\s@]+\.[^\s@]+/.test(t)) return true;
    if (/\b(arroba)\b/.test(t)) return true;
    if (/\b(whatsapp|wasap|telegram|llamame|mi numero|mi telefono|mi movil|por fuera|fuera de canal puente|pagame fuera|en efectivo fuera)\b/.test(t)) return true;
    return false;
  }
  function matchPagado(s) {
    const m = leer(s, CLAVE_MATCH);
    if (!m) return null;
    if (m.pagado) return m;
    const sol = Array.isArray(m.solicitudes) ? m.solicitudes.find(x => x && x.estado === 'ejemplo') : null;
    return sol ? Object.assign({}, sol, { pagado: true, anuncioId: sol.anuncioId || sol.adId || m.anuncioId || null }) : null;
  }
  function anuncioActivo(s, anuncioId) {
    const lista = leer(s, CLAVE_ANUNCIOS);
    if (!lista || !anuncioId) return true; /* sin registro local no se castiga */
    const a = lista.find(x => String(x.id) === String(anuncioId));
    return !a || a.estado !== 'desactivado';
  }
  function estadoEspacio(s) {
    const m = matchPagado(s);
    if (!m) return { abierto: false, motivo: 'sin_pago',
      mensaje: '🔒 Espacio compartido desactivado. Solo se abre al pagar en custodia: sin pago no hay match ni se pasa ningún dato.' };
    const anuncioId = m.anuncioId || m.adId || m.id || null;
    if (!anuncioActivo(s, anuncioId)) return { abierto: false, motivo: 'anuncio_desactivado', anuncioId,
      mensaje: '🔒 Espacio compartido desactivado porque desactivaste ese anuncio. Tu pago sigue en custodia; reactiva el anuncio y el espacio vuelve solo.' };
    return { abierto: true, anuncioId,
      mensaje: '✅ Espacio compartido abierto tras el pago en custodia, ligado a tu anuncio. Todo queda dentro de Canal Puente.' };
  }
  function espacio(s) {
    return leer(s, CLAVE_ESPACIO) || { chat: [], citas: [], documentos: [],
      presupuesto: null, incidencias: [] };
  }
  function exigirAbierto(s) {
    const e = estadoEspacio(s);
    return e.abierto ? null : { ok: false, error: e.mensaje };
  }
  function enviarChat(s, autor, texto) {
    const cerrado = exigirAbierto(s); if (cerrado) return cerrado;
    texto = String(texto || '').trim();
    if (!texto) return { ok: false, error: 'Escribe un mensaje.' };
    if (esFuga(texto)) return { ok: false, fuga: true,
      error: '⛔ Mensaje bloqueado por el chat vigilado: dentro de Canal Puente no se pasan teléfonos, correos ni tratos por fuera. Fuera del puente no hay custodia, ni respaldo, ni estrellas.' };
    const e = espacio(s);
    e.chat.push({ autor: autor || 'titular', texto, fecha: ahora(),
      anuncioId: estadoEspacio(s).anuncioId });
    e.chat = e.chat.slice(-200);
    guardar(s, CLAVE_ESPACIO, e);
    return { ok: true, chat: e.chat };
  }
  function pedirCita(s, cuando, que) {
    const cerrado = exigirAbierto(s); if (cerrado) return cerrado;
    if (!String(cuando || '').trim()) return { ok: false, error: 'Elige día y hora de la cita.' };
    const e = espacio(s);
    e.citas.push({ cuando: String(cuando).trim(), que: String(que || '').trim(),
      fecha: ahora(), anuncioId: estadoEspacio(s).anuncioId, estado: 'pedida' });
    guardar(s, CLAVE_ESPACIO, e);
    return { ok: true, citas: e.citas,
      mensaje: '✅ Siguiente cita pedida dentro de Canal Puente. Queda apuntado en tu cuenta. Los avisos al móvil aún no están conectados.' };
  }
  function subirDocumento(s, nombre, tipo) {
    const cerrado = exigirAbierto(s); if (cerrado) return cerrado;
    nombre = String(nombre || '').trim();
    if (!nombre) return { ok: false, error: 'Elige el documento primero.' };
    if (!/\.(pdf|jpg|jpeg|png)$/i.test(nombre))
      return { ok: false, error: 'Solo PDF o foto (JPG/PNG) dentro del espacio compartido.' };
    const e = espacio(s);
    /* Solo nombre y huella de registro local; el archivo real irá al
       servidor cifrado, nunca se guarda en claro en el navegador. */
    e.documentos.push({ nombre, tipo: tipo || 'documento', fecha: ahora(),
      anuncioId: estadoEspacio(s).anuncioId });
    guardar(s, CLAVE_ESPACIO, e);
    return { ok: true, documentos: e.documentos };
  }
  function fijarPresupuesto(s, importe, detalle) {
    const cerrado = exigirAbierto(s); if (cerrado) return cerrado;
    const n = Number(String(importe || '').replace(',', '.'));
    if (!(n > 0)) return { ok: false, error: 'Presupuesto cerrado mayor que 0 €: nada de gratis ni precio inventado.' };
    const e = espacio(s);
    e.presupuesto = { importe: n, detalle: String(detalle || '').trim(),
      fecha: ahora(), anuncioId: estadoEspacio(s).anuncioId,
      confirmadoCliente: null };
    guardar(s, CLAVE_ESPACIO, e);
    return { ok: true, presupuesto: e.presupuesto };
  }
  function confirmarPresupuesto(s, esTodo) {
    const cerrado = exigirAbierto(s); if (cerrado) return cerrado;
    const e = espacio(s);
    if (!e.presupuesto) return { ok: false, error: 'Aún no hay presupuesto subido que confirmar.' };
    e.presupuesto.confirmadoCliente = !!esTodo;
    e.presupuesto.confirmadoFecha = ahora();
    guardar(s, CLAVE_ESPACIO, e);
    return { ok: true, presupuesto: e.presupuesto,
      mensaje: esTodo ? '✅ Confirmado: es todo el presupuesto que te dieron.'
        : '⚠️ Registrado que te dieron otro presupuesto fuera. Mediación lo revisa con pruebas; el dinero sigue en custodia.' };
  }
  function abrirIncidencia(s, texto) {
    const cerrado = exigirAbierto(s); if (cerrado) return cerrado;
    texto = String(texto || '').trim();
    if (texto.length < 10) return { ok: false, error: 'Cuenta la incidencia con un poco de detalle y adjunta pruebas.' };
    const e = espacio(s);
    e.incidencias.push({ texto, fecha: ahora(), estado: 'en_mediacion',
      anuncioId: estadoEspacio(s).anuncioId });
    guardar(s, CLAVE_ESPACIO, e);
    return { ok: true, incidencias: e.incidencias,
      mensaje: '✅ Incidencia abierta y registrada. El dinero queda retenido en custodia sin liberarse hasta revisarla con pruebas de ambas partes: corrección, cambio de especialista o devolución.' };
  }

  function init() {
    const run = () => {
      const zona = document.getElementById('espacio');
      if (!zona) return;
      const pintar = () => {
        const e = estadoEspacio(localStorage);
        const est = document.getElementById('estado-espacio');
        if (est) est.innerHTML = e.mensaje;
        const caja = document.getElementById('chat-caja');
        const form = document.getElementById('chat-form-titular') || document.getElementById('chat-form');
        if (form) form.querySelectorAll('input,textarea,button').forEach(el => { el.disabled = !e.abierto; });
        if (caja && e.abierto && !caja.dataset.cpEspacioPintado) {
          caja.dataset.cpEspacioPintado = '1';
          espacio(localStorage).chat.forEach(m => {
            const p = document.createElement('p');
            p.className = 'msg ' + (m.autor === 'titular' ? 'yo' : 'otro');
            const n = document.createElement('span'); n.className = 'nombre';
            n.textContent = m.autor === 'titular' ? 'Tú' : 'Especialista';
            p.appendChild(n); p.appendChild(document.createTextNode(m.texto));
            caja.appendChild(p);
          });
        }
        let resumen = document.getElementById('cp-espacio-resumen');
        if (!resumen) {
          resumen = document.createElement('div'); resumen.id = 'cp-espacio-resumen';
          zona.appendChild(resumen);
        }
        if (!e.abierto) { resumen.textContent = ''; return; }
        const d = espacio(localStorage);
        resumen.innerHTML = '<p>📅 Citas pedidas dentro: ' + d.citas.length
          + ' · 📄 Documentos: ' + d.documentos.length
          + ' · 💶 Presupuesto cerrado: ' + (d.presupuesto ? d.presupuesto.importe + ' €' : 'sin subir')
          + ' · ⚠️ Incidencias en mediación: ' + d.incidencias.length + '</p>'
          + '<p>Todo ligado a tu anuncio y guardado al recargar. Sin servidor real, solo en este navegador.</p>';
      };
      pintar();
      document.addEventListener('click', () => setTimeout(pintar, 80));
      document.addEventListener('submit', () => setTimeout(pintar, 80));
    };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run); else run();
  }
  return { CLAVE_MATCH, CLAVE_ESPACIO, esFuga, estadoEspacio, espacio,
    enviarChat, pedirCita, subirDocumento, fijarPresupuesto,
    confirmarPresupuesto, abrirIncidencia, init };
});
