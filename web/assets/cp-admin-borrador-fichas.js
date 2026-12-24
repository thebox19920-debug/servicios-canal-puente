/* Canal Puente · autoguardado de fichas de alta en Administración.
   Guarda borrador en este dispositivo 48 h para que recargar no borre lo escrito.
   Nunca guarda DNI/NIE/pasaporte completo, NIF, contraseñas, documentos ni firma. */
(function () {
  'use strict';
  var CADUCA_MS = 48 * 60 * 60 * 1000;
  var FICHAS = [
    { formId: 'portal-invite', clave: 'cp-admin-borrador-especialista-v1', nombre: 'Especialista',
      campos: ['name','identityType','address','phone','email','profession','college','collegeNumber',
        'registrationRequired','businessName','businessLegalName','businessAddress','businessActivity',
        'registrationNumber','requiresLicense','sector','founderName','founderEmail'] },
    { formId: 'cp-alta-titular', clave: 'cp-admin-borrador-titular-v1', nombre: 'Titular',
      campos: ['firstName','lastName','city','address','email','phone','contactPreference',
        'interestArea','serviceLocation','requestSummary','identityType','identityExpiry'] }
  ];
  var PROHIBIDO = /password|contrasena|contraseña|codigo|código|dni|nie|pasaporte|identitynumber|founderidentity|businesstaxid|taxid|firma|signature/i;

  function leer(clave) {
    try {
      var raw = localStorage.getItem(clave);
      if (!raw) return null;
      var d = JSON.parse(raw);
      if (!d || !d.guardadoEn || Date.now() - d.guardadoEn > CADUCA_MS) { localStorage.removeItem(clave); return null; }
      return d;
    } catch (e) { return null; }
  }
  function hora(ts) {
    var f = new Date(ts);
    return ('0' + f.getHours()).slice(-2) + ':' + ('0' + f.getMinutes()).slice(-2);
  }
  function aviso(form, texto, clave) {
    var box = form.querySelector('[data-cp-borrador-aviso]');
    if (!box) {
      box = document.createElement('p');
      box.setAttribute('data-cp-borrador-aviso', '1');
      box.setAttribute('role', 'status');
      box.style.cssText = 'font-size:20px;line-height:1.5;background:#fff3cd;color:#002e2e;border:2px solid #b8860b;border-radius:14px;padding:14px;margin:12px 0';
      form.insertBefore(box, form.firstChild);
    }
    box.textContent = texto + ' ';
    var b = document.createElement('button');
    b.type = 'button'; b.textContent = 'Borrar borrador';
    b.style.cssText = 'min-height:64px;font-size:20px;font-weight:800;padding:10px 18px;border-radius:12px';
    b.addEventListener('click', function () {
      try { localStorage.removeItem(clave); } catch (e) {}
      var f = box.closest('form'); if (f) f.dataset.cpBorradorBorrado = '1';
      box.remove();
    });
    box.appendChild(b);
  }

  FICHAS.forEach(function (ficha) {
    var form = document.getElementById(ficha.formId);
    if (!form) return;
    var temporizador = null;
    var borradoExpreso = false;

    function guardar() {
      if (borradoExpreso || form.dataset.cpBorradorBorrado === '1') return;
      var campos = {}, hayAlgo = false, adjuntos = [];
      ficha.campos.forEach(function (nombre) {
        if (PROHIBIDO.test(nombre)) return;
        var el = form.elements[nombre];
        if (!el) return;
        var valor = el.type === 'checkbox' ? !!el.checked : String(el.value || '');
        campos[nombre] = valor;
        if (valor === true || (typeof valor === 'string' && valor.trim())) hayAlgo = true;
      });
      Array.prototype.forEach.call(form.querySelectorAll('input[type="file"]'), function (el) {
        if (el.files && el.files.length) adjuntos.push(el.name || 'documento');
      });
      try {
        if (!hayAlgo) { localStorage.removeItem(ficha.clave); return; }
        var datos = { v: 1, guardadoEn: Date.now(), campos: campos, documentosAdjuntos: adjuntos };
        localStorage.setItem(ficha.clave, JSON.stringify(datos));
        aviso(form, 'Borrador de ' + ficha.nombre + ' guardado en este dispositivo a las ' + hora(datos.guardadoEn) + (ficha.nombre === 'Titular' ? '. Al volver, revisa los datos antes de dar el alta.' : '. No se guarda el número de identificación completo ni los documentos: al volver, escríbelo y adjunta otra vez los PDF.'), ficha.clave);
      } catch (e) { /* sin espacio o sin permiso: la ficha sigue funcionando */ }
    }
    function programar() { clearTimeout(temporizador); temporizador = setTimeout(guardar, 400); }
    form.addEventListener('input', function () { borradoExpreso = false; programar(); });
    form.addEventListener('change', programar);
    window.addEventListener('pagehide', guardar);
    document.addEventListener('visibilitychange', function () { if (document.hidden) guardar(); });

    var previo = leer(ficha.clave);
    if (previo && previo.campos) {
      var restaurado = false;
      ficha.campos.forEach(function (nombre) {
        if (PROHIBIDO.test(nombre)) return;
        var el = form.elements[nombre];
        if (!el || !(nombre in previo.campos)) return;
        if (el.type === 'checkbox') { if (!el.checked && previo.campos[nombre]) { el.checked = true; restaurado = true; } return; }
        if (!String(el.value || '').trim() && String(previo.campos[nombre] || '').trim()) {
          if (el.tagName === 'SELECT' && !Array.prototype.some.call(el.options, function (o) { return o.value === previo.campos[nombre]; })) return;
          el.value = previo.campos[nombre]; restaurado = true;
        }
      });
      if (restaurado) {
        FICHAS.forEach(function (otra) { if (otra.formId !== ficha.formId) { var of = document.getElementById(otra.formId); if (of) of.hidden = true; } });
        form.hidden = false;
        aviso(form, 'He recuperado tu borrador de ' + ficha.nombre + ' de las ' + hora(previo.guardadoEn) + (ficha.nombre === 'Titular' ? '. Revisa los datos antes de dar el alta.' : '. Falta escribir el número de identificación completo y adjuntar otra vez los documentos PDF' + (previo.documentosAdjuntos && previo.documentosAdjuntos.length ? ' (' + previo.documentosAdjuntos.join(', ') + ')' : '') + '.'), ficha.clave);
        form.dispatchEvent(new Event('change', { bubbles: true }));
      }
    }
  });

  window.cpBorrarBorradorFicha = function (formId) {
    FICHAS.forEach(function (f) {
      if (f.formId === formId) { try { localStorage.removeItem(f.clave); } catch (e) {} }
    });
  };
})();
