/* Canal Puente · Recuperación segura acceso administradora (local, sin publicar)
   Aina no recuerda contraseña/código: nunca por chat. Si Supabase está
   conectado, enlace seguro a su correo (resetPasswordForEmail) y ella pone
   contraseña nueva en página segura. Si no, hueco honesto: no se inventa
   recuperación ni se expone ningún código. */
(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.CPRecuperacionAdmin = api;
  if (typeof document !== 'undefined') api.init();
})(typeof window !== 'undefined' ? window : null, function () {
  'use strict';
  const correoValido = c => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(c || '').trim());
  function estadoConexion(win) {
    const cfg = (win && win.SCP_SUPABASE_CONFIG) || {};
    return { conectado: !!(cfg.SUPABASE_URL && cfg.SUPABASE_ANON_KEY),
      mensaje: (cfg.SUPABASE_URL && cfg.SUPABASE_ANON_KEY)
        ? 'Supabase conectado: te llegará un enlace seguro a tu correo para poner contraseña nueva tú misma.'
        : '⚠️ Supabase todavía no está conectado de verdad: hoy no se puede enviar el enlace seguro. Queda preparado el hueco; al conectar Supabase contigo, este mismo botón enviará el enlace a tu correo. Nunca pongas tu contraseña ni tu código por chat.' };
  }
  async function pedirEnlace(win, correo) {
    if (!correoValido(correo)) return { ok: false, error: 'Escribe un correo válido, el de tu cuenta de administradora.' };
    const est = estadoConexion(win);
    if (!est.conectado) return { ok: false, pendienteConexion: true, error: est.mensaje };
    if (!win.supabase || !win.supabase.createClient)
      return { ok: false, error: 'La conexión segura no cargó. Recarga la página y prueba otra vez.' };
    const cfg = win.SCP_SUPABASE_CONFIG;
    const cliente = win.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY);
    const { error } = await cliente.auth.resetPasswordForEmail(String(correo).trim(), {
      redirectTo: 'https://servicios-canal-puente-pi.vercel.app/butaina/' });
    if (error) return { ok: false, error: 'No se pudo enviar el enlace. Revisa el correo y prueba otra vez.' };
    return { ok: true, mensaje: 'Enlace seguro enviado a tu correo. Ábrelo y pon tú tu contraseña nueva en la página segura. Después pondrás tu código nuevo de fundadora, también ahí, nunca por chat.' };
  }
  /* Contraseña nueva: solo en página segura tras enlace del correo.
     Se valida fuerza y coincidencia; jamás se guarda en claro aquí. */
  function validarNueva(clave, repetida) {
    clave = String(clave || '');
    if (clave.length < 12) return { ok: false, error: 'Contraseña de al menos 12 caracteres.' };
    if (!/[A-ZÁÉÍÓÚÑ]/.test(clave) || !/[a-záéíóúñ]/.test(clave) || !/\d/.test(clave))
      return { ok: false, error: 'Mezcla mayúscula, minúscula y número.' };
    if (clave !== String(repetida || '')) return { ok: false, error: 'Las dos contraseñas no coinciden.' };
    return { ok: true };
  }
  async function guardarNueva(win, clave, repetida) {
    const v = validarNueva(clave, repetida);
    if (!v.ok) return v;
    if (!estadoConexion(win).conectado)
      return { ok: false, pendienteConexion: true, error: estadoConexion(win).mensaje };
    const cfg = win.SCP_SUPABASE_CONFIG;
    const cliente = win.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY);
    const { error } = await cliente.auth.updateUser({ password: clave });
    if (error) return { ok: false, error: 'El enlace caducó o no vale. Pide otro enlace seguro.' };
    return { ok: true, mensaje: 'Contraseña nueva guardada. Ahora entra con tu cuenta y pon tu código nuevo de fundadora en la página segura.' };
  }
  function init() {
    const run = () => {
      if (/administracion\.html$/.test(location.pathname)) return;
      const main = document.querySelector('main');
      if (!main || document.getElementById('cp-recuperacion-admin')) return;
      const caja = document.createElement('section');
      caja.id = 'cp-recuperacion-admin'; caja.className = 'notice';
      const recuperando = /[?&]recuperar=1/.test(location.search);
      caja.innerHTML = '<h2>¿No recuerdas tu contraseña de administradora?</h2>'
        + '<p>' + estadoConexion(window).mensaje + '</p>'
        + '<p>No pruebes a adivinar: si fallas el código 5 veces se bloquea 15 minutos. '
        + 'Tu contraseña y tu código nuevos los pones tú en página segura, nunca por chat.</p>'
        + (recuperando
          ? '<label>Contraseña nueva<input type="password" id="cp-clave-nueva" autocomplete="new-password" style="width:100%;padding:14px;font-size:18px"></label>'
            + '<label>Repítela<input type="password" id="cp-clave-repetida" autocomplete="new-password" style="width:100%;padding:14px;font-size:18px"></label>'
            + '<button id="cp-guardar-clave" style="padding:16px 22px;font-size:18px">Guardar mi contraseña nueva</button>'
          : '<label>Correo de tu cuenta de administradora<input type="email" id="cp-correo-recuperar" autocomplete="email" style="width:100%;padding:14px;font-size:18px"></label>'
            + '<button id="cp-pedir-enlace" style="padding:16px 22px;font-size:18px">Enviarme el enlace seguro a mi correo</button>')
        + '<p id="cp-recuperacion-estado" role="status" style="font-size:18px"></p>';
      const login = document.getElementById('portal-login');
      if (login && login.parentNode) login.parentNode.insertBefore(caja, login.nextSibling);
      else main.insertBefore(caja, main.children[2] || null);
      const decir = t => { document.getElementById('cp-recuperacion-estado').textContent = t; };
      const btn = document.getElementById('cp-pedir-enlace');
      if (btn) btn.onclick = async () => {
        btn.disabled = true;
        const r = await pedirEnlace(window, document.getElementById('cp-correo-recuperar').value);
        decir(r.ok ? '✅ ' + r.mensaje : '⛔ ' + r.error);
        btn.disabled = false;
      };
      const btnG = document.getElementById('cp-guardar-clave');
      if (btnG) btnG.onclick = async () => {
        const r = await guardarNueva(window,
          document.getElementById('cp-clave-nueva').value,
          document.getElementById('cp-clave-repetida').value);
        decir(r.ok ? '✅ ' + r.mensaje : '⛔ ' + r.error);
      };
    };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run); else run();
  }
  return { correoValido, estadoConexion, pedirEnlace, validarNueva, guardarNueva, init };
});
