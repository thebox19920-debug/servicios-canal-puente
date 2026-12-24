/* Canal Puente · Registro seguro (tramo 3, local, sin publicar)
   Máxima seguridad que podemos preparar nosotros + hueco para proveedor externo.
   No guarda DNI ni fotos en claro en el navegador: solo huellas (hash) y estado pendiente. */
(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.CPRegistroSeguro = api;
  if (typeof document !== 'undefined') api.init();
})(typeof window !== 'undefined' ? window : null, function () {
  'use strict';
  const LETRAS = 'TRWAGMYFPDXBNJZSQVHLCKE';
  const norm = v => String(v == null ? '' : v).trim().toUpperCase().replace(/[\s-]/g, '');

  function letraDNI(num) { return LETRAS[Number(num) % 23]; }
  function validarDocumentoId(valor, tipo) {
    const v = norm(valor);
    if (tipo === 'Pasaporte' || tipo === 'Otro documento oficial') {
      return /^[A-Z0-9]{6,20}$/.test(v)
        ? { ok: true, tipo }
        : { ok: false, error: 'Escribe el número de tu pasaporte o documento oficial (6 a 20 letras y números, sin espacios).' };
    }
    let m = v.match(/^(\d{8})([A-Z])$/);
    if (m) return letraDNI(m[1]) === m[2] ? { ok: true, tipo: 'DNI' } : { ok: false, error: 'La letra del DNI no coincide con el número. Revísala.' };
    m = v.match(/^([XYZ])(\d{7})([A-Z])$/);
    if (m) {
      const n = String('XYZ'.indexOf(m[1])) + m[2];
      return letraDNI(n) === m[3] ? { ok: true, tipo: 'NIE' } : { ok: false, error: 'La letra del NIE no coincide con el número. Revísala.' };
    }
    return { ok: false, error: 'Escribe un DNI (8 números y letra) o un NIE (X, Y o Z, 7 números y letra) válido.' };
  }
  function edad(fechaISO, hoy) {
    const f = new Date(fechaISO + 'T00:00:00'), h = hoy || new Date();
    if (isNaN(f)) return -1;
    let e = h.getFullYear() - f.getFullYear();
    if (h < new Date(h.getFullYear(), f.getMonth(), f.getDate())) e--;
    return e;
  }
  const esFecha = v => /^\d{4}-\d{2}-\d{2}$/.test(v || '') && !isNaN(new Date(v + 'T00:00:00'));
  function validar(d, hoy) {
    hoy = hoy || new Date();
    const errores = [];
    const porCampo = {};
    const falla = (campo, mensaje) => { errores.push(mensaje); (porCampo[campo] = porCampo[campo] || []).push(mensaje); };
    const nombre = String(d.nombre || '').trim(), apellidos = String(d.apellidos || '').trim();
    if (nombre.length < 2) falla('nombre', 'Falta tu nombre.');
    if (apellidos.split(/\s+/).filter(Boolean).length < 2) falla('apellidos', 'Escribe tus dos apellidos.');
    if (/\b(prueba|test|ejemplo|falso|fake|xxx+)\b/i.test(nombre + ' ' + apellidos)) falla('nombre', 'Escribe tu nombre real, sin palabras de prueba.');
    if (!esFecha(d.fechaNacimiento)) falla('fechaNacimiento', 'En el campo de fecha de nacimiento hay que escribir una fecha de verdad (día, mes y año). Lo que hay ahora no es una fecha.');
    else if (edad(d.fechaNacimiento, hoy) < 18) falla('fechaNacimiento', 'Debes ser mayor de edad (18 años) para registrarte. Revisa el campo de fecha de nacimiento.');
    else if (edad(d.fechaNacimiento, hoy) > 110) falla('fechaNacimiento', 'Revisa el campo de fecha de nacimiento: esa fecha no puede ser.');
    const doc = validarDocumentoId(d.documentoId, d.tipoDocumento);
    if (!doc.ok) falla('documentoId', doc.error);
    if (!esFecha(d.caducidadDocumento)) falla('caducidadDocumento', 'En el campo de caducidad del documento hay que escribir una fecha de verdad (día, mes y año).');
    else if (new Date(d.caducidadDocumento + 'T23:59:59') < hoy) falla('caducidadDocumento', 'Tu documento está caducado. Renuévalo antes de registrarte.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(d.correo || '').trim())) falla('correo', 'En el campo de correo electrónico hay que escribir un correo electrónico válido, con @ y un dominio (por ejemplo, nombre@correo.es).');
    const tel = String(d.telefono || '').replace(/[\s-]/g, '');
    if (!/^(\+34)?[6789]\d{8}$/.test(tel)) falla('telefono', 'En el campo de teléfono hay que escribir un teléfono español válido de 9 cifras que empiece por 6, 7, 8 o 9.');
    if (String(d.direccion || '').trim().length < 8) falla('direccion', 'Escribe tu dirección completa en el campo de dirección.');
    if (!d.docAnverso) falla('docAnverso', 'Falta la foto o PDF del anverso de tu documento.');
    if (!d.docReverso) falla('docReverso', 'Falta la foto o PDF del reverso de tu documento.');
    for (const [campo, f] of [['docAnverso', d.docAnverso], ['docReverso', d.docReverso]]) {
      if (f && f.size > 8 * 1024 * 1024) falla(campo, 'Cada documento debe pesar menos de 8 MB.');
      if (f && f.type && !/^(image\/(jpeg|png|webp)|application\/pdf)$/.test(f.type)) falla(campo, 'El documento debe ser foto JPG/PNG o PDF.');
    }
    if (d.docAnversoMeta || d.docReversoMeta) {
      for (const m of evaluarDocumentos(d.docAnversoMeta, d.docReversoMeta))
        falla(/reverso/i.test(m) ? 'docReverso' : 'docAnverso', m);
    }
    if (!d.selfieEnDirecto) falla('selfie', 'Falta tu selfie con la cámara en directo. No vale subir una foto guardada.');
    if (d.rol === 'especialista') {
      const exige = d.colegiacionExigida || d.sector === 'sanidad';
      if (exige && String(d.colegio || '').trim().length < 3) falla('colegio', 'Escribe tu colegio profesional.');
      if (exige && !/^[A-Za-z0-9/-]{3,30}$/.test(String(d.numeroColegiacion || '').trim())) falla('numeroColegiacion', 'Escribe tu número de colegiación válido.');
      if (String(d.negocio || '').trim().length < 2) falla('negocio', 'Falta el nombre de tu negocio o actividad.');
    }
    if (!d.aceptaNormas) falla('normas', 'Acepta las normas de la casa y la privacidad para continuar.');
    return { ok: errores.length === 0, errores, erroresPorCampo: porCampo, tipoDocumento: doc.tipo || null };
  }

  /* Una foto cualquiera NO es un DNI. Heurística honesta en el navegador:
     para fotos que no parecen tarjeta (vertical/cuadrada, pequeña, en blanco,
     misma foto en anverso y reverso). No prueba autenticidad: eso lo hace
     el proveedor externo / revisión humana. Nunca se marca válido aquí. */
  function evaluarDocumento(meta, lado) {
    const errores = [];
    if (!meta) return errores;
    if (meta.type === 'application/pdf') return errores; // PDF: revisión manual, nunca válido automático
    const w = meta.width || 0, h = meta.height || 0;
    if (!w || !h) { errores.push('No se pudo leer la foto del ' + lado + ' de tu documento. Hazla de nuevo, entera y legible.'); return errores; }
    const ratio = w / h;
    if (ratio < 1.25 || ratio > 1.95)
      errores.push('Esa foto no parece el ' + lado + ' de un DNI o NIE: el documento es una tarjeta apaisada. Haz la foto al documento original, entero, sin brillos.');
    if (w < 600 || h < 380)
      errores.push('La foto del ' + lado + ' es demasiado pequeña para leerse. Acércate y hazla de nuevo.');
    if (typeof meta.varianza === 'number' && meta.varianza < 120)
      errores.push('La foto del ' + lado + ' se ve en blanco o sin detalle: no parece un documento. Hazla de nuevo con buena luz.');
    if (typeof meta.detalle === 'number' && meta.detalle < 0.01)
      errores.push('Esa foto no parece el ' + lado + ' de un DNI o NIE: no se ven las letras y datos de una tarjeta. Una foto de una mesa o de casa no vale. Haz la foto al documento original, entero y legible.');
    return errores;
  }
  function evaluarDocumentos(ma, mr) {
    let errores = evaluarDocumento(ma, 'anverso').concat(evaluarDocumento(mr, 'reverso'));
    if (ma && mr && ma.huella && mr.huella && ma.huella === mr.huella)
      errores.push('Has subido la misma foto como anverso y reverso. Hacen falta las dos caras distintas de tu documento.');
    return errores;
  }
  async function metaDeArchivo(file) {
    if (!file) return null;
    const meta = { size: file.size, type: file.type, name: file.name || '' };
    if (file.type === 'application/pdf') return meta;
    try {
      const bmp = await createImageBitmap(file);
      meta.width = bmp.width; meta.height = bmp.height;
      const c = document.createElement('canvas'); c.width = 160; c.height = Math.max(1, Math.round(160 * bmp.height / bmp.width));
      const ctx = c.getContext('2d'); ctx.drawImage(bmp, 0, 0, c.width, c.height);
      const px = ctx.getImageData(0, 0, c.width, c.height).data;
      let suma = 0, suma2 = 0, n = 0, bordes = 0, pares = 0;
      const gris = i => (px[i] + px[i+1] + px[i+2]) / 3;
      for (let i = 0; i < px.length; i += 16) { const g = gris(i); suma += g; suma2 += g * g; n++; }
      for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width - 1; x++) { const i = (y * c.width + x) * 4; pares++; if (Math.abs(gris(i) - gris(i + 4)) > 28) bordes++; }
      const media = suma / n; meta.varianza = suma2 / n - media * media; meta.detalle = pares ? bordes / pares : 0;
      meta.huella = await huella(file.name + ':' + file.size + ':' + bmp.width + 'x' + bmp.height + ':' + Math.round(media * 10));
      if (bmp.close) bmp.close();
    } catch (e) { /* sin meta: evaluarDocumento pedirá repetirla */ }
    return meta;
  }
  async function huella(texto) {
    if (typeof crypto !== 'undefined' && crypto.subtle) {
      const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(texto));
      return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
    }
    let h = 0; for (const c of texto) h = (h * 31 + c.charCodeAt(0)) >>> 0; return 'local-' + h;
  }
  /* Hueco proveedor externo (Facephi/Veriff u otro): se conecta aquí cuando se contrate.
     Hoy devuelve pendiente: nadie queda verificado ni puede publicar. */
  async function verificadorExterno() {
    const prov = typeof window !== 'undefined' && window.CP_VERIFICADOR_EXTERNO;
    if (prov && typeof prov.verificar === 'function') return prov.verificar();
    return { estado: 'pendiente_proveedor', verificado: false };
  }
  async function guardarPendiente(d) {
    if (typeof document !== 'undefined' && d.docAnverso && !d.docAnversoMeta) {
      d = Object.assign({}, d, {
        docAnversoMeta: await metaDeArchivo(d.docAnverso),
        docReversoMeta: await metaDeArchivo(d.docReverso)
      });
    }
    const v = validar(d);
    if (!v.ok) return { ok: false, errores: v.errores, erroresPorCampo: v.erroresPorCampo };
    const ext = await verificadorExterno();
    const registro = {
      rol: d.rol, estado: 'pendiente_revision', puedePublicar: false,
      verificacionExterna: ext.estado, creado: new Date().toISOString(),
      documentoHuella: await huella(norm(d.documentoId)),
      correoHuella: await huella(String(d.correo).trim().toLowerCase()),
      selfieHuella: d.selfieHuella || null, tipoDocumento: v.tipoDocumento
    };
    try {
      const clave = 'cp-registro-pendiente-' + d.rol;
      localStorage.setItem(clave, JSON.stringify(registro));
    } catch (e) { /* sin guardado local, sigue pendiente */ }
    return { ok: true, registro };
  }

  async function subirDocumentosIdentidad(datos, selfieBlob) {
    const db = typeof window !== 'undefined' && window.SCP_SUPABASE;
    if (!db) throw new Error('No se pudo conectar con el servidor seguro. Tu solicitud no se ha enviado.');
    const { data: { session } } = await db.auth.getSession();
    if (!session?.access_token) throw new Error('Inicia sesión para enviar tus documentos de forma privada.');
    const { data: { user }, error: userError } = await db.auth.getUser();
    if (userError || !user) throw new Error('No se pudo comprobar tu cuenta para guardar los documentos.');
    const ext = f => f.type === 'application/pdf' ? 'pdf' : f.type === 'image/png' ? 'png' : f.type === 'image/webp' ? 'webp' : 'jpg';
    const piezas = [
      ['identity_front', datos.docAnverso],
      ['identity_back', datos.docReverso],
      ['selfie', selfieBlob ? new File([selfieBlob], 'selfie-en-directo.jpg', { type: 'image/jpeg' }) : null]
    ];
    for (const [kind, file] of piezas) {
      if (!file) throw new Error('Falta un documento de identidad o el selfie en directo.');
      const path = user.id + '/' + kind + '.' + ext(file); /* ruta fija por tipo: reenviar reemplaza, no duplica */
      const { error: upError } = await db.storage.from('cp-identity-documents').upload(path, file, { contentType: file.type, upsert: true });
      if (upError) throw new Error('No se pudo guardar tu documento de forma privada. Tu solicitud no se ha enviado.');
      const { error: metaError } = await db.from('identity_documents').upsert({
        profile_id: user.id, document_kind: kind, object_path: path,
        file_name: file.name || kind, mime_type: file.type, size_bytes: file.size
      }, { onConflict: 'profile_id,document_kind' });
      if (metaError) throw new Error('Tu documento se guardó pero no llegó a Administración. Tu solicitud no se ha enviado; inténtalo otra vez.');
    }
  }

  function init() {
    const add = (form, rol) => {
      if (!form || form.dataset.cpSeguro) return; form.dataset.cpSeguro = '1';
      const box = document.createElement('fieldset');
      box.className = 'lp-form-section lp-wide';
      box.innerHTML = '<legend>Identidad y seguridad · cuenta pendiente sin publicar</legend>' +
        '<p>Sin estos datos no se avanza. Tu cuenta queda pendiente de revisión y no podrás publicar hasta verificarte. El selfie es solo con cámara en directo.</p>' +
        '<label>Correo electrónico<input name="cpCorreo" type="email" autocomplete="email" required></label>' +
        (rol === 'titular' ? '<label>Dirección completa<input name="cpDireccion" autocomplete="street-address" required></label>' : '') +
        '<label>Fecha de nacimiento<input name="cpNacimiento" type="date" required></label>' +
        (rol === 'titular' ? '<label>DNI o NIE con letra<input name="cpDocumentoId" autocomplete="off" required></label>' : '') +
        '<label>Caducidad del documento<input name="cpCaducidad" type="date" required></label>' +
        '<label>Documento · anverso (foto o PDF)<input name="cpAnverso" type="file" accept="image/jpeg,image/png,image/webp,application/pdf" required></label>' +
        '<label>Documento · reverso (foto o PDF)<input name="cpReverso" type="file" accept="image/jpeg,image/png,image/webp,application/pdf" required></label>' +
        '<div><button type="button" data-cp-camara>Abrir cámara para mi selfie en directo</button>' +
        '<video data-cp-video autoplay playsinline muted hidden style="max-width:100%"></video>' +
        '<button type="button" data-cp-foto hidden>Hacer mi selfie ahora</button>' +
        '<p data-cp-selfie-estado role="status">Selfie pendiente.</p></div>' +
        '<p data-cp-errores role="alert"></p>';
      const submit = form.querySelector('button[type="submit"]');
      form.insertBefore(box, submit);
      let selfieHuella = null, selfieBlob = null, stream = null;
      const video = box.querySelector('[data-cp-video]'), estado = box.querySelector('[data-cp-selfie-estado]');
      box.querySelector('[data-cp-camara]').addEventListener('click', async () => {
        try {
          stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' }, audio: false });
          video.srcObject = stream; video.hidden = false;
          box.querySelector('[data-cp-foto]').hidden = false;
          estado.textContent = 'Cámara abierta. Mira a la cámara y pulsa «Hacer mi selfie ahora».';
        } catch (e) { estado.textContent = 'No se pudo abrir la cámara. Sin selfie en directo no se puede completar el registro.'; }
      });
      box.querySelector('[data-cp-foto]').addEventListener('click', async () => {
        const c = document.createElement('canvas'); c.width = video.videoWidth || 320; c.height = video.videoHeight || 240;
        c.getContext('2d').drawImage(video, 0, 0, c.width, c.height);
        selfieBlob = await new Promise(res => c.toBlob(res, 'image/jpeg', 0.82));
        selfieHuella = await huella(c.toDataURL('image/jpeg', 0.7).slice(0, 200000));
        if (stream) stream.getTracks().forEach(t => t.stop());
        video.hidden = true; estado.textContent = 'Selfie en directo recibido. Queda pendiente de revisión.';
      });
      const NOMBRES_CAMPO = rol === 'titular'
        ? { nombre:'firstName', apellidos:'lastName', telefono:'phone', correo:'cpCorreo', direccion:'cpDireccion', fechaNacimiento:'cpNacimiento', documentoId:'cpDocumentoId', caducidadDocumento:'cpCaducidad', docAnverso:'cpAnverso', docReverso:'cpReverso', normas:'privacyRead' }
        : { nombre:'name', apellidos:'name', telefono:'phone', correo:'cpCorreo', direccion:'address', fechaNacimiento:'cpNacimiento', documentoId:'identityNumber', caducidadDocumento:'cpCaducidad', docAnverso:'cpAnverso', docReverso:'cpReverso', colegio:'college', numeroColegiacion:'collegeNumber', negocio:'businessName', normas:'privacyRead' };
      const pintarErroresCampo = porCampo => {
        form.querySelectorAll('[data-cp-error-campo]').forEach(n => n.remove());
        form.querySelectorAll('[aria-invalid="true"]').forEach(n => n.removeAttribute('aria-invalid'));
        let primero = null;
        for (const [campo, mensajes] of Object.entries(porCampo || {})) {
          const destino = campo === 'selfie' ? box.querySelector('[data-cp-selfie-estado]') : form.elements[NOMBRES_CAMPO[campo]];
          if (!destino) continue;
          const aviso = document.createElement('p');
          aviso.setAttribute('data-cp-error-campo', campo);
          aviso.setAttribute('role', 'alert');
          aviso.style.cssText = 'color:#8c1030;font-weight:800;font-size:19px;margin:8px 0 0';
          aviso.textContent = '⚠️ ' + mensajes.join(' ');
          (destino.closest('label') || destino).after(aviso);
          if (destino.setAttribute) destino.setAttribute('aria-invalid', 'true');
          if (!primero) primero = aviso;
        }
        if (primero) primero.scrollIntoView({ block: 'center' });
      };
      form.addEventListener('submit', async ev => {
        if (form.dataset.cpSeguroOk === '1') return; /* ya validado: sigue al servidor */
        ev.preventDefault(); ev.stopImmediatePropagation();
        const g = n => (form.elements[n] ? form.elements[n].value : '');
        const file = n => (form.elements[n] && form.elements[n].files && form.elements[n].files[0]) || null;
        const datos = rol === 'titular' ? {
          rol, nombre: g('firstName'), apellidos: g('lastName'), telefono: g('phone'),
          correo: g('cpCorreo'), direccion: g('cpDireccion'), fechaNacimiento: g('cpNacimiento'),
          documentoId: g('cpDocumentoId'), tipoDocumento: 'DNI/NIE', caducidadDocumento: g('cpCaducidad'),
          docAnverso: file('cpAnverso'), docReverso: file('cpReverso'),
          selfieEnDirecto: !!selfieHuella, selfieHuella, aceptaNormas: form.elements.privacyRead.checked
        } : {
          rol, nombre: (g('name') || '').split(/\s+/)[0], apellidos: (g('name') || '').split(/\s+/).slice(1).join(' '),
          telefono: g('phone'), correo: g('cpCorreo'),
          direccion: g('address'), fechaNacimiento: g('cpNacimiento'),
          documentoId: g('identityNumber'), tipoDocumento: g('identityType'), caducidadDocumento: g('cpCaducidad'),
          docAnverso: file('cpAnverso'), docReverso: file('cpReverso'),
          selfieEnDirecto: !!selfieHuella, selfieHuella, aceptaNormas: form.elements.privacyRead.checked,
          colegio: g('college'), numeroColegiacion: g('collegeNumber'),
          colegiacionExigida: form.elements.registrationRequired.checked, sector: g('sector'), negocio: g('businessName')
        };
        const r = await guardarPendiente(datos);
        const errBox = box.querySelector('[data-cp-errores]');
        if (!r.ok) { pintarErroresCampo(r.erroresPorCampo); errBox.textContent = 'No se puede avanzar: hay campos mal. Cada aviso está junto al campo que tienes que corregir.'; return; }
        errBox.textContent = 'Guardando tu documento y tu selfie de forma privada para Administración…';
        try { await subirDocumentosIdentidad(datos, selfieBlob); }
        catch (e) { errBox.textContent = e.message || 'No se pudieron guardar tus documentos. Tu solicitud no se ha enviado.'; errBox.scrollIntoView({ block: 'center' }); return; }
        errBox.textContent = 'Documentos guardados de forma privada. Enviando tu solicitud a Canal Puente: quedará PENDIENTE en Administración. Tu documento aún no está verificado ni aceptado como válido y no podrás publicar fuera hasta que Administración lo revise.';
        form.dataset.cpSeguroOk = '1';
        form.requestSubmit();
      }, true);
    };
    const run = () => { add(document.getElementById('holder-application'), 'titular'); add(document.getElementById('specialist-application'), 'especialista'); };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run); else run();
  }
  return { validar, validarDocumentoId, edad, guardarPendiente, verificadorExterno, evaluarDocumento, evaluarDocumentos, metaDeArchivo, init };
});
