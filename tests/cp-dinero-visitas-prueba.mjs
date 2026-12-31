import assert from 'node:assert';
import {readFileSync} from 'node:fs';
const r=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const admin=r('web/administracion.html'),portal=r('web/assets/lexpuente-portal.js'),cuenta=r('web/mi-cuenta.html'),app=r('web/assets/scp-supabase-app.js'),planes=r('web/planes.html'),login=r('web/iniciar-sesion.html'),css=r('web/assets/cp-luminoso.css'),api=r('api/portal-admin.js'),test=r('worker/test-accounts.mjs'),prueba=r('web/prueba-alta.html'),ej=r('web/assets/cp-admin-ejemplos.js');
assert(admin.includes('cobros aún no conectados')&&admin.includes('Visitantes que aceptaron estadísticas'));
assert(!portal.includes("'portal-admin-subs','portal-collaborator-subs'"),'dinero fuera del archivo antiguo');
// Unificación (2026-12-31): mi-cuenta.html ya no es una página propia;
// lleva sola a la única Cuenta Cliente oficial.
assert(cuenta.includes('url=cuenta-titular.html')&&!cuenta.includes('Gestionar una suscripción vinculada'));
assert(app.includes('Todavía no hay contratos archivados')&&app.includes('Todavía no hay suscripciones conectadas'));
assert(!/14,90|149 €|49 €/.test(planes)&&planes.includes('Precio por cerrar'));
assert(!login.includes('Titular2026')&&!login.includes('Especialista2026'));
assert(css.includes('button:not(.cta)'));
assert(api.includes("approval_status !== 'PENDING'"));
assert(test.includes("identityNumber='FICTICIO'"));
assert(prueba.includes('insuranceFile'));
assert(ej.includes("fetch('/api/statistics'")&&ej.includes('d.open=true'));
console.log('cp-dinero-visitas-prueba OK');
