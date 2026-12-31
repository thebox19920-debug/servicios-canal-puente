// Canal Puente · Datos reales de la Cuenta Cliente.
// Primer apartado de la activación por etapas (orden de Aina, 2026-12-31):
// los datos de la cuenta.
//
// Si hay una sesión real de Supabase, la cabecera de la cuenta y la zona de
// tarjetas muestran datos CALCULADOS de la base de datos, no escritos a mano:
//   · Antigüedad: desde la fecha de registro (profiles.created_at).
//   · Mis anuncios: número real de solicitudes de la cuenta.
//   · Servicios contratados: número real de encargos aceptados o más allá.
//   · Puntos: servicios × 100.
//   · Nivel de tarjeta: bandas vigentes (Bronce 10–19, Plata 20–29,
//     Oro 30–39, Diamante 40 o más), activado con CP_TARJETA.setNivel.
//     La tarjeta comprada se mantiene: si la compra guardada es mayor que
//     la ganada por servicios, manda la comprada.
//
// Sin sesión (la cuenta de ejemplo que revisa Aina), este archivo NO toca
// nada: la página se ve y se comporta exactamente igual que sin él.
// Cualquier fallo (sin claves, sin red, función aún no aplicada en
// Supabase) se resuelve en silencio y sin mostrar números inventados:
// si la función cp_mis_datos aún no existe, se leen solo el perfil y las
// solicitudes, que es lo que RLS deja ver directamente, y los servicios
// se quedan como están hasta que la función esté aplicada.
(function () {
  'use strict';

  var NIVELES = ['bronce', 'plata', 'oro', 'diamante'];
  var NOMBRES = { bronce: 'Bronce', plata: 'Plata', oro: 'Oro', diamante: 'Diamante' };
  var EMOJIS = { bronce: '🥉', plata: '🥈', oro: '🥇', diamante: '💎' };
  var UMBRALES = { bronce: 10, plata: 20, oro: 30, diamante: 40 };

  function $(id) { return document.getElementById(id); }
  function esc(t) {
    return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  // Miles con punto, como ya se ven en la cuenta (1.240, 2.000): a mano para
  // que salga igual en todos los navegadores, sin depender del idioma del sistema.
  function fmt(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.'); }

  function nivelPorServicios(servicios) {
    var nivel = null;
    for (var i = 0; i < NIVELES.length; i++) {
      if (servicios >= UMBRALES[NIVELES[i]]) nivel = NIVELES[i];
    }
    return nivel;
  }

  function textoAntiguedad(iso) {
    var f = new Date(iso);
    if (isNaN(f.getTime())) return null;
    var hoy = new Date();
    var meses = (hoy.getFullYear() - f.getFullYear()) * 12 + (hoy.getMonth() - f.getMonth());
    if (hoy.getDate() < f.getDate()) meses--;
    if (meses < 0) meses = 0;
    if (meses === 0) return 'Menos de un mes';
    if (meses < 12) return meses + (meses === 1 ? ' mes' : ' meses');
    var anos = Math.floor(meses / 12), resto = meses % 12;
    var t = anos + (anos === 1 ? ' año' : ' años');
    if (resto) t += ' y ' + resto + (resto === 1 ? ' mes' : ' meses');
    return t;
  }

  function aplicar(d) {
    if (!d || !d.registrado_el) return;
    var antiguedad = textoAntiguedad(d.registrado_el);

    if (d.nombre) {
      var h1 = document.querySelector('.perfil-abierto-nombre');
      if (h1) h1.textContent = d.nombre;
      // El mismo nombre en todos los sitios de la titular (norma de Aina,
      // 2026-12-31): datos, tarjetas y anuncios no pueden decir otro.
      document.querySelectorAll('.nombre-titular-dyn').forEach(function (el) {
        el.textContent = d.nombre;
      });
    }
    if (antiguedad && $('cuenta-antiguedad')) $('cuenta-antiguedad').textContent = antiguedad;
    if (typeof d.anuncios === 'number' && $('cuenta-mis-anuncios-num')) {
      $('cuenta-mis-anuncios-num').textContent = String(d.anuncios);
    }

    // Sin número real de servicios no se toca nada de puntos ni tarjetas:
    // mejor lo de siempre que un cero inventado.
    if (typeof d.servicios !== 'number') return;
    var servicios = d.servicios;
    var puntos = servicios * 100;

    if ($('cuenta-puntos')) $('cuenta-puntos').textContent = fmt(puntos);
    if ($('cuenta-servicios-num')) $('cuenta-servicios-num').textContent = String(servicios);

    // La tarjeta comprada se mantiene: manda el nivel mayor entre el
    // ganado por servicios y el comprado que la página ya guardó.
    var ganado = nivelPorServicios(servicios);
    var comprado = null, bloqueada = false;
    try {
      var est = JSON.parse(localStorage.getItem('cp-tarjeta-estado') || 'null');
      if (est) {
        if (est.modo === 'compra' && est.nivel && NIVELES.indexOf(est.nivel) >= 0) comprado = est.nivel;
        if (est.bloqueada) bloqueada = true;
      }
    } catch (e) { /* sin compra guardada */ }
    var nivel = ganado;
    if (comprado && (!nivel || NIVELES.indexOf(comprado) > NIVELES.indexOf(nivel))) nivel = comprado;

    if ($('cuenta-nivel')) $('cuenta-nivel').textContent = nivel ? NOMBRES[nivel] : 'Sin tarjeta';

    // Si la tarjeta está bloqueada por pérdida, la página ya la restauró
    // bloqueada: no se llama a setNivel para no borrar ese estado.
    if (!bloqueada && window.CP_TARJETA && typeof window.CP_TARJETA.setNivel === 'function') {
      try { window.CP_TARJETA.setNivel(nivel, servicios); } catch (e) { /* la zona queda como está */ }
    }

    var prog = document.querySelector('.tarjetas-progreso');
    if (prog) {
      prog.innerHTML = 'Tú llevas <strong>' + servicios + ' servicios</strong> y <strong>' +
        fmt(puntos) + ' puntos</strong> en este año.';
    }

    var linea = $('tarjeta-datos-linea');
    if (linea) {
      linea.innerHTML = esc(d.nombre || '') + ' · Antigüedad: <strong>' + esc(antiguedad || '') +
        '</strong> · Servicios dentro: <strong>' + servicios + '</strong> · Puntos: <strong>' +
        fmt(puntos) + '</strong>';
    }
    var nivelLinea = $('tarjeta-nivel-nombre');
    if (nivelLinea) {
      nivelLinea.textContent = nivel ? (EMOJIS[nivel] + ' Nivel ' + NOMBRES[nivel]) : 'Sin tarjeta todavía';
    }
    var progLinea = $('tarjeta-progreso-linea'), progBarra = $('tarjeta-progreso-barra');
    if (progLinea && progBarra) {
      var siguiente = null;
      for (var i = 0; i < NIVELES.length; i++) {
        if (servicios < UMBRALES[NIVELES[i]]) { siguiente = NIVELES[i]; break; }
      }
      if (!siguiente) {
        progLinea.textContent = 'Ya tienes el nivel máximo: Diamante.';
        progBarra.style.width = '100%';
      } else {
        var meta = UMBRALES[siguiente] * 100;
        progLinea.textContent = 'Progreso a ' + NOMBRES[siguiente] + ': ' + fmt(puntos) +
          ' de ' + fmt(meta) + ' puntos';
        progBarra.style.width = Math.min(100, Math.round(puntos / meta * 100)) + '%';
      }
    }
  }

  function arrancar() {
    var cfg = window.SCP_SUPABASE_CONFIG || {};
    if (!window.supabase || !window.supabase.createClient) return;
    if (!/^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(cfg.SUPABASE_URL || '')) return;
    if (!cfg.SUPABASE_ANON_KEY || cfg.SUPABASE_ANON_KEY.indexOf('PEGA_AQUI') === 0) return;

    var db = window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
    });

    db.auth.getSession().then(function (res) {
      var session = res && res.data ? res.data.session : null;
      if (!session || !session.user) return; // cuenta de ejemplo: no se toca nada
      var user = session.user;

      db.rpc('cp_mis_datos').then(function (r) {
        if (!r.error && r.data && r.data.ok) { aplicar(r.data); return; }
        // La función aún no está aplicada en Supabase: respaldo con lo que
        // RLS deja leer directamente (perfil propio y solicitudes propias).
        // Los servicios NO se leen así a propósito: service_orders es de
        // lectura ADMIN por RLS y un conteo directo daría cero, que sería
        // un número falso en pantalla.
        db.from('profiles')
          .select('created_at, display_name, first_name, last_name')
          .eq('id', user.id)
          .maybeSingle()
          .then(function (p) {
            if (p.error || !p.data) return;
            var nombre = (p.data.display_name || '').trim() ||
              ((p.data.first_name || '') + ' ' + (p.data.last_name || '')).trim() || null;
            db.from('service_requests')
              .select('id', { count: 'exact', head: true })
              .eq('titular_id', user.id)
              .neq('status', 'DRAFT')
              .then(function (s) {
                aplicar({
                  registrado_el: p.data.created_at,
                  nombre: nombre,
                  anuncios: typeof s.count === 'number' ? s.count : null,
                  servicios: null
                });
              });
          });
      });
    }).catch(function () { /* en silencio: la cuenta queda como está */ });
  }

  try {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', function () { try { arrancar(); } catch (e) {} });
    } else {
      arrancar();
    }
  } catch (e) { /* en silencio siempre */ }
})();
