/* Ejemplos PRUEBA del Administrador: inventados, solo en esta pantalla.
   No se guardan, no son personas reales y no tocan cuentas de verdad. */
(() => {
  const solicitudes = [
    { nombre: 'María Ejemplo', rol: 'Titular · busca dentista', estado: 'ESPERANDO', detalle: 'DNI subido · foto en directo hecha · correo confirmado' },
    { nombre: 'Clínica Sonrisa Ejemplo', rol: 'Especialista · Odontología', estado: 'ESPERANDO', detalle: 'Colegiación subida · seguro subido · contrato sin firmar' },
    { nombre: 'Ahmed Ejemplo', rol: 'Titular · busca abogado', estado: 'ESPERANDO', detalle: 'DNI subido · falta foto en directo' },
    { nombre: 'Lucía Ejemplo', rol: 'Especialista · Medicina privada', estado: 'PIDE BAJA', detalle: 'Ya estaba dentro y pide irse. Tú confirmas su baja.' },
  ];
  const anuncios = [
    { titulo: 'Busco implante dental', quien: 'Titular de prueba', precio: 'Presupuesto: 900–1.200 €', estado: 'ESPERANDO TU SÍ' },
    { titulo: 'Ofrezco limpieza dental', quien: 'Especialista de prueba', precio: 'Precio cerrado: 45 €', estado: 'ESPERANDO TU SÍ' },
    { titulo: 'Busco abogado de familia', quien: 'Titular de prueba', precio: 'Presupuesto: 300–500 €', estado: 'PUBLICADO EN EJEMPLO' },
  ];
  const personas = [
    { nombre: 'Sara Ejemplo', rol: 'Titular', estado: 'DENTRO', detalle: '1 anuncio activo · sin incidencias' },
    { nombre: 'Despacho Ejemplo', rol: 'Especialista · Derecho', estado: 'DENTRO', detalle: '2 ofertas activas · 5 estrellas de ejemplo' },
    { nombre: 'Persona Bloqueada Ejemplo', rol: 'Especialista', estado: 'BLOQUEADA', detalle: 'Ejemplo de fraude confirmado: fuera del ecosistema' },
  ];
  const esc = s => s.replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  function tarjeta(x, botones) {
    return `<article class="cp-ejemplo">
      <p><span class="cp-chip cp-chip--prueba">PRUEBA · INVENTADO</span>
      <span class="cp-chip cp-chip--espera">${esc(x.estado)}</span></p>
      <h4>${esc(x.nombre || x.titulo)}</h4>
      <p><strong>${esc(x.rol || x.quien)}</strong></p>
      <p>${esc(x.detalle || x.precio)}</p>
      ${botones ? `<div class="cp-ejemplo-botones">
        <button type="button" data-accion="✅ Alta de ejemplo: entraría">✅ Dar de alta (ejemplo)</button>
        <button type="button" data-accion="🚫 Denegado de ejemplo: no entraría">🚫 Denegar (ejemplo)</button>
        <button type="button" data-accion="⬇️ Baja de ejemplo: saldría">⬇️ Dar de baja (ejemplo)</button>
        <button type="button" data-accion="⛔ Bloqueo de ejemplo: fuera sin volver">⛔ Bloquear (ejemplo)</button>
      </div><p class="cp-ejemplo-resultado" role="status" aria-live="polite"></p>` : ''}
    </article>`;
  }
  const poner = (id, lista, botones) => {
    const el = document.getElementById(id);
    if (el) el.innerHTML = lista.map(x => tarjeta(x, botones)).join('');
  };
  poner('cp-ejemplos-solicitudes', solicitudes, true);
  poner('cp-ejemplos-anuncios', anuncios, true);
  poner('cp-ejemplos-personas', personas, false);
  document.addEventListener('click', e => {
    const b = e.target.closest('.cp-ejemplo-botones button');
    if (!b) return;
    const r = b.closest('.cp-ejemplo').querySelector('.cp-ejemplo-resultado');
    if (r) r.textContent = b.dataset.accion + ' (solo ejemplo, nadie real ha cambiado)';
  });
})();
