import assert from 'node:assert';import fs from 'node:fs';
const js=fs.readFileSync('web/assets/cp-tramo-cuentas-tienda.js','utf8');
// Estado vigente por orden de Aina (2026-12-30): solo recordatorios sencillos.
// Fuera «Tu cuenta en cualquier móvil», tienda de proveedores en la cuenta del
// Cliente y la nota interna de textos legales en borrador.
for(const x of ['Recordatorios de citas','cp-recordatorios-citas','con qué especialista','mensaje a tu móvil'])assert(js.includes(x),x);
for(const x of ['cualquier móvil','Tienda de proveedores','sin proveedor firmado','Borrador básico pendiente','pendiente de revisión legal'])assert(!js.includes(x),'sobra: '+x);
for(const f of ['web/cuenta-titular.html','web/cuenta-especialista.html'])assert(fs.readFileSync(f,'utf8').includes('cp-tramo-cuentas-tienda.js'),f);
console.log('cp-tramo-cuentas-tienda ok');
