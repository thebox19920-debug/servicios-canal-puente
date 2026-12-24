import assert from 'node:assert';import fs from 'node:fs';
const read=p=>fs.readFileSync(new URL('../'+p,import.meta.url),'utf8');
const h=read('web/administracion.html'),c=read('web/assets/cp-administracion-diseno.css'),
 app=read('web/assets/scp-supabase-app.js'),reg=read('web/assets/cp-registro-seguro.js'),
 tit=read('web/assets/cp-alta-titular.js'),api=read('api/portal-admin.js');
// Luminoso, no opaco: fondo crema, tarjetas blancas, una cosa por bloque
assert(h.includes('cp-administracion-diseno.css?v=20261224-fuente-unica'));
assert(c.includes('#fff9e9')&&c.includes('background:#fff')&&c.includes('font-size:20px')&&c.includes('min-height:64px'));
assert(!c.includes('backdrop-filter')&&!c.includes('rgba(255,249,233,.06)'));
// Aviso y contadores vivos dentro del botón, sin prometer notificaciones al móvil
for(const x of ['cp-admin-aviso','cp-admin-alert-text','cp-count-solicitudes','cp-count-anuncios','cp-count-personas','cp-admin-refresh','notificaciones al móvil todavía no están conectadas'])assert(h.includes(x),x);
assert(app.includes("setCount('cp-count-solicitudes',pending.filter(p=>!p.is_canary).length)")) // canarios aparte, no cuentan;
assert(app.includes('cp-hay-avisos')&&app.includes('30000'));
// Solicitudes reales en su apartado, no dentro de anuncios
assert(h.indexOf('id="cp-solicitudes-reales"')>h.indexOf('id="solicitudes"'));
assert(h.indexOf('id="cp-solicitudes-reales"')<h.indexOf('id="scp-marketplace-admin"'));
assert(app.includes("getElementById('cp-solicitudes-reales')")&&app.includes('solicitudesHost.append(card)'));
// Registro de la página llega al servidor, no se queda en el navegador
assert(reg.includes('cpSeguroOk')&&reg.includes('form.requestSubmit()'));
assert(app.includes("k.startsWith('cp')")&&app.includes('identidadEstado'));
// Ficha Especialista protagonista y primera; Titular equivalente completa
assert(h.indexOf('id="portal-invite"')<h.indexOf('id="solicitudes"'));
assert(h.indexOf('Alta de Especialista')<h.indexOf('Alta de Titular'));
for(const x of ['FICHA PRINCIPAL','1. Persona responsable del negocio','2. Datos del negocio','4. Documentación del negocio','FICHA EQUIVALENTE','1. Persona Titular','2. Contacto','3. Qué busca','5. Normas de la casa'])assert(h.includes(x),x);
assert(!h.includes('<form id="portal-invite" class="notice" hidden>'));
assert(tit.includes('interestArea')&&api.includes('requestSummary'));
// Acciones claras y ejemplos separados
for(const x of ['✅ Dar de alta','🚫 Denegar','⬇️ Dar de baja','⛔ Bloquear','Ver ejemplos inventados'])assert(h.includes(x),x);
assert(app.includes("'⬇️ Dar de baja'")&&app.includes("'⛔ Bloquear'"));
// Honestidad
assert(h.includes('custodia con dinero real todavía no está conectada'));
console.log('cp-admin-dinamica ok');
