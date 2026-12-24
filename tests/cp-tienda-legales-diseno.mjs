import assert from 'node:assert';import fs from 'node:fs';
const read=f=>fs.readFileSync(f,'utf8');
// Legales: borrador claro en las 4 páginas
for(const f of ['web/aviso-legal.html','web/privacidad.html','web/cookies.html','web/condiciones.html']){
  assert(read(f).includes('BORRADOR PENDIENTE DE REVISIÓN LEGAL POR SECTOR'),f);
}
const cond=read('web/condiciones.html');
assert(cond.includes('Cero comisiones'),'condiciones: cero comisiones');
assert(cond.includes('nunca se liberará por fases'),'condiciones: sin liberar por fases');
assert(cond.includes('no existe ningún precio de salida'),'condiciones: sin precio de salida');
assert(cond.includes('Tienda (sin venta todavía)'),'condiciones: tienda sin venta');
assert(cond.includes('precio y periodicidad todavía por cerrar'),'condiciones: tranquilidad sin precio cerrado');
assert(!cond.includes('en un único pago anual, con dos consultas de hasta 15 minutos'),'condiciones: fuera periodicidad inventada');
const priv=read('web/privacidad.html');
assert(priv.includes('no es una verificación profesional de identidad'),'privacidad: identidad honesta');
assert(read('web/cookies.html').includes('demostración de pago (Sandbox, sin dinero real)'),'cookies: sandbox');
// Firma: el borrador no se firma
const firmar=read('web/firmar-contrato.html');
assert(firmar.includes('Firma no disponible todavía'),'firmar: botón desactivado');
assert(firmar.includes('id="signature-submit" disabled'),'firmar: submit disabled');
assert(!firmar.includes('Firmo electrónicamente ambos documentos'),'firmar: fuera consentimiento de firma');
// Cuentas: nada de proveedores con acuerdo real
assert(!read('web/assets/cp-tramo-cuentas-tienda.js').includes('con acuerdo real'),'tienda cuentas: sin acuerdo real');
// Docs de pago: cero comisiones, sin nombre antiguo en la comisión
for(const f of ['docs/OPP-PAGO-PROTEGIDO.md','docs/PAGOS-Y-CONEXIONES.md']){
  assert(!read(f).includes('comisión de LEXPUENTE'),f);
}
assert(read('docs/OPP-PAGO-PROTEGIDO.md').includes('mínimo 1 mes probando'),'OPP: implantes 1 mes');
// Tienda: consultar no es comprar
const tienda=read('web/tienda.html');
assert(!tienda.includes('Consultar producto →'),'tienda: fuera consultar producto');
assert(tienda.includes('Consultar sin comprar →'),'tienda: consultar sin comprar');
assert(!tienda.includes('/contratar?servicio=producto-'),'tienda: productos no van a contratar');
assert(tienda.includes('Consultar un producto no es pedirlo, reservarlo ni pagarlo'),'tienda: aviso claro');
assert(!tienda.includes('Fotografía de referencia:'),'tienda: alts honestos');
// Áreas: ningún precio concreto sin cerrar en el HTML
for(const f of fs.readdirSync('web/areas').filter(x=>x.endsWith('.html'))){
  assert(!/[0-9]\s*€/.test(read('web/areas/'+f)),'áreas sin precios: '+f);
}
// Cuenta Titular de ejemplo: maqueta honesta, sin «protegido»
const tit=read('web/cuenta-titular.html');
assert(!tit.includes('en custodia, protegido'),'titular: fuera protegido');
assert(tit.includes('las notificaciones al móvil todavía no están conectadas'),'titular: aviso notificaciones');
console.log('cp-tienda-legales-diseno ok');
