import assert from 'node:assert';
import { readFileSync } from 'node:fs';
const read = p => readFileSync(new URL('../'+p, import.meta.url),'utf8');
const market = read('worker/marketplace.mjs'), app = read('web/assets/scp-supabase-app.js'),
  admin = read('api/portal-admin.js'), pub = read('web/publicaciones.html');
assert.ok(market.includes("const status='submitted'"), 'anuncio nuevo pendiente');
assert.ok(!market.includes("kind==='offer'?'submitted':'published'"), 'titular no se publica solo');
assert.ok(market.includes("kind==='public'") && market.includes("status='PUBLISHED'"), 'inicio solo aceptados');
assert.ok(market.includes("action==='reject'&&!reason"), 'rechazo marketplace exige motivo');
assert.ok(app.includes("status:'DRAFT'") && app.includes('pendiente de revisión en Administración'), 'titular supabase pendiente');
assert.ok(app.includes('Aceptar y publicar en Publicaciones') && app.includes('Dar de baja') && app.includes('Dar de alta en Publicaciones'), 'admin aceptar/alta/baja');
assert.ok(admin.includes('admin/request-review') && admin.includes('adminUnlocked') && admin.includes("status === 'REJECTED' && !reason"), 'servidor admin+fundadora+motivo');
assert.ok(pub.includes('/api/marketplace/feed?kind=public'), 'publicaciones lee aceptados reales');
console.log('cp-admin-realidad: todas las pruebas pasan');
