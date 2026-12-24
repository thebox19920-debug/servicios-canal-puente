import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
const root = new URL('../', import.meta.url).pathname;
const read = f => readFileSync(root + f, 'utf8');
const admin = read('web/assets/lexpuente-admin-code.js');
const app = read('web/assets/scp-supabase-app.js');
const puerta = read('web/butaina/index.html');

// 1) La puerta carga la versión nueva del código de acceso.
assert(puerta.includes('lexpuente-admin-code.js?v=20261224-codigo-fundadora-v14'), 'butaina debe cargar admin-code v14');

// 2) Errores clasificados por código de error, no solo por texto:
//    credenciales inválidas y pausa por demasiados intentos (429) con duración.
assert(admin.includes("code.includes('invalid_credentials')"), 'admin-code debe clasificar invalid_credentials');
assert(admin.includes('st===429'), 'admin-code debe clasificar el estado 429');
assert(admin.includes('Espera 15 minutos sin pulsar nada'), 'el aviso de pausa debe decir cuánto dura (15 minutos)');

// 3) Si la contraseña entra pero falla la comprobación del servidor,
//    NUNCA se culpa a la contraseña: hay botón «Comprobar otra vez».
assert(admin.includes('async function comprobarCuenta()'), 'debe existir comprobarCuenta');
assert(admin.includes('el fallo está en la comprobación del servidor, no en tu contraseña'), 'mensaje honesto tras entrar la contraseña');
assert(admin.includes('Comprobar otra vez'), 'botón de reintento sin reescribir la contraseña');
assert(admin.includes("throw Error('servidor-comprobacion')"), 'verifyAccount debe marcar el fallo de servidor');
assert(admin.includes("throw Error('limite-comprobacion')"), 'verifyAccount debe marcar el 429 de la comprobación');
// El envío del formulario de acceso ya no mezcla entrar con comprobar:
// tras signInWithPassword correcto se llama a comprobarCuenta, no a verifyAccount dentro del mismo try.
const submit = admin.slice(admin.indexOf("box.addEventListener('submit'"));
assert(submit.includes('await comprobarCuenta()'), 'tras entrar, se comprueba con comprobarCuenta');
assert(!submit.slice(0, submit.indexOf('await comprobarCuenta()')).includes('await verifyAccount()'), 'verifyAccount no debe ir dentro del try de la contraseña');

// 4) La sesión queda guardada: nota visible en el formulario y cliente con persistencia.
assert(admin.includes('tu sesión queda guardada'), 'nota de sesión guardada en el formulario de la puerta');
assert(app.includes('persistSession:true'), 'el cliente Supabase debe persistir la sesión');
assert(app.includes('autoRefreshToken:true'), 'el cliente Supabase debe refrescar la sesión solo');

// 5) El formulario general de acceso también traduce los errores (nada de inglés crudo).
assert(app.includes('Correo o contraseña incorrectos. Revísalo con el ojo'), 'login general: credenciales en español');
assert(app.includes('Espera 15 minutos sin pulsar nada'), 'login general: pausa de 15 minutos en español');

console.log('ok entrada administradora: mensajes honestos, pausa de 15 minutos y reintento sin contraseña');
