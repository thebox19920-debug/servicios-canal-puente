import {readFileSync} from 'node:fs';
const R=f=>readFileSync(f,'utf8');
let fails=0; const ok=(c,m)=>{if(!c){console.error('FAIL',m);fails++}};

// Sistemas antiguos cerrados en su propia entrada, no solo por orden del router.
ok(R('worker/marketplace.mjs').includes('Sistema antiguo cerrado. Usa Publicaciones'),'marketApi no devuelve 410 en su entrada');
ok(R('worker/agenda.mjs').includes('Agenda antigua cerrada.'),'agendaApi no devuelve 410 en su entrada');

// Feed público: la consulta de reserva mantiene caducidad y fuera canario.
const pa=R('api/portal-admin.js');
ok(!pa.includes('NULL AS expires_at'),'feed de reserva degradado sin caducidad/canario');
// Altas directas: el detalle del proveedor ya no sale en la respuesta.
ok(!pa.includes("'No se pudo enviar la invitación: ' +"),'alta directa filtra detalle del proveedor');

// Límites nuevos en rutas seguras y re-filtro al leer citas/documentos.
const sec=R('api/_cp-security.js');
for(const k of ['order-cancel:','order-action:','listing-toggle:','admin-doc-url:'])
  ok(sec.includes(k),'falta limite '+k);
ok(sec.includes('safeAppointments')&&sec.includes('safeDocuments'),'order-space no re-filtra citas/documentos al leer');
ok(sec.includes("place: contactLeak(a.place)"),'order-space no oculta lugar con contacto');
ok(sec.includes("note: contactLeak(d.note)"),'order-space no oculta nota con contacto');

// Diseño: dorados pálidos y letra pequeña cazados por las auditorías.
const lum=R('web/assets/cp-luminoso.css');
for(const s of ['main .lp-choice-kicker{font-size:17px','main .lp-account-chip{background:#fff9e9','main .portal-file{color:#7a5a00','main .orbit b{color:#002e2e','main table{font-size:19px','main .extra button{min-height:56px'])
  ok(lum.includes(s),'cp-luminoso sin '+s);
const adm=R('web/assets/cp-administracion-diseno.css');
ok(adm.includes('button.cp-alta-especialista small{color:#ffda8b'),'admin: small del boton de alta sigue oscuro');
ok(adm.includes('main summary{min-height:64px}'),'admin: summary sin zona pulsable grande');

// Textos honestos sin decisión pendiente.
ok(R('web/assets/lexpuente-chat.js').includes('demostración de pago (Sandbox, sin cobro real)'),'chat aun dice pago seguro');
ok(!R('web/assets/lexpuente-memberships.js').includes('pago seguro con PayPal'),'memberships aun dice pago seguro');
ok(R('web/recorrido-canal.html').includes('cuentas aceptadas por Administración durante 24 horas'),'recorrido aun dice cuentas verificadas');
ok(R('web/ofertas-verificadas.html').includes('solo se comparte tras el match y cuando el pago en custodia esté activo'),'ofertas: identidad hasta el pago sin matiz');
ok(R('web/registro.html').includes('solo se comparte tras el match y cuando el pago en custodia esté activo'),'registro: identidad hasta el pago sin matiz');
ok(!R('web/assets/scp-ad-video.js').includes('información clara y garantías'),'subtitulo del video aun promete garantias');

if(fails){console.error(fails+' fallos');process.exit(1)}
console.log('cp-diseno-fugas-textos-20261224 OK');
