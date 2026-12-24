// Aviso por correo a la administradora (Resend) cuando una solicitud queda
// PENDIENTE: ruta en el servidor, destino y clave SOLO por variables de
// entorno, cuerpo mínimo (rol y hora), anti-duplicados y llamada del cliente
// tras enviar la solicitud. Ningún correo escrito en el código.
import { readFileSync } from 'node:fs';
import assert from 'node:assert';

const api = readFileSync(new URL('../api/portal-admin.js', import.meta.url), 'utf8');
const app = readFileSync(new URL('../web/assets/scp-supabase-app.js', import.meta.url), 'utf8');

// La ruta existe y es POST con sesión.
assert.ok(api.includes("marketPath === 'notify-pending'"), 'falta la ruta notify-pending');
assert.ok(api.includes("req.method !== 'POST'"), 'notify-pending debe ser solo POST');
assert.ok(api.includes('context.user?.id'), 'notify-pending exige sesión');

// Destino y clave solo por entorno; ningún correo literal en el código nuevo.
assert.ok(api.includes('CP_ADMIN_NOTIFY_EMAIL'), 'el destino debe venir de CP_ADMIN_NOTIFY_EMAIL');
assert.ok(api.includes('RESEND_API_KEY'), 'la clave debe venir de RESEND_API_KEY');
const bloque = api.slice(api.indexOf("marketPath === 'notify-pending'"), api.indexOf("marketPath === 'notify-pending'") + 6000);
assert.ok(!/[a-z0-9._%+-]+@(hotmail|gmail|outlook|yahoo)\./i.test(bloque), 'ningún correo personal escrito en la ruta');
assert.ok(!bloque.includes('display_name') && !bloque.includes('phone'), 'el aviso no lleva datos personales del solicitante');

// Asunto exacto pedido por Aina y cuerpo mínimo con rol y hora.
assert.ok(bloque.includes('Nueva solicitud pendiente de revisión en Canal Puente'), 'asunto exacto');
assert.ok(bloque.includes('Tipo de solicitud') && bloque.includes('Hora'), 'cuerpo con rol y hora');
assert.ok(bloque.includes('https://api.resend.com/emails'), 'envío por la API de Resend');

// Solo si el perfil propio está PENDIENTE y es Cliente/Especialista.
assert.ok(bloque.includes("approval_status !== 'PENDING'"), 'solo solicitudes pendientes');
assert.ok(bloque.includes("'TITULAR', 'ESPECIALISTA'"), 'solo Cliente o Especialista');

// Anti-duplicados: marca reclamada una sola vez con filtro en el PATCH.
assert.ok(bloque.includes('avisoCorreoEnviadoEl'), 'marca anti-duplicados en el perfil');
assert.ok(bloque.includes("profile_data->>avisoCorreoEnviadoEl"), 'reclamo con filtro is.null');
// Si el envío falla, la marca se retira para permitir reintento.
assert.ok(bloque.includes('delete revertData.avisoCorreoEnviadoEl'), 'reversión de la marca si el envío falla');
// Sin clave o sin destino: 503 honesto, la solicitud queda guardada igual.
assert.ok(bloque.includes('aún no está activado'), '503 honesto sin proveedor configurado');

// El cliente pide el aviso tras enviar cada solicitud (Titular y Especialista)
// y un fallo del aviso nunca bloquea el registro.
assert.ok(app.includes('cpAvisarPendiente'), 'falta el ayudante del cliente');
assert.strictEqual((app.match(/await cpAvisarPendiente\(\)/g) || []).length, 2, 'aviso tras los dos envíos');
assert.ok(app.includes("cpApiPost('notify-pending',{})"), 'llamada a la ruta del servidor');

console.log('cp-aviso-correo: OK');
