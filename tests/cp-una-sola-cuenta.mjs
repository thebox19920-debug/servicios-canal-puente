import fs from 'node:fs';import path from 'node:path';
const bad=[];const walk=d=>fs.readdirSync(d,{withFileTypes:true}).forEach(e=>{const p=path.join(d,e.name);if(e.isDirectory())walk(p);else if(/\.(html|js)$/.test(e.name)&&/chatgpt/i.test(fs.readFileSync(p,'utf8')))bad.push(p)});walk('web');
if(bad.length)throw Error('Acceso viejo en '+bad.join(', '));console.log('cp-una-sola-cuenta OK');
