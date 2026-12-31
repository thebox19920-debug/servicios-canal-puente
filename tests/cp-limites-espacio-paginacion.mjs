import {readFileSync} from 'node:fs';
const R=f=>readFileSync(f,'utf8');
let fails=0; const ok=(c,m)=>{if(!c){console.error('FAIL',m);fails++}};

// Vía local del espacio: desconectada de las cuentas de ejemplo; el espacio
// real vive en Mi cuenta contra el servidor (order-space).
for(const f of ['web/cuenta-titular.html','web/cuenta-especialista.html']){
  ok(!R(f).includes('cp-espacio-compartido.js'),f+' aun carga la via local del espacio');
}
ok(R('web/cuenta-especialista.html').includes("querySelector('#chat-form button[type=\"submit\"]')"),
  'especialista sin candado en el boton de enviar del chat');
const app=R('web/assets/scp-supabase-app.js');
ok(app.includes("cpApiPost('order-space'"),'mi cuenta no usa el espacio real de servidor');

// Contador durable en servidor: helper, doble clave, tras validar y antes de insertar.
const sec=R('api/_cp-security.js');
ok(sec.includes('cpConsumeLimit')&&sec.includes('portal_admin_attempts'),'sin contador durable');
ok(sec.includes('ON CONFLICT(actor_id) DO UPDATE'),'contador no atomico');
for(const k of ['order-msg:','order-msg-user:','order-appt:','order-doc:','order-write-user:','listing-edit:','resubmit:'])
  ok(sec.includes(k),'falta clave de limite '+k);
ok(sec.includes('Retry-After'),'429 sin Retry-After');
ok(sec.includes('cpLimitError'),'sin respuesta 429 comun');
const iMsg=sec.indexOf("marketPath === 'order-message'");
const iIns=sec.indexOf('INSERT INTO order_messages',iMsg);
ok(sec.indexOf('consumeWrite',iMsg)>iMsg&&sec.indexOf('consumeWrite',iMsg)<iIns,'mensaje: limite no esta antes del INSERT');
ok(sec.indexOf('contactLeak(body)',iMsg)<sec.indexOf('consumeWrite',iMsg),'mensaje: el limite quema cuota antes del filtro');
// Techos absolutos por expediente.
for(const t of ['order_messages','order_appointments','order_documents'])
  ok(sec.includes(`countOf('${t}')`),'sin techo absoluto '+t);

// Paginación de order-space: cursores, LIMIT y bloque page compatible.
for(const s of ['cpCursorEncode','cpCursorDecode','pageSize','hasMore','(created_at, id) < (?, ?)','(starts_at, id) > (?, ?)','ORDER BY created_at DESC, id DESC'])
  ok(sec.includes(s),'order-space sin '+s);
ok(app.includes('Ver mensajes anteriores')&&app.includes('cursors:{messages:'),'cliente sin boton de mensajes anteriores');
ok(app.includes('Ver documentos anteriores')&&app.includes('Ver más citas'),'cliente sin paginacion de documentos/citas');

// DDL y migración espejo a la vez.
const mig=R('supabase/migrations/202612240011_limites_espacio_paginacion.sql');
for(const s of ['portal_admin_attempts','order_messages_order_page_idx','order_documents_order_page_idx','order_appointments_order_page_idx']){
  ok(sec.includes(s),'DDL sin '+s); ok(mig.includes(s),'migracion sin '+s);
}

// Páginas de prueba luminosas y marcadas.
for(const f of ['web/iniciar-sesion-prueba.html','web/prueba-alta.html','web/prueba-alta-titular.html']){
  const h=R(f);
  ok(h.includes('cp-luminoso.css'),'no luminosa '+f);
  ok(h.includes('cp-luminoso'),'sin clase luminosa '+f);
}
// Unificación (2026-12-31): cuenta-prueba y cuenta-titular-demo ya no son
// páginas propias; sus direcciones llevan solas a la Cuenta Cliente oficial.
for(const f of ['web/cuenta-prueba.html','web/cuenta-titular-demo.html']){
  ok(R(f).includes('url=cuenta-titular.html'),'retirada sin redirección '+f);
}
ok(R('web/prueba-alta.html').includes('.demo-banner{border:2px solid #d9b778;background:#ffda8b'),'banner de prueba-alta aun oscuro');
ok(R('web/prueba-alta.html').includes('#demo-feedback{background:#eef6f2}'),'feedback de prueba-alta ilegible');
ok(R('web/assets/cp-luminoso.css').includes('main p a:not(.button)'),'enlaces de texto sin dorado legible');

// Recorrido usuaria (auditoría en vivo): login real sin claves en el código,
// formulario real antes que los ejemplos, y security/apply con fundadora.
const login=R('web/iniciar-sesion.html');
ok(!login.includes('titular2026')&&!login.includes('especialista2026')&&!login.includes('entrarPrueba'),
  'login real aun lleva claves o puerta falsa');
ok(login.indexOf('id="acceso"')<login.indexOf('prueba-card titular-card'),'ejemplos antes que la cuenta real');
ok(sec.includes("marketPath === 'security/apply'")&&sec.includes('adminUnlocked(context.request, context.env)'),
  'security/apply sin codigo de fundadora');
// Tienda: pastilla EJEMPLO por tarjeta; Publicaciones sin letra de 10-12px.
ok(R('web/tienda.html').includes('EJEMPLO · aún no se vende'),'tienda sin pastilla EJEMPLO');
const pub=R('web/publicaciones.html');
for(const malo of ['font-size:10px','font-size:11px','font-size:12px'])
  ok(!pub.includes(malo),'publicaciones aun con '+malo);
ok(R('web/assets/cp-video-conectado.js').includes('Lo dejas preparado'),'video aun promete subir');

if(fails){console.error(fails+' fallos');process.exit(1)}
console.log('cp-limites-espacio-paginacion OK');
