import assert from 'node:assert';import fs from 'node:fs';
const read=p=>fs.readFileSync(new URL('../'+p,import.meta.url),'utf8');
const h=read('web/administracion.html'),api=read('api/portal-admin.js'),js=read('web/assets/cp-alta-titular.js'),app=read('web/assets/scp-supabase-app.js');
// Alta primero visible, antes que visitas y solicitudes
assert(h.indexOf('id="dar-de-alta"')<h.indexOf('id="resumen"')&&h.indexOf('id="dar-de-alta"')<h.indexOf('id="solicitudes"'));
for(const x of ['1 · Dar de alta','Dar de alta a un Especialista','Dar de alta a un Titular','No tienen que registrarse antes','100 a 500 especialistas','Alta de Titular'])assert(h.includes(x),x);
assert(h.match(/id="portal-open-invite"/g).length===1);
// Anuncios conectados con la pagina, sin notas
assert(h.includes('Anuncios de Titulares y ofertas de Especialistas')&&h.includes('/publicaciones.html'));
assert(!h.includes('Cobros en custodia: todavía sin proveedor'));
assert(!app.includes('Nota de revisión privada')&&!app.includes('Nota de administración'));
// Servidor: solo admin+fundadora, invitacion y cuenta aprobada
assert(api.includes("admin/direct-titular")&&api.includes('adminUnlocked')&&api.includes('/auth/v1/invite')&&api.includes("approval_status: 'APPROVED'"));
assert(js.includes('/api/portal/admin/direct-titular'));
console.log('cp-alta-directa ok');
