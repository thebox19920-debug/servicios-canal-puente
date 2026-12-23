import assert from 'node:assert';import fs from 'node:fs';
const api=fs.readFileSync('api/supabase-config.js','utf8'),acceso=fs.readFileSync('web/acceso-scp.html','utf8');
assert(api.includes('thebox1992@gmail.com')&&api.includes('thebox19920@gmail.com'));
assert(api.includes('email_confirm:true'));
assert(acceso.includes("location.replace('/butaina/'"));
console.log('boton urgente ok');
