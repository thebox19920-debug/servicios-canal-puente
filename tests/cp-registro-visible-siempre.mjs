// Registro visible siempre (orden de Aina 2026-12-24, captura 13:30):
// el formulario se ve al entrar, sin sesión y con sesión de otro perfil.
import { readFileSync } from 'node:fs';
const app = readFileSync('web/assets/scp-supabase-app.js', 'utf8');
const reg = readFileSync('web/registro.html', 'utf8');
const css = readFileSync('web/assets/lexpuente-registration.css', 'utf8');
let fails = [];
const ok = (c, m) => { if (!c) fails.push(m); };
// 1) Con sesión de otro perfil ya NO se sustituye el formulario por el bloque «otro perfil»
//    y dentro del registro NO se habla de la sesión (orden de Aina, 2026-12-24 13:52):
//    fuera el aviso «Tu sesión actual es de administración…» y cualquier texto de sesión.
ok(!app.includes("showResult(auth,'La cuenta tiene otro perfil"), 'sigue el bloque de otro perfil tapando el registro');
ok(!app.includes('cp-role-notice'), 'sigue el aviso de rol/sesión dentro del registro');
ok(!app.includes('Tu sesión actual'), 'sigue el texto «Tu sesión actual» en el registro');
ok(/profile\.role!==role\)\{[\s\S]{0,900}formX\.hidden=false/.test(app), 'con otra cuenta abierta el formulario del rol elegido no se muestra');
// 2) Sin sesión también se ve el formulario completo
ok(app.includes('formLibre.hidden=false'), 'sin sesión el formulario sigue oculto');
// 3) Logo único sobre banda verde oscura en ambos flujos
ok((reg.match(/background:#002e2e;border-radius:20px/g) || []).length >= 2, 'falta la banda verde del logo en algún flujo');
ok(!reg.includes('orbital-iii-oro'), 'sigue la variante dorada del logo');
// 4) Ningún botón vacío: la hoja garantiza [hidden] y contraste del botón de resultado
ok(css.includes('[hidden]{display:none!important}'), 'falta la guarda [hidden]');
ok(css.includes('.lp-result-card .lp-entry-button{background:#701d37'), 'falta el contraste del botón de resultado');
// 5) Formato restaurado: registro sin overlays que aplanaban
ok(!reg.includes('cp-serio.css') && !reg.includes('cp-luminoso.css'), 'registro sigue con overlays serio/luminoso');
if (fails.length) { console.error('FALLOS:\n- ' + fails.join('\n- ')); process.exit(1); }
console.log('cp-registro-visible-siempre OK');
