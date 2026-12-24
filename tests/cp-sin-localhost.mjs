import assert from 'node:assert/strict';
import {readFileSync,readdirSync,statSync} from 'node:fs';
import {join} from 'node:path';
const root=new URL('..',import.meta.url).pathname;
const files=[];
function walk(dir){for(const name of readdirSync(dir)){const p=join(dir,name);if(statSync(p).isDirectory())walk(p);else if(/\.(html|js|webmanifest)$/.test(name))files.push(p)}}
walk(join(root,'web'));
for(const p of files){const t=readFileSync(p,'utf8');assert(!/https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?/i.test(t),`localhost en ${p}`)}
const app=readFileSync(join(root,'web/assets/scp-supabase-app.js'),'utf8');
assert(app.includes("emailRedirectTo:'https://servicios-canal-puente-pi.vercel.app'+returnPath"));
const rec=readFileSync(join(root,'web/assets/cp-recuperacion-admin.js'),'utf8');
assert(rec.includes("redirectTo: 'https://servicios-canal-puente-pi.vercel.app/butaina/'"));
const index=readFileSync(join(root,'web/index.html'),'utf8');
assert(!index.includes('/cuenta-titular-demo.html')&&index.includes('/registro.html?tipo=titular&solicitud=servicio')&&index.includes('/registro.html?tipo=especialista'));
console.log('cp-sin-localhost OK',files.length,'archivos web revisados');
