import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const security = read('api/_cp-security.js');
const adminApi = read('api/portal-admin.js');
const app = read('web/assets/scp-supabase-app.js');
const registro = read('web/assets/cp-registro-seguro.js');
const borrador = read('web/assets/cp-admin-borrador-fichas.js');
const admin = read('web/administracion.html');
const luminoso = read('web/assets/cp-luminoso.css');
const correos = read('docs/correos-supabase-espanol.md');
const migracion = read('supabase/migrations/202612240006_reenvio_decisiones_documentos.sql');

// Reenvío tras denegación: REJECTED -> PENDING con aviso, sin duplicar
assert.match(security, /application-resubmit/);
assert.match(security, /REJECTED.*PENDING|approval_status='PENDING'/s);
assert.match(security, /reenvioTrasDenegacion/);
assert.match(security, /status IN \('DRAFT','PENDING_REVIEW','REJECTED'\)/);
assert.match(security, /SUSPENDED.*bloqueada|bloqueada por Administración/s);
assert.match(adminApi, /'application-resubmit','admin\/decision','admin\/doc-url'/);
assert.match(app, /cpApiPost\('application-resubmit'/);
assert.match(app, /Corregir y reenviar mi solicitud/);
assert.match(app, /REENVÍO TRAS DENEGACIÓN/);
assert.match(app, /share:v\.requestShare==='on'/); // el anuncio inicial nace en servidor, sin duplicar
// Documentos sin duplicar: ruta fija + upsert + índice único por tipo
assert.match(registro, /kind \+ '\.' \+ ext\(file\)/);
assert.match(registro, /upsert: true/);
assert.match(registro, /onConflict: 'profile_id,document_kind'/);
assert.match(app, /onConflict:'specialist_id,document_kind'/);
assert.match(security, /identity_documents_profile_kind_idx/);
assert.match(security, /specialist_documents_owner_kind_idx/);
// security/apply ya no bloquea al registro normal
assert.doesNotMatch(security, /Solo la administradora puede aplicar los cierres/);
// Decisiones sensibles con código de fundadora en servidor, nunca por chat
assert.match(security, /admin\/decision/);
assert.match(security, /adminUnlocked\(context\.request, context\.env\)/);
assert.match(security, /Nunca lo pongas por chat/);
assert.match(security, /revoke execute on function public\.admin_review_offer/);
assert.match(security, /revoke execute on function public\.admin_set_order_status/);
assert.match(migracion, /admin_review_profile/);
assert.doesNotMatch(app, /db\.rpc\('admin_/);
assert.doesNotMatch(app, /createSignedUrl/);
assert.match(app, /cpApiPost\('admin\/doc-url'/);
// Documentos exigidos en servidor antes de aprobar
assert.match(security, /Falta ' \+ falta\[k\]/);
assert.match(security, /storage\.objects o ON o\.bucket_id='cp-identity-documents'/);
assert.match(security, /colegiación completa/);
assert.match(adminApi, /Documentos y colegiación también en servidor/);
assert.match(adminApi, /docPermitidos/);
// Incidencia antes del pago no filtra contacto a la otra parte
assert.match(security, /to_status is distinct from 'INCIDENCIA'/);
assert.match(security, /Descripción retenida por Administración/);
// Autoguardado de fichas sin DNI completo ni contraseñas
assert.match(admin, /cp-admin-borrador-fichas\.js/);
assert.match(borrador, /cp-admin-borrador-especialista-v1/);
assert.match(borrador, /cp-admin-borrador-titular-v1/);
assert.match(borrador, /PROHIBIDO/);
assert.doesNotMatch(borrador, /'identityNumber'|'founderIdentity'|'businessTaxId'|'rulesAccepted'/);
assert.match(borrador, /He recuperado tu borrador/);
assert.match(borrador, /48 \* 60 \* 60 \* 1000/);
// Contraste registro/cuentas y correos en español preparados
assert.match(luminoso, /lp-onboarding-panel/);
assert.match(correos, /Pon tu contraseña nueva/);
assert.match(correos, /\{\{ \.ConfirmationURL \}\}/);
console.log('cp-reenvio-decisiones-borrador OK');
