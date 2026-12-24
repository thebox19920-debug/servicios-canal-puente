/* Canal Puente · Botones y anuncios de verdad (tramo 4, local, sin publicar)
   Frena publicar sin verificar, anuncios vacíos o con datos de contacto,
   duplicados y precios imposibles. Solo este navegador hasta el servidor real.
   No toca cabezal, carrusel ni estética exterior. */
(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.CPAnunciosSeguros = api;
  if (typeof document !== 'undefined') api.init();
})(typeof window !== 'undefined' ? window : null, function () {
  'use strict';
  const SECTORES = ['Odontología · Puente Dental', 'Derecho · Puente Jurídico', 'Medicina privada · Puente Salud'];
  const norm = v => String(v == null ? '' : v).trim().toLowerCase()
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ');

  /* Cuenta pendiente de revisión (tramo 3) NO publica. Sin registro pendiente
     en este navegador se trata de la cuenta de ejemplo ya verificada; la
     puerta real entre móviles la pondrá el servidor cuando se conecte. */
  function puedePublicar(registro) {
    if (!registro) return true;
    return registro.puedePublicar === true && registro.estado !== 'pendiente_revision';
  }
  function hayContacto(texto) {
    const t = String(texto || '');
    const limpio = norm(t);
    return /(whatsapp|wasap|telegram|llamame|mi numero|mi telefono|mi movil|por fuera)/.test(limpio)
      || /[a-z0-9._%+-]+\s*(?:@|\sarroba\s)\s*[a-z0-9.-]+\s*(?:\.|\spunto\s)\s*[a-z]{2,}/.test(limpio)
      || /(?:\d[\s.-]?){9,}/.test(t);
  }
  /* Precio en euros: "700–1.100 €", "40-70", "120 €". Fuera 0, negativos y basura. */
  function validarPrecio(precio) {
    const t = String(precio || '').trim();
    if (!t) return 'Falta tu precio.';
    if (/^-/.test(t) || /--/.test(t)) return 'El precio no puede ser negativo.';
    const nums = (t.replace(/\./g, '').match(/\d+(?:,\d+)?/g) || []).map(n => Number(n.replace(',', '.')));
    if (!nums.length || nums.some(n => !(n > 0))) return 'Escribe un precio en euros mayor que 0. Ej.: 40–70 €.';
    if (nums.length > 2) return 'Escribe un precio o un rango. Ej.: 40–70 €.';
    if (nums.length === 2 && nums[0] > nums[1]) return 'El precio «desde» no puede ser mayor que el «hasta».';
    if (nums.some(n => n > 1000000)) return 'Revisa el precio: parece demasiado alto.';
    if (/[a-záéíóúñ]/i.test(t.replace(/€|eur/gi, ''))) return 'Escribe solo el precio en euros. Ej.: 40–70 €.';
    return null;
  }
  function validarHoras(desde, hasta) {
    if (desde && hasta && desde >= hasta) return 'La hora «desde» debe ser antes que la hora «hasta».';
    return null;
  }
  function esDuplicado(anuncio, existentes, excluirId) {
    return (existentes || []).some(a => a && a.id !== excluirId
      && norm(a.titulo) === norm(anuncio.titulo)
      && norm(a.sector) === norm(anuncio.sector));
  }
  function validarAnuncio(a, existentes, excluirId) {
    const errores = [];
    const titulo = String(a.titulo || '').trim();
    if (titulo.length < 8) errores.push('Escribe qué servicio buscas, con un título claro. Ej.: busco limpieza dental.');
    if (hayContacto(titulo)) errores.push('Sin teléfonos, correos ni WhatsApp en el anuncio: todo dentro de Canal Puente.');
    if (SECTORES.indexOf(a.sector) === -1) errores.push('Elige un sector de la lista.');
    const p = validarPrecio(a.precio); if (p) errores.push(p);
    const h = validarHoras(a.desde, a.hasta); if (h) errores.push(h);
    if (!errores.length && esDuplicado(a, existentes, excluirId))
      errores.push('Ya tienes ese mismo anuncio en Mis anuncios. Edítalo o actívalo, sin duplicarlo.');
    return { ok: errores.length === 0, errores };
  }
  function validarEdicion(e) {
    const errores = [];
    const p = validarPrecio(e.precio); if (p) errores.push(p);
    if (String(e.cita || '').trim().length < 5) errores.push('Escribe cómo quieres la cita, o deja el texto que ya tenías.');
    if (hayContacto(e.cita)) errores.push('Sin teléfonos, correos ni WhatsApp: todo dentro de Canal Puente.');
    const h = validarHoras(e.desde, e.hasta); if (h) errores.push(h);
    return { ok: errores.length === 0, errores };
  }
  function validarOferta(o) {
    const errores = [];
    const titulo = String(o.titulo || '').trim();
    if (titulo.length < 8) errores.push('Escribe un título claro para tu oferta. Ej.: implante completo con garantía.');
    if (hayContacto(titulo)) errores.push('Sin teléfonos, correos ni WhatsApp en la oferta: todo dentro de Canal Puente.');
    if (SECTORES.indexOf(o.sector) === -1) errores.push('Elige un sector de la lista.');
    if (o.tipo === 'visita')
      errores.push('Bloqueado: una primera visita no puede ser tu primera oferta. Publica primero un tratamiento de más de 1.000 €.');
    const importe = Number(o.importe);
    if (!isFinite(importe) || importe <= 1000)
      errores.push('Bloqueado: tu primera oferta debe superar 1.000 €.');
    else if (importe > 1000000) errores.push('Revisa el importe: parece demasiado alto.');
    return { ok: errores.length === 0, errores };
  }
  /* Desactivar/activar sobre la lista guardada: lo que se guarda es lo que
     vuelve al recargar. No borra nada. */
  function alternarEstado(lista, id, estado) {
    return (lista || []).map(a => a && a.id === id ? Object.assign({}, a, { estado }) : a);
  }

  function init() {
    const leer = clave => { try { return JSON.parse(localStorage.getItem(clave) || 'null'); } catch (e) { return null; } };
    const guardar = (clave, valor) => { try { localStorage.setItem(clave, JSON.stringify(valor)); } catch (e) {} };
    const decir = (id, t) => { const e = document.getElementById(id); if (e) e.textContent = t; };
    const esTitular = !!document.getElementById('anuncios');
    const rol = esTitular ? 'titular' : 'especialista';
    const pendiente = () => !puedePublicar(leer('cp-registro-pendiente-' + rol));
    const MSG_PENDIENTE = '⛔ Tu cuenta está pendiente de revisión: tu anuncio queda guardado en Mis anuncios, '
      + 'pero no sale en la página de inicio ni lo ven otros usuarios hasta verificar tu identidad. No se ha perdido.';
    const frenar = (ev, idEstado, mensaje) => {
      ev.preventDefault(); ev.stopImmediatePropagation(); decir(idEstado, mensaje);
    };
    const anunciosExistentes = () => Array.from(document.querySelectorAll('#anuncios article.ad')).map(card => ({
      id: card.id,
      titulo: (card.querySelector('h3') || {}).textContent || '',
      sector: ((card.querySelectorAll('.row .muted')[1]) || {}).textContent || ''
    }));

    const CLAVE_BORRADOR = 'cp-anuncio-borrador-pendiente-v1';
    const pintarBorrador = (datos) => {
      if (!datos) return null;
      let card = document.getElementById(datos.id);
      if (!card) {
        card = document.createElement('article'); card.className = 'ad'; card.id = datos.id;
        card.innerHTML = '<div class="row"><span class="status pending">● Pendiente de verificación</span><span class="muted">Guardado en tu cuenta</span></div>'
          + '<div class="row"><small>Solicitud de servicio</small><span class="muted"></span></div>'
          + '<h3></h3><p class="desc">Tu anuncio está guardado aquí, en Mis anuncios. No sale en la página de inicio ni lo ven otros usuarios hasta que Administración revise tu documento.</p>'
          + '<p class="meta">Presencial · Presupuesto: <strong></strong></p>'
          + '<div class="details"><div><small>Día y hora preferentes</small><span></span></div></div>'
          + '<div class="end">Pendiente de verificación: actívalo cuando Administración acepte tu cuenta. No se ha perdido ni se ha borrado.</div>'
          + '<div class="acciones"><button class="btn" data-editar-nuevo="' + datos.id + '">Editar mi anuncio</button>'
          + '<button class="btn" data-alternar="' + datos.id + '">Activar anuncio</button></div>'
          + '<p class="estado" id="estado-' + datos.id.replace('ad-', '') + '"></p>';
        const btnNuevo = document.getElementById('btn-nuevo');
        btnNuevo.parentNode.insertBefore(card, btnNuevo);
      }
      card.dataset.estado = 'desactivado';
      card.querySelector('h3').textContent = datos.titulo;
      card.querySelectorAll('.row .muted')[1].textContent = datos.sector;
      card.querySelector('.meta strong').textContent = datos.precio;
      card.querySelector('.details span').textContent = datos.dispo || '';
      return card;
    };

    if (esTitular) {
      pintarBorrador(leer(CLAVE_BORRADOR));
      let editandoId = null;
      const guardarAnuncios = () => {
        const lista = Array.from(document.querySelectorAll('#anuncios article.ad')).map(card => {
          const campos = {};
          card.querySelectorAll('[data-campo]').forEach(el => { campos[el.dataset.campo] = el.textContent; });
          return { id: card.id, estado: card.dataset.estado || 'activado', campos,
            titulo: (card.querySelector('h3') || {}).textContent || '',
            nuevo: !/^ad-(dental|juridico|salud)$/.test(card.id),
            sector: ((card.querySelectorAll('.row .muted')[1]) || {}).textContent || '',
            precio: (card.querySelector('.meta strong') || {}).textContent || '',
            dispo: (card.querySelector('.details span') || {}).textContent || '' };
        });
        guardar('cp-anuncios-titular-v1', lista);
      };
      /* Editar también los anuncios nuevos (antes solo desactivar). */
      const ponerEditar = card => {
        if (!card || card.querySelector('[data-editar],[data-editar-nuevo]')) return;
        const acciones = card.querySelector('.acciones'); if (!acciones) return;
        const b = document.createElement('button');
        b.className = 'btn'; b.type = 'button'; b.dataset.editarNuevo = card.id;
        b.textContent = 'Editar mi anuncio';
        acciones.insertBefore(b, acciones.firstChild);
      };
      document.querySelectorAll('#anuncios article.ad').forEach(ponerEditar);
      new MutationObserver(() => document.querySelectorAll('#anuncios article.ad').forEach(ponerEditar))
        .observe(document.getElementById('anuncios'), { childList: true });

      document.addEventListener('click', ev => {
        const editar = ev.target.closest && ev.target.closest('[data-editar-nuevo]');
        if (editar) {
          const card = document.getElementById(editar.dataset.editarNuevo);
          const form = document.getElementById('form-nuevo');
          if (!card || !form) return;
          editandoId = card.id;
          document.getElementById('nuevo-titulo').value = (card.querySelector('h3') || {}).textContent || '';
          const sector = ((card.querySelectorAll('.row .muted')[1]) || {}).textContent || '';
          if (SECTORES.indexOf(sector) > -1) document.getElementById('nuevo-sector').value = sector;
          document.getElementById('nuevo-precio').value = (card.querySelector('.meta strong') || {}).textContent || '';
          form.classList.remove('oculto');
          decir('estado-nuevo', 'Editando tu anuncio: cambia lo que quieras y toca «Publicar mi anuncio» para guardar. No se crea otro anuncio.');
          form.scrollIntoView({ behavior: 'smooth', block: 'center' });
          return;
        }
        const alternar = ev.target.closest && ev.target.closest('[data-alternar]');
        if (alternar) {
          const card = document.getElementById(alternar.dataset.alternar) || alternar.closest('.ad');
          /* Desactivar siempre se puede; activar es publicar: pendiente no. */
          if (card && card.dataset.estado === 'desactivado' && pendiente())
            frenar(ev, 'estado-' + card.id.replace('ad-', ''), MSG_PENDIENTE);
          return;
        }
        if (ev.target.closest && ev.target.closest('#btn-tras-visita')) {
          if (pendiente()) { frenar(ev, 'estado-tras-visita', MSG_PENDIENTE); return; }
          if (anunciosExistentes().some(a => norm(a.titulo) === norm('Tratamiento que me han ofrecido en la visita')))
            frenar(ev, 'estado-tras-visita', 'Esa solicitud ya está en Mis anuncios. No se duplica: edítala o actívala desde allí.');
        }
      }, true);

      document.addEventListener('submit', ev => {
        const form = ev.target;
        if (form.id === 'form-nuevo') {
          const datos = {
            titulo: document.getElementById('nuevo-titulo').value,
            sector: document.getElementById('nuevo-sector').value,
            precio: document.getElementById('nuevo-precio').value,
            desde: document.getElementById('nuevo-dispo-desde').value,
            hasta: document.getElementById('nuevo-dispo-hasta').value
          };
          const v = validarAnuncio(datos, anunciosExistentes(), editandoId);
          if (!v.ok) return frenar(ev, 'estado-nuevo', '⛔ Revisa esto: ' + v.errores.join(' '));
          if (pendiente()) {
            ev.preventDefault(); ev.stopImmediatePropagation();
            const diaP = document.getElementById('nuevo-dispo-dia').value;
            const borrador = Object.assign({}, datos, {
              id: (editandoId && editandoId.indexOf('ad-pendiente-') === 0) ? editandoId : 'ad-pendiente-' + Date.now(),
              dispo: diaP + ((datos.desde && datos.hasta) ? ' · ' + datos.desde + '–' + datos.hasta : '')
            });
            guardar(CLAVE_BORRADOR, borrador);
            const cardP = pintarBorrador(borrador);
            decir('estado-nuevo', '✅ ' + MSG_PENDIENTE + ' Toca «Ver mi anuncio» para verlo aquí mismo. ');
            const btnVer = document.createElement('button');
            btnVer.className = 'btn'; btnVer.type = 'button'; btnVer.textContent = 'Ver mi anuncio';
            btnVer.onclick = () => { if (cardP) { cardP.scrollIntoView({ behavior: 'smooth', block: 'center' }); cardP.style.outline = '3px solid #ffda8b'; setTimeout(() => cardP.style.outline = '', 2500); } };
            document.getElementById('estado-nuevo').appendChild(btnVer);
            editandoId = null; form.reset(); form.classList.add('oculto');
            if (cardP) cardP.scrollIntoView({ behavior: 'smooth', block: 'center' });
            return;
          }
          if (editandoId) {
            ev.preventDefault(); ev.stopImmediatePropagation();
            const card = document.getElementById(editandoId);
            if (card) {
              card.querySelector('h3').textContent = datos.titulo.trim();
              const filaSector = card.querySelectorAll('.row .muted')[1];
              if (filaSector) filaSector.textContent = datos.sector;
              const precio = card.querySelector('.meta strong');
              if (precio) precio.textContent = datos.precio.trim();
              const dia = document.getElementById('nuevo-dispo-dia').value;
              const dispo = card.querySelector('.details span');
              if (dispo) dispo.textContent = dia + ((datos.desde && datos.hasta) ? ' · ' + datos.desde + '–' + datos.hasta : '');
              guardarAnuncios();
              decir('estado-nuevo', '✅ Anuncio actualizado y guardado en Mis anuncios. Sigue ahí al recargar.');
              card.scrollIntoView({ behavior: 'smooth', block: 'center' });
            }
            editandoId = null; form.reset(); form.classList.add('oculto');
          }
          return;
        }
        if (form.dataset && form.dataset.form) {
          const v = validarEdicion({
            precio: (form.querySelector('[name="precio"]') || {}).value,
            cita: (form.querySelector('[name="cita"]') || {}).value,
            desde: (form.querySelector('[name="disponibilidad-desde"]') || {}).value,
            hasta: (form.querySelector('[name="disponibilidad-hasta"]') || {}).value
          });
          if (!v.ok) frenar(ev, 'estado-' + form.dataset.form.replace('ad-', ''),
            '⛔ No se ha guardado. Revisa esto: ' + v.errores.join(' '));
        }
      }, true);
    } else if (document.getElementById('oferta-form')) {
      const caja = document.getElementById('oferta-publicada');
      const datosEsp = () => leer('cp-especialista-v1') || {};
      /* Desactivar/activar la oferta propia, guardado al recargar. Sin borrar. */
      const pintarBotonOferta = () => {
        if (!caja) return;
        let b = document.getElementById('btn-alternar-oferta');
        if (!b) {
          b = document.createElement('button');
          b.className = 'btn'; b.type = 'button'; b.id = 'btn-alternar-oferta';
          caja.appendChild(b);
          b.addEventListener('click', () => {
            const d = datosEsp();
            if (d.ofertaActiva === false && pendiente()) return decir('estado-oferta', MSG_PENDIENTE);
            d.ofertaActiva = d.ofertaActiva === false;
            guardar('cp-especialista-v1', d); pintarBotonOferta();
            decir('estado-oferta', d.ofertaActiva
              ? '✅ Tu oferta vuelve a estar activa.'
              : 'Oferta desactivada y guardada. No se ha borrado; actívala cuando quieras.');
          });
        }
        const activa = datosEsp().ofertaActiva !== false;
        b.textContent = activa ? 'Desactivar mi oferta' : 'Activar mi oferta';
        const titulo = caja.querySelector('h3');
        if (titulo) titulo.textContent = activa
          ? '✅ Tu primera oferta está publicada' : '⏸️ Tu primera oferta está desactivada';
      };
      pintarBotonOferta();
      document.addEventListener('submit', ev => {
        if (ev.target.id !== 'oferta-form') return;
        if (pendiente()) return frenar(ev, 'estado-oferta', MSG_PENDIENTE);
        const v = validarOferta({
          sector: document.getElementById('oferta-sector').value,
          tipo: document.getElementById('oferta-tipo').value,
          titulo: document.getElementById('oferta-titulo').value,
          importe: document.getElementById('oferta-importe').value
        });
        if (!v.ok) return frenar(ev, 'estado-oferta', '⛔ ' + v.errores.join(' '));
        /* Publicar de nuevo reactiva la oferta y se guarda. */
        setTimeout(() => {
          const d = datosEsp(); d.ofertaActiva = true;
          d.ofertaResumen = document.getElementById('oferta-resumen').textContent;
          guardar('cp-especialista-v1', d); pintarBotonOferta();
        }, 0);
      }, true);
      document.addEventListener('click', ev => {
        if (!(ev.target.closest && ev.target.closest('#btn-solicitar-oferta'))) return;
        if (pendiente()) return frenar(ev, 'estado-solicitar-oferta', MSG_PENDIENTE);
        const d = datosEsp();
        const publicada = (caja && !caja.classList.contains('oculto')) || !!d.ofertaResumen;
        if (!publicada)
          return frenar(ev, 'estado-solicitar-oferta',
            '⛔ Primero publica tu primera oferta cumpliendo la regla (tratamiento de más de 1.000 €). Sin oferta publicada no se solicita enviar nada.');
        if (d.ofertaActiva === false)
          return frenar(ev, 'estado-solicitar-oferta',
            '⛔ Tu oferta está desactivada. Actívala en Mis ofertas antes de solicitar enviarla.');
      }, true);
    }
  }
  return { puedePublicar, hayContacto, validarPrecio, validarAnuncio, validarEdicion, validarOferta, esDuplicado, alternarEstado, init };
});
