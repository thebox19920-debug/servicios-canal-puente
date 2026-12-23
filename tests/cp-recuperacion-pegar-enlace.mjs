import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const root=new URL('..',import.meta.url).pathname;
const admin=readFileSync(root+'web/assets/lexpuente-admin-code.js','utf8');
assert(admin.includes('Recuperar mi contraseña')&&admin.includes('Enviarme el enlace')&&admin.includes('puerta normal'));
assert(admin.includes('Solo si el enlace del correo abre una página que no carga'));
assert(admin.includes('Pega aquí el enlace que te llegó por correo'));
assert(admin.includes("q.has('access_token')")&&admin.includes("q.has('token_hash')"));
assert(admin.includes('cp-ultimo-enlace-admin')&&admin.includes('600000'),'freno correos repetidos');
assert(!/https?:\/\/(localhost|127\.0\.0\.1)/i.test(admin));
const rec=readFileSync(root+'web/assets/cp-recuperacion-admin.js','utf8');
assert(rec.includes("redirectTo: 'https://servicios-canal-puente-pi.vercel.app/butaina'"));
const api=readFileSync(root+'api/supabase-config.js','utf8');
assert(api.includes("const redirect='https://servicios-canal-puente-pi.vercel.app/butaina'"));
for(const f of ['web/butaina/index.html','web/acceso-scp.html'])
 assert(readFileSync(root+f,'utf8').includes('lexpuente-admin-code.js?v=20261223-puerta-normal-v7'),f);
console.log('cp-recuperacion-pegar-enlace OK');
