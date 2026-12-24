/* Canal Puente · Vídeo conectado, una sola vez (punto 4, local, sin publicar)
   Un solo registro de vídeo por cuenta alimenta anuncio y perfil.
   Carrusel: solo queda PREPARADO en la ficha, no se toca el carrusel.
   Redes: solo con permiso oficial explícito; por defecto NO.
   Honestidad: hoy se guarda solo la FICHA (título, destino, permiso, estado)
   en este navegador. El archivo de vídeo NO se guarda en el navegador ni
   se sube a ninguna nube: queda el hueco listo para el servidor real.
   No toca cabezal, carrusel ni estética exterior. No duplica paneles:
   en Titular vive dentro de «Mis anuncios» y en Especialista extiende el
   bloque ya existente «Publicidad en vídeo dentro de Canal Puente». */
(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.CPVideoConectado = api;
  if (typeof document !== 'undefined') api.init();
})(typeof window !== 'undefined' ? window : null, function () {
  'use strict';
  const MAX_BYTES = 100 * 1024 * 1024; // 100 MB, dicho en claro en la página
  const TIPOS = { 'video/mp4': ['mp4'], 'video/webm': ['webm'], 'video/quicktime': ['mov'] };

  function extension(nombre) {
    const m = String(nombre || '').toLowerCase().match(/\.([a-z0-9]+)$/);
    return m ? m[1] : '';
  }
  function validarArchivo(archivo) {
    if (!archivo || !archivo.name) return 'Elige tu vídeo primero: sin archivo no se avanza.';
    const ext = extension(archivo.name);
    const tipo = String(archivo.type || '').toLowerCase();
    const extOk = ['mp4', 'webm', 'mov'].indexOf(ext) !== -1;
    if (!extOk) return 'Eso no parece un vídeo. Sube un archivo MP4, WebM o MOV.';
    if (tipo && !TIPOS[tipo]) return 'Eso no es un vídeo (es «' + tipo + '»). Sube un MP4, WebM o MOV.';
    if (tipo && TIPOS[tipo].indexOf(ext) === -1) return 'El archivo no cuadra: se llama .' + ext + ' pero es «' + tipo + '». Sube el vídeo original.';
    if (!(archivo.size > 0)) return 'Ese archivo está vacío. Elige tu vídeo de verdad.';
    if (archivo.size > MAX_BYTES) return 'Tu vídeo pesa más de 100 MB. Recórtalo o súbelo más ligero (máximo 100 MB).';
    return null;
  }
  function validarVideo(datos) {
    const errores = [];
    const titulo = String((datos && datos.titulo) || '').trim();
    if (titulo.length < 4) errores.push('Ponle un título claro a tu vídeo. Ej.: Me presento en 30 segundos.');
    const e = validarArchivo(datos && datos.archivo);
    if (e) errores.push(e);
    if (!datos || !datos.anuncioId) errores.push('Elige a qué anuncio u oferta va conectado tu vídeo.');
    return { ok: !errores.length, errores };
  }
  /* Un solo registro: si ya existe, se actualiza el mismo (mismo id),
     nunca se crean dos fichas para el mismo vídeo. */
  function crearRegistro(datos, existente, ahora) {
    const v = validarVideo(datos);
    if (!v.ok) return { ok: false, errores: v.errores };
    const permiso = datos.permisoRedes === true;
    return { ok: true, registro: {
      id: (existente && existente.id) || 'video-unico-cuenta',
      titulo: String(datos.titulo).trim(),
      destino: 'anuncio+perfil',
      anuncioId: datos.anuncioId,
      archivo: { nombre: datos.archivo.name, tipo: datos.archivo.type || '', tamano: datos.archivo.size },
      permisoRedes: permiso,
      redes: permiso ? ['pendiente de publicar solo con tu permiso'] : [],
      estado: 'pendiente',
      servidor: { estado: 'hueco listo, sin conectar', url: null },
      carrusel: { preparado: true, tocado: false },
      creado: (existente && existente.creado) || ahora || null,
      actualizado: ahora || null
    } };
  }
  function destinosDe(registro) {
    if (!registro) return [];
    const d = ['anuncio', 'perfil', 'carrusel-preparado'];
    if (registro.permisoRedes === true) d.push('redes-con-permiso');
    return d;
  }
  function cambiarPermiso(registro, permiso) {
    if (!registro) return null;
    const copia = JSON.parse(JSON.stringify(registro));
    copia.permisoRedes = permiso === true;
    copia.redes = copia.permisoRedes ? ['pendiente de publicar solo con tu permiso'] : [];
    return copia;
  }

  // ---------- Parte de página ----------
  function init() {
    const esTitular = !!document.getElementById('anuncios');
    const bloqueEsp = document.getElementById('btn-video-bloqueado');
    if (!esTitular && !bloqueEsp) return;
    const CLAVE = esTitular ? 'cp-video-conectado-titular-v1' : 'cp-video-conectado-especialista-v1';
    const leer = () => { try { return JSON.parse(localStorage.getItem(CLAVE) || 'null'); } catch (e) { return null; } };
    const guardar = r => { try { localStorage.setItem(CLAVE, JSON.stringify(r)); } catch (e) {} };

    const estilo = document.createElement('style');
    estilo.textContent = '.cp-video{border:3px solid #701d37;border-radius:22px;background:#fff;color:#002e2e;'
      + 'padding:24px;margin:22px 0;font-size:20px;line-height:1.55}'
      + '.cp-video h3{font-size:28px;margin:0 0 10px;color:#701d37}'
      + '.cp-video label{display:block;font-weight:800;margin:18px 0 6px}'
      + '.cp-video input[type=text],.cp-video select,.cp-video input[type=file]{width:100%;box-sizing:border-box;'
      + 'font-size:20px;padding:16px;border:3px solid #002e2e;border-radius:14px;background:#fff9e9;color:#002e2e}'
      + '.cp-video .permiso{display:flex;gap:16px;align-items:flex-start;background:#fff9e9;border:3px solid #002e2e;'
      + 'border-radius:14px;padding:18px;font-size:21px}'
      + '.cp-video .permiso input{width:34px;height:34px;flex:none;margin-top:4px}'
      + '.cp-video button{min-height:68px;width:100%;font-size:23px;font-weight:900;border-radius:16px;'
      + 'background:#701d37;color:#fff;border:3px solid #002e2e;cursor:pointer;margin-top:18px}'
      + '.cp-video video{width:100%;max-height:420px;background:#000;border-radius:14px;margin-top:14px}'
      + '.cp-video-badge{display:block;background:#002e2e;color:#ffda8b;border:2px solid #ffda8b;'
      + 'border-radius:14px;padding:14px 18px;font-size:20px;font-weight:800;margin:14px 0}';
    document.head.appendChild(estilo);

    const caja = document.createElement('div');
    caja.className = 'cp-video';
    caja.id = 'cp-video-conectado';
const esc=v=>String(v||'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
    const opciones = esTitular
      ? Array.from(document.querySelectorAll('#anuncios article.ad')).map(a =>
          '<option value="' + esc(a.id) + '">' + esc((a.querySelector('h3') || {}).textContent || a.id) + '</option>').join('')
      : '<option value="oferta-especialista">Mi oferta y mi perfil</option>';
    caja.innerHTML = '<h3>🎬 Mi vídeo conectado: una sola vez</h3>'
      + '<p>Lo dejas preparado <strong>una vez aquí</strong> y queda conectado a tu '
      + (esTitular ? 'anuncio y a tu perfil' : 'oferta y a tu perfil')
      + ', sin subirlo cinco veces. Para el carrusel queda <strong>preparado</strong> en tu ficha, sin tocar el carrusel todavía.</p>'
      + (esTitular ? '' : '<p><strong>Ojo:</strong> tu publicidad en vídeo sigue bloqueada hasta el nivel Oro. Esto deja el terreno listo y tu ficha pendiente; no desbloquea ni publica nada.</p>')
      + '<p><strong>La verdad de hoy:</strong> se guarda solo la ficha de tu vídeo (título, destino y permiso) en este navegador. '
      + 'El archivo <strong>no se guarda aquí ni se sube a la nube</strong>: queda el hueco listo para el servidor real de Canal Puente. '
      + 'Tampoco se publica en redes sin tu permiso marcado abajo.</p>'
      + '<form id="cp-video-form">'
      + '<label for="cp-video-titulo">Título de tu vídeo</label>'
      + '<input type="text" id="cp-video-titulo" placeholder="Ej.: Me presento en 30 segundos">'
      + '<label for="cp-video-destino">' + (esTitular ? '¿A qué anuncio va conectado?' : 'Destino de tu vídeo') + '</label>'
      + '<select id="cp-video-destino">' + opciones + '</select>'
      + '<label for="cp-video-archivo">Tu vídeo (MP4, WebM o MOV · máximo 100 MB)</label>'
      + '<input type="file" id="cp-video-archivo" accept="video/mp4,video/webm,video/quicktime,.mp4,.webm,.mov">'
      + '<label class="permiso"><input type="checkbox" id="cp-video-permiso">'
      + '<span>Doy <strong>permiso oficial</strong> para publicar este vídeo en las redes sociales de Canal Puente. '
      + 'Si no marcas esta casilla, tu vídeo <strong>no va a redes</strong>.</span></label>'
      + '<button type="submit">Guardar mi vídeo conectado</button>'
      + '<video id="cp-video-previa" controls playsinline hidden></video>'
      + '<p id="cp-video-estado" aria-live="polite"></p>'
      + '<p id="cp-video-resumen" aria-live="polite"></p></form>';

    if (esTitular) {
      const btnNuevo = document.getElementById('btn-nuevo');
      btnNuevo.parentNode.insertBefore(caja, btnNuevo);
    } else {
      bloqueEsp.closest('.bloqueada').appendChild(caja);
    }

    const $ = id => document.getElementById(id);
    function textoRegistro(r) {
      if (!r) return 'Todavía no tienes vídeo conectado.';
      return '🎬 Vídeo conectado: «' + r.titulo + '» · estado: pendiente de aprobación · '
        + 'conectado a tu anuncio y tu perfil · carrusel preparado (sin tocar) · '
        + (r.permisoRedes ? 'redes: SÍ, con tu permiso oficial (aún sin publicar).'
                          : 'redes: NO, sin tu permiso no va a redes.');
    }
    function pintar() {
      const r = leer();
      document.querySelectorAll('.cp-video-badge').forEach(b => b.remove());
      $('cp-video-resumen').textContent = textoRegistro(r);
      const sel2 = $('cp-video-destino');
      if (esTitular) { // anuncios creados después también entran en la lista
        const previo = sel2.value;
        sel2.innerHTML = Array.from(document.querySelectorAll('#anuncios article.ad')).map(a =>
          '<option value="' + esc(a.id) + '">' + esc((a.querySelector('h3') || {}).textContent || a.id) + '</option>').join('');
        sel2.value = previo;
      }
      if (!r) return;
      if (!$('cp-video-titulo').value) $('cp-video-titulo').value = r.titulo;
      $('cp-video-permiso').checked = r.permisoRedes === true;
      const sel = $('cp-video-destino');
      if (Array.from(sel.options).some(o => o.value === r.anuncioId)) sel.value = r.anuncioId;
      const badge = extra => {
        const p = document.createElement('p');
        p.className = 'cp-video-badge';
        p.textContent = textoRegistro(r) + (extra || '');
        return p;
      };
      const perfil = document.querySelector('.mi-perfil .perfil-fondo') || document.querySelector('.mi-perfil');
      if (perfil) perfil.appendChild(badge());
      if (esTitular) {
        const card = document.getElementById(r.anuncioId);
        if (card) card.appendChild(badge(card.dataset.estado === 'desactivado'
          ? ' Este anuncio está desactivado: tu vídeo sigue guardado, no se ha borrado.' : ''));
      } else {
        const oferta = document.getElementById('oferta-publicada');
        if (oferta) oferta.appendChild(badge());
      }
    }
    $('cp-video-archivo').addEventListener('change', function () {
      const f = this.files && this.files[0];
      const previa = $('cp-video-previa');
      if (!f) { previa.hidden = true; return; }
      const err = validarArchivo(f);
      if (err) { $('cp-video-estado').textContent = '⛔ ' + err; previa.hidden = true; return; }
      previa.src = URL.createObjectURL(f);
      previa.hidden = false;
      $('cp-video-estado').textContent = 'Vista previa solo para ti, ahora: este archivo aún no se ha guardado ni subido a ningún sitio.';
    });
    $('cp-video-form').addEventListener('submit', function (ev) {
      ev.preventDefault();
      const existente = leer();
      const archivo = $('cp-video-archivo').files[0];
      if (!archivo && existente) { // solo cambiar título/permiso de la ficha que ya hay
        const r = cambiarPermiso(existente, $('cp-video-permiso').checked);
        r.titulo = $('cp-video-titulo').value.trim() || r.titulo;
        r.anuncioId = $('cp-video-destino').value;
        guardar(r); pintar();
        $('cp-video-estado').textContent = '✅ Ficha actualizada en este navegador. '
          + (r.permisoRedes ? 'Redes: sí, con tu permiso (aún sin publicar).' : 'Redes: no. Sin tu permiso, tu vídeo no va a redes.');
        return;
      }
      const res = crearRegistro({
        titulo: $('cp-video-titulo').value,
        archivo: archivo ? { name: archivo.name, type: archivo.type, size: archivo.size } : null,
        anuncioId: $('cp-video-destino').value,
        permisoRedes: $('cp-video-permiso').checked
      }, existente, new Date().toISOString());
      if (!res.ok) { $('cp-video-estado').textContent = '⛔ ' + res.errores.join(' '); return; }
      guardar(res.registro); pintar();
      $('cp-video-estado').textContent = '✅ Ficha de tu vídeo guardada en este navegador, pendiente de aprobación. '
        + 'El archivo todavía no está en la nube: se subirá cuando el servidor real esté conectado. '
        + (res.registro.permisoRedes ? 'Con tu permiso oficial para redes, aún sin publicar.'
                                     : 'Sin permiso para redes: no se publicará en redes.');
    });
    document.addEventListener('click', function (e) {
      if (e.target.closest && e.target.closest('[data-alternar]')) setTimeout(pintar, 60);
    });
    document.addEventListener('submit', function () { setTimeout(pintar, 80); });
    pintar();
  }

  return { MAX_BYTES, validarArchivo, validarVideo, crearRegistro, destinosDe, cambiarPermiso, init };
});
