import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const root=new URL('..',import.meta.url).pathname;
const admin=readFileSync(root+'web/assets/lexpuente-admin-code.js','utf8');
assert(admin.includes('Recuperar mi contraseña')&&admin.includes('Enviarme el enlace')&&admin.includes('puerta normal'));
assert(admin.includes('Pega aquí el enlace copiado'));
assert(admin.includes("createElement('details')"),'caja pegar discreta');
assert(admin.includes('box.append(emailLabel,passLabel'),'correo y contraseña primero');
assert(admin.includes("q.has('access_token')")&&admin.includes("q.has('token_hash')"));
assert(admin.includes("q.set('token_hash',q.get('token'))"),'enlace de correo Supabase con token= tambien vale');
assert(admin.includes('cp-ultimo-enlace-admin')&&admin.includes('600000'),'freno correos repetidos');
assert(!/https?:\/\/(localhost|127\.0\.0\.1)/i.test(admin));
const rec=readFileSync(root+'web/assets/cp-recuperacion-admin.js','utf8');
assert(rec.includes("redirectTo: 'https://servicios-canal-puente-pi.vercel.app/butaina/'"));
const api=readFileSync(root+'api/supabase-config.js','utf8');
assert(api.includes("const redirect='https://servicios-canal-puente-pi.vercel.app/butaina/'"));
assert(readFileSync(root+'web/acceso-scp.html','utf8').includes("location.replace('/butaina/'"));
for(const f of ['web/butaina/index.html']){const h=readFileSync(root+f,'utf8');assert(h.includes('lexpuente-admin-code.js?v=20261223-caja-contrasena-grande-v11'),f);assert(h.includes('canal-puente-logo-orbital-iii.svg')&&h.includes('Administración'),f);assert(!/publica/i.test(h),f+' sin publicar')}
console.log('cp-recuperacion-pegar-enlace OK');
