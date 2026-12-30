import {readFileSync} from 'node:fs';
const R=f=>readFileSync(f,'utf8');
let fails=0; const ok=(c,m)=>{if(!c){console.error('FAIL',m);fails++}};
// F4: tope de cuerpo en el runtime del portal
const rt=R('api/_portal-runtime.js');
ok(rt.includes('bodyLimitFor')&&rt.includes('413'),'F4 runtime sin tope 413');
ok(rt.includes('subir-documento'),'F4 sin excepcion documentos');
// F5: IP de plataforma, no primera XFF
const sc=R('api/supabase-config.js');
ok(sc.includes('clientIp')&&sc.includes('.pop()'),'F5 supabase-config sin clientIp');
ok(!sc.includes("split(',')[0].trim()"),'F5 queda XFF[0] en supabase-config');
ok(sc.includes("originA"),'adminRecovery sin origin check');
ok(!sc.includes("estado:'servidor_'+"),'estado filtra codigos internos');
const st=R('worker/statistics.mjs'); ok(!st.includes("split(',')[0]"),'F5 statistics XFF[0]');
const ta=R('worker/test-accounts.mjs'); ok(!ta.includes("get('CF-Connecting-IP')||'unknown'"),'F5 test-accounts CF spoofable');
// Precios: config paypal sin catalogo si no hay ok
const pv=R('server/paypal-vercel.mjs');
ok(pv.includes('SCP_PRICES_APPROVED')&&pv.includes('pricesApproved()'),'paypal-vercel sin puerta de precios');
// Textos honestos
const tit=R('web/cuenta-titular.html');
ok(!tit.includes('QR real de tu tarjeta'),'titular aun dice QR real');
ok(tit.includes('id="qr-real"')&&tit.includes('El especialista lo escanea en la visita'),'titular sin el QR de la tarjeta fusionada');
const esp=R('web/cuenta-especialista.html');
ok(!esp.includes('Laboratorios Puente conectados'),'especialista aun dice laboratorios conectados');
ok(esp.includes('EJEMPLO: así se vería la ficha abierta'),'especialista sin EJEMPLO en ficha');
const pag=R('web/pagar.html');
ok(pag.includes('Demostración confirmada · no se ha cobrado dinero'),'pagar recibo no honesto');
const ver=R('web/verificadora.html');
ok(ver.includes('Maqueta sin conectar'),'verificadora sin cartel maqueta');
// SSP fuera de textos WhatsApp
import {execSync} from 'node:child_process';
const ssp=execSync("grep -rn '%20SSP' web --include='*.html' | wc -l").toString().trim();
ok(ssp==='0','quedan SSP en wa.me: '+ssp);
// Diseno: contenedores oscuros blanqueados y aviso visible
const lum=R('web/assets/cp-luminoso.css');
for(const sel of ['.lp-form-section','.lp-security-note','.lp-result-card','.solicitud-match','.orbit']) ok(lum.includes(sel),'luminoso sin '+sel);
const cc=R('web/assets/cp-cuenta.css');
ok(!cc.includes('.aviso{background:#002e2e;color:#002e2e'),'aviso invisible en cp-cuenta');
const adm=R('web/administracion.html'); ok(adm.includes('cp-abrir-details'),'admin sin abrir details');
const reg=R('web/registrarme.html'); ok(!reg.includes('class="cp-luminoso" class='),'registrarme class duplicado');
// Chat servidor: ventana 10 ambos autores y refiltro al leer
const sec=R('api/_cp-security.js');
ok(sec.includes('LIMIT 10'),'chat sin ventana 10');
ok(sec.includes('Mensaje oculto por el chat vigilado'),'order-space sin refiltro');
if(fails){console.error(fails+' fallos');process.exit(1)}
console.log('cp-f4f5-textos-diseno OK');
