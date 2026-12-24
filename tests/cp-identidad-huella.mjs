import fs from 'node:fs';const s=fs.readFileSync('web/assets/scp-supabase-app.js','utf8');
for(const x of ['cpIdentityFingerprint','sha256:','identityNumber:undefined','huella segura guardada'])if(!s.includes(x))throw Error(x);
if(s.includes("identity_number:v.identityNumber"))throw Error('identity plain');
console.log('ok identidad huella');
