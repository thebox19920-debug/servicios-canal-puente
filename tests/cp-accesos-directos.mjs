import { readFileSync, existsSync } from 'node:fs';
const m = JSON.parse(readFileSync('web/manifest.webmanifest','utf8'));
console.assert(m.short_name === 'Canal Puente' && m.display === 'standalone');
console.assert(m.shortcuts.some(s => s.url === '/butaina/'));
console.assert(existsSync('web/sw.js') && existsSync('web/assets/cp-instalar-pagina.js'));
console.assert(readFileSync('web/index.html','utf8').includes('cp-instalar-pagina'));
console.log('cp-accesos-directos OK');
