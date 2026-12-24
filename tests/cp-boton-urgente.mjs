import assert from 'node:assert';import fs from 'node:fs';
const api=fs.readFileSync('api/supabase-config.js','utf8'),acceso=fs.readFileSync('web/acceso-scp.html','utf8');
assert(!api.includes("||'thebox1992@gmail.com")&&!api.includes('||"thebox')); // sin correos por defecto: solo entorno
assert(api.includes('SCP_FOUNDER_ADMIN_EMAILS'));
assert(!api.includes('email_confirm:true')); // seguridad: nunca confirmar/promover cuenta sin prueba de buzón
assert(api.includes('cp_founder_unconfirmed_no_promote'));
assert(acceso.includes("location.replace('/butaina/'"));
console.log('boton urgente ok');
