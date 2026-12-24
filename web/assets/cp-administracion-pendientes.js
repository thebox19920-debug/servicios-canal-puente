/* Canal Puente · Pendientes en Administración Canal Puente (local, sin publicar)
   Aina filtra documentación y acepta/rechaza cuenta y anuncio.
   Honestidad: sin servidor real esto solo funciona en ESTE navegador y
   abrir esta página NO es un acceso seguro. Antes de gente real:
   Supabase + acceso administrador seguro. No se muestran DNI, correo
   ni fotos en claro: el registro solo guardó huellas. */
(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.CPAdministracionPendientes = api;
  if (typeof document !== 'undefined') api.init();
})(typeof window !== 'undefined' ? window : null, function () {
  'use strict';
  const CLAVES = {
    titular: 'cp-registro-pendiente-titular',
    especialista: 'cp-registro-pendiente-especialista',
    borrador: 'cp-anuncio-borrador-pendiente-v1',
    demo: 'cp-anuncio-pendiente-v1',
    especialistaDatos: 'cp-especialista-v1',
    aprobados: 'cp-anuncios-aprobados-v1',
    decisiones: 'cp-verificadora-decisiones-v1'
  };
  const leer = (s, c) => { try { return JSON.parse(s.getItem(c) || 'null'); } catch (e) { return null; } };
  const guardar = (s, c, v) => { try { s.setItem(c, JSON.stringify(v)); } catch (e) {} };
  const ahora = () => new Date().toISOString();

  function registrarDecision(s, d) {
    const lista = leer(s, CLAVES.decisiones) || [];
    lista.push(Object.assign({ fecha: ahora() }, d));
    guardar(s, CLAVES.decisiones, lista);
    return lista;
  }
  /* Pendientes sin datos sensibles en claro. */
  function pendientes(s) {
    const cuentas = ['titular', 'especialista'].map(rol => {
      const r = leer(s, CLAVES[rol]);
      return r ? { rol, estado: r.estado, puedePublicar: !!r.puedePublicar,
        tipoDocumento: r.tipoDocumento || '—', creado: r.creado || '—',
        verificacionExterna: r.verificacionExterna || 'pendiente_proveedor',
        huellaDocumento: String(r.documentoHuella || '').slice(0, 10),
        huellaCorreo: String(r.correoHuella || '').slice(0, 10),
        selfie: r.selfieHuella ? 'recibido en directo' : 'sin selfie',
        motivoRechazo: r.motivoRechazo || null } : null;
    }).filter(Boolean);
    const anuncios = [];
    const b = leer(s, CLAVES.borrador);
    if (b) anuncios.push({ id: b.id, origen: 'borrador', rol: 'titular', titulo: b.titulo,
      sector: b.sector, precio: b.precio, dispo: b.dispo || '', estado: b.estadoRevision || 'pendiente',
      motivoRechazo: b.motivoRechazo || null });
    const demo = leer(s, CLAVES.demo);
    if (demo) anuncios.push({ id: 'demo-' + demo.id, origen: 'demo', rol: 'titular',
      titulo: demo.title || demo.service || 'Anuncio', sector: demo.a || demo.sector || '',
      precio: demo.price || '', dispo: [demo.day, demo.hours].filter(Boolean).join(' · '),
      estado: demo.estadoRevision || 'pendiente', motivoRechazo: demo.motivoRechazo || null });
    const esp = leer(s, CLAVES.especialistaDatos);
    if (esp && esp.ofertaResumen) anuncios.push({ id: 'oferta-especialista', origen: 'oferta',
      rol: 'especialista', titulo: String(esp.ofertaResumen).slice(0, 140), sector: '',
      precio: '', dispo: '', estado: esp.estadoRevision || 'pendiente',
      motivoRechazo: esp.motivoRechazo || null });
    return { cuentas, anuncios, aprobados: leer(s, CLAVES.aprobados) || [],
      decisiones: leer(s, CLAVES.decisiones) || [] };
  }
  function decidirCuenta(s, rol, acepta, motivo) {
    const r = leer(s, CLAVES[rol]);
    if (!r) return { ok: false, error: 'No hay cuenta ' + rol + ' pendiente en este navegador.' };
    if (!acepta && !String(motivo || '').trim())
      return { ok: false, error: 'Escribe el motivo del rechazo: queda registrado.' };
    r.estado = acepta ? 'verificado_manual' : 'rechazado';
    r.puedePublicar = !!acepta;
    r.decisionFecha = ahora();
    r.motivoRechazo = acepta ? null : String(motivo).trim();
    guardar(s, CLAVES[rol], r);
    registrarDecision(s, { tipo: 'cuenta', rol, decision: acepta ? 'aceptada' : 'rechazada',
      motivo: r.motivoRechazo });
    return { ok: true, cuenta: r };
  }
  function guardarEstadoAnuncio(s, anuncio, estado, motivo) {
    if (anuncio.origen === 'borrador') {
      const b = leer(s, CLAVES.borrador); if (b) { b.estadoRevision = estado; b.motivoRechazo = motivo; guardar(s, CLAVES.borrador, b); }
    } else if (anuncio.origen === 'demo') {
      const d = leer(s, CLAVES.demo); if (d) { d.estadoRevision = estado; d.motivoRechazo = motivo; guardar(s, CLAVES.demo, d); }
    } else if (anuncio.origen === 'oferta') {
      const e = leer(s, CLAVES.especialistaDatos) || {}; e.estadoRevision = estado; e.motivoRechazo = motivo;
      guardar(s, CLAVES.especialistaDatos, e);
    }
  }
  function decidirAnuncio(s, id, acepta, motivo) {
    const anuncio = pendientes(s).anuncios.find(a => String(a.id) === String(id));
    if (!anuncio) return { ok: false, error: 'Ese anuncio no está pendiente en este navegador.' };
    if (!acepta && !String(motivo || '').trim())
      return { ok: false, error: 'Escribe el motivo del rechazo: queda registrado y el anuncio no sale.' };
    let aprobados = (leer(s, CLAVES.aprobados) || []).filter(a => String(a.id) !== String(id));
    if (acepta) {
      /* Aceptar el anuncio significa que Aina ya filtró la documentación:
         la cuenta de ese rol queda verificada a mano y puede publicar. */
      const cuenta = leer(s, CLAVES[anuncio.rol]);
      if (cuenta && cuenta.estado !== 'verificado_manual') decidirCuenta(s, anuncio.rol, true);
      aprobados.push(Object.assign({}, anuncio, { estado: 'aprobado', aprobadoFecha: ahora(), motivoRechazo: null }));
      guardarEstadoAnuncio(s, anuncio, 'aprobado', null);
    } else {
      guardarEstadoAnuncio(s, anuncio, 'rechazado', String(motivo).trim());
    }
    guardar(s, CLAVES.aprobados, aprobados);
    registrarDecision(s, { tipo: 'anuncio', id: anuncio.id, rol: anuncio.rol,
      titulo: anuncio.titulo, decision: acepta ? 'aceptado' : 'rechazado',
      motivo: acepta ? null : String(motivo).trim() });
    return { ok: true, anuncio, aprobados };
  }

  const esc = x => String(x == null ? '' : x).replace(/[&<>"]/g,
    c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  function pintarAprobados(s) {
    const lista = document.getElementById('list');
    if (!lista) return;
    const aprobados = leer(s, CLAVES.aprobados) || [];
    let caja = document.getElementById('cp-anuncios-aprobados');
    if (!aprobados.length) { if (caja) caja.remove(); return; }
    if (!caja) {
      caja = document.createElement('div'); caja.id = 'cp-anuncios-aprobados';
      lista.parentNode.insertBefore(caja, lista);
    }
    caja.innerHTML = '<div class="section"><small>Aceptado por Administración</small>'
      + '<h2>Anuncios aceptados en Administración Canal Puente</h2></div>'
      + aprobados.map(a => '<article><div class="row"><span class="status">● Esperando elegirse</span>'
        + '<span class="muted">Aceptado en Administración Canal Puente</span></div>'
        + '<div class="row"><small>' + (a.rol === 'especialista' ? 'Oferta' : 'Solicitud') + ' de servicio</small>'
        + '<span class="muted">' + esc(a.sector) + '</span></div>'
        + '<h2>' + esc(a.titulo) + '</h2>'
        + '<div class="meta">Presencial · Presupuesto: <strong>' + esc(a.precio || 'Por concretar') + '</strong></div>'
        + (a.dispo ? '<div class="details"><div><small>Disponibilidad</small>' + esc(a.dispo) + '</div></div>' : '')
        + '</article>').join('');
  }
  function pintarPanel(s) {
    const panel = document.getElementById('cp-administracion-pendientes');
    if (!panel) return;
    const p = pendientes(s);
    const tarjeta = (titulo, cuerpo, botones) =>
      '<div class="box"><h3>' + esc(titulo) + '</h3>' + cuerpo + botones + '</div>';
    let html = '<p class="warn">⚠️ Sin servidor real, este panel solo ve lo guardado en ESTE navegador '
      + 'y abrir esta página no es un acceso seguro: cualquiera con este móvil podría abrirla. '
      + 'Antes de gente real hace falta Supabase y acceso administrador seguro. '
      + 'Aquí no se ven DNI, correo ni fotos en claro: solo huellas.</p>';
    html += '<h2>Cuentas pendientes</h2>';
    html += p.cuentas.length ? p.cuentas.map(c => tarjeta(
      'Cuenta ' + c.rol + ' · ' + c.estado,
      '<p>Documento: ' + esc(c.tipoDocumento) + ' · Selfie: ' + esc(c.selfie)
      + '<br>Huella documento: ' + esc(c.huellaDocumento) + '… · Huella correo: ' + esc(c.huellaCorreo) + '…'
      + '<br>Proveedor externo: ' + esc(c.verificacionExterna) + ' · Creada: ' + esc(c.creado)
      + (c.motivoRechazo ? '<br>Motivo de rechazo: ' + esc(c.motivoRechazo) : '') + '</p>'
      + '<label>Motivo si rechazas<input id="motivo-cuenta-' + c.rol + '" style="width:100%;padding:12px;font-size:17px"></label>',
      '<button class="ok" data-cuenta-aceptar="' + c.rol + '">Aceptar cuenta</button>'
      + '<button data-cuenta-rechazar="' + c.rol + '">Rechazar cuenta</button>')).join('')
      : '<p>No hay cuentas pendientes en este navegador.</p>';
    html += '<h2>Anuncios pendientes</h2>';
    html += p.anuncios.length ? p.anuncios.map(a => tarjeta(
      a.titulo + ' · ' + a.estado,
      '<p>' + esc(a.rol) + ' · ' + esc(a.sector) + ' · ' + esc(a.precio) + ' · ' + esc(a.dispo)
      + (a.motivoRechazo ? '<br>Motivo de rechazo: ' + esc(a.motivoRechazo) : '') + '</p>'
      + '<p>Al aceptar, sale en la página de inicio (publicaciones) y la cuenta queda aceptada por Administración tras revisión a mano; no es una verificación profesional de identidad. '
      + 'Al rechazar, no sale y el motivo queda registrado.</p>'
      + '<label>Motivo si rechazas<input id="motivo-anuncio-' + esc(a.id) + '" style="width:100%;padding:12px;font-size:17px"></label>',
      '<button class="ok" data-anuncio-aceptar="' + esc(a.id) + '">Aceptar y publicar en inicio</button>'
      + '<button data-anuncio-rechazar="' + esc(a.id) + '">Rechazar anuncio</button>')).join('')
      : '<p>No hay anuncios pendientes en este navegador.</p>';
    html += '<p id="cp-administracion-estado" role="status" style="font-size:18px"></p>';
    if (p.decisiones.length) html += '<h2>Decisiones registradas</h2><ul>'
      + p.decisiones.slice(-10).reverse().map(d => '<li>' + esc(d.fecha) + ' · ' + esc(d.tipo)
        + ' ' + esc(d.rol || '') + ' · ' + esc(d.decision)
        + (d.motivo ? ' · ' + esc(d.motivo) : '') + '</li>').join('') + '</ul>';
    panel.innerHTML = html;
    const decir = t => { const e = document.getElementById('cp-administracion-estado'); if (e) e.textContent = t; };
    panel.querySelectorAll('[data-cuenta-aceptar]').forEach(b => b.onclick = () => {
      const r = decidirCuenta(s, b.dataset.cuentaAceptar, true);
      pintarPanel(s); decir(r.ok ? '✅ Cuenta aceptada: ya puede publicar.' : '⛔ ' + r.error);
    });
    panel.querySelectorAll('[data-cuenta-rechazar]').forEach(b => b.onclick = () => {
      const rol = b.dataset.cuentaRechazar;
      const r = decidirCuenta(s, rol, false, document.getElementById('motivo-cuenta-' + rol).value);
      if (r.ok) pintarPanel(s);
      decir(r.ok ? 'Cuenta rechazada con motivo registrado. No publica.' : '⛔ ' + r.error);
    });
    panel.querySelectorAll('[data-anuncio-aceptar]').forEach(b => b.onclick = () => {
      const r = decidirAnuncio(s, b.dataset.anuncioAceptar, true);
      if (r.ok) pintarPanel(s);
      decir(r.ok ? '✅ Anuncio aceptado: ya sale en inicio, en publicaciones.' : '⛔ ' + r.error);
    });
    panel.querySelectorAll('[data-anuncio-rechazar]').forEach(b => b.onclick = () => {
      const id = b.dataset.anuncioRechazar;
      const r = decidirAnuncio(s, id, false, document.getElementById('motivo-anuncio-' + id).value);
      if (r.ok) pintarPanel(s);
      decir(r.ok ? 'Anuncio rechazado con motivo registrado. No sale en inicio.' : '⛔ ' + r.error);
    });
  }
  function init() {
    const run = () => { pintarPanel(localStorage); pintarAprobados(localStorage); };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run); else run();
  }
  return { CLAVES, pendientes, decidirCuenta, decidirAnuncio, init };
});
