#!/usr/bin/env node
// Recorrido canario extremo a extremo Canal Puente.
// Uso: CP_BASE_URL=https://... CP_CANARY_TITULAR_TOKEN=... CP_CANARY_ESPECIALISTA_TOKEN=... node scripts/canary-e2e.mjs
// Sin tokens solo comprueba rutas públicas y panel antiguo cerrado. Nunca pide contraseñas.
const base = (process.env.CP_BASE_URL || 'https://servicios-canal-puente-pi.vercel.app').replace(/\/$/, '');
const titular = process.env.CP_CANARY_TITULAR_TOKEN || '';
const especialista = process.env.CP_CANARY_ESPECIALISTA_TOKEN || '';
const fail = [];
const check = (name, ok, detail='') => { console.log(`${ok?'OK':'FALLO'} · ${name}${detail?' · '+detail:''}`); if(!ok) fail.push(name); };
async function call(path, {token='', method='GET', body}={}) {
  const r = await fetch(base+path, {method, headers:{'Content-Type':'application/json', ...(token?{Authorization:'Bearer '+token}:{})}, body: body?JSON.stringify(body):undefined, signal:AbortSignal.timeout(15000)});
  const text = await r.text(); let data; try{data=JSON.parse(text)}catch{data={text}}
  return {status:r.status, data, text};
}
const leak = x => /public_name|specialist_display_name":"[^"]|titular_display_name":"[^"]|@|whatsapp/i.test(JSON.stringify(x));
// Público: feed sin identidad
let r = await call('/api/marketplace/feed');
check('feed público responde', r.status===200, String(r.status));
if (r.status===200) { check('feed items es lista', Array.isArray(r.data.items)); check('feed solo aceptados: ofertas y solicitudes, sin otros tipos', (r.data.items||[]).every(i=>['offer','demand'].includes(i.kind))); check('feed sin descripcion completa', (r.data.items||[]).every(i=>!('description' in i))); check('feed sin nombres/contacto', !leak(r.data.items||[])); }
// Panel antiguo cerrado incluso con sesión canario
for (const [name,path,token] of [
  ['admin/dashboard cerrado','/api/portal/admin/dashboard',titular],
  ['admin/queue cerrado','/api/marketplace/admin/queue',titular],
  ['admin/access cerrado','/api/portal/admin/access',titular],
  ['marketplace mine antiguo cerrado','/api/marketplace/mine',titular],
  ['marketplace listings antiguo cerrado','/api/marketplace/listings',titular],
]) { r=await call(path,{token}); check(name, token ? [403,409].includes(r.status) : r.status===401, String(r.status)); check(name+' sin especialistas',!leak(r.data)); }
// Negativo sin sesión: decisiones y subida deben estar cerradas (401).
for (const [name,path] of [
  ['admin/decision sin sesión','/api/marketplace/admin/decision'],
  ['admin/doc-url sin sesión','/api/marketplace/admin/doc-url'],
  ['order-space sin sesión','/api/marketplace/order-space'],
  ['order-document sin sesión','/api/marketplace/order-document'],
  ['application-resubmit sin sesión','/api/marketplace/application-resubmit'],
  ['subir-documento sin sesión','/api/portal/admin/direct-especialista/subir-documento'],
]) { r=await call(path,{method:'POST',body:{}}); check(name,r.status===401,String(r.status)); }
// Fuente única de contratos en vivo: borrador Canal Puente, cero comisiones.
r = await call('/assets/cp-contratos-fuente.js');
check('fuente contratos servida', r.status===200, String(r.status));
if (r.status===200) {
  check('contrato borrador Canal Puente', /CANAL PUENTE/.test(r.text) && /BORRADOR PENDIENTE DE REVISIÓN LEGAL/.test(r.text));
  check('contrato cero comisiones sin nombre viejo', /CERO COMISIONES/.test(r.text) && !/Contrato_LEXPUENTE|LEXPUENTE Sanidad/.test(r.text));
}
if (!titular || !especialista) {
  console.log('CANARIO PARCIAL: faltan tokens canario en entorno; no se inventan cuentas ni contraseñas. Solo se probó lo público y lo negativo sin sesión.'); fail.push('canario parcial sin tokens');
} else {
  r=await call('/api/marketplace/safe-offers',{token:titular});
  check('safe-offers titular canario',r.status===200,String(r.status));
  if(r.status===200) check('safe-offers sin identidad',!leak(r.data.items||[]));
  r=await call('/api/marketplace/safe-requests',{token:especialista});
  check('safe-requests especialista canario',r.status===200,String(r.status));
  if(r.status===200) check('safe-requests sin identidad',!leak(r.data.items||[]));
  r=await call('/api/portal/dashboard',{token:titular});
  check('dashboard antiguo responde cerrado o sin directorio', [401,403,409].includes(r.status) || !(r.data.specialistChoices||[]).length, String(r.status));
  r=await call('/api/marketplace/my-orders',{token:titular});
  check('my-orders titular canario',r.status===200,String(r.status));
  const orders=r.data.items||[];
  if(process.env.CP_CANARY_FULL==='1') check('hay expediente canario de prueba',orders.some(o=>o.is_test));
  for(const o of orders.filter(x=>x.financial_status==='UNPAID'&&x.status!=='CANCELADO')){
    check('expediente sin nombres antes pago real',!o.specialist_display_name&&!o.titular_display_name,o.id);
    check('my-orders sin UUID contraparte',!('titular_id' in o)&&!('specialist_id' in o),o.id);
    if(o.is_test) check('prueba canario 1 euro no cobrado',o.total_cents<=100,o.id);
    const space=await call('/api/marketplace/order-space',{token:titular,method:'POST',body:{orderId:o.id}});
    if(!o.is_test) check('espacio cerrado sin pago',space.status===403,o.id);
    const pay=o.is_test?await call('/api/marketplace/order-test-pay',{token:titular,method:'POST',body:{orderId:o.id,confirmTest:'PRUEBA SIN DINERO REAL'}}):{status:0};
    if(o.is_test) { check('pago prueba solo canario', [200,409].includes(pay.status), String(pay.status)); const space2=await call('/api/marketplace/order-space',{token:titular,method:'POST',body:{orderId:o.id}}); check('espacio de prueba abre tras pago de prueba', space2.status===200, String(space2.status)); }
    // No se intenta pago de prueba sobre expedientes reales: solo canario.
  }
}
if(fail.length){console.error('CANARIO CON FALLOS:',fail.join(', '));process.exit(1)}
console.log(fail.length?'CANARIO CON FALLOS':'CANARIO OK');
