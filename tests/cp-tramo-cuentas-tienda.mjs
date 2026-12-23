import assert from 'node:assert';import fs from 'node:fs';
const js=fs.readFileSync('web/assets/cp-tramo-cuentas-tienda.js','utf8');
for(const x of ['cualquier móvil','sin proveedor firmado','ningún botón cobra','Recordatorios de citas','pendiente de revisión legal','cp-recordatorios-citas'])assert(js.includes(x),x);
for(const f of ['web/cuenta-titular.html','web/cuenta-especialista.html'])assert(fs.readFileSync(f,'utf8').includes('cp-tramo-cuentas-tienda.js'),f);
console.log('cp-tramo-cuentas-tienda ok');
