// Registro tras la revisión de Aina (2026-12-24 13:52):
// 1) Sin textos de sesión dentro del registro.
// 2) Crear cuenta nombra el perfil elegido y muestra el mapa de pasos en grande.
// 3) Texto de revisión con su plazo: máximo de 12 horas.
// 4) Ninguna promesa de aviso por WhatsApp: Administración dice que NO llega.
import { readFileSync } from 'node:fs';
const reg = readFileSync('web/registro.html', 'utf8');
const app = readFileSync('web/assets/scp-supabase-app.js', 'utf8');
const css = readFileSync('web/assets/lexpuente-registration.css', 'utf8');
const adm = readFileSync('web/administracion.html', 'utf8');
let fails = [];
const ok = (c, m) => { if (!c) fails.push(m); };

// 1) Fuera el aviso de sesión y cualquier texto de sesión en el registro
ok(!reg.includes('Tu sesión actual'), 'registro.html sigue hablando de la sesión');
ok(!app.includes('Tu sesión actual'), 'el JS sigue escribiendo «Tu sesión actual»');
ok(!app.includes('cp-role-notice'), 'sigue el aviso de rol/sesión en el JS');
ok(!css.includes('#cp-role-notice'), 'sigue el estilo del aviso de sesión');
ok(!reg.includes('Identifica tu cuenta para continuar'), 'sigue el título «Identifica tu cuenta»');
ok(reg.includes('cp-interior-salir'), 'falta el botón Salir discreto de la barra interior');

// 2) Crear cuenta con el perfil nombrado y mapa de pasos en grande
ok(reg.includes('id="registration-auth-heading"'), 'falta el título propio de crear cuenta');
ok(app.includes("$('registration-auth-heading')"), 'el JS no ajusta el título de crear cuenta por rol');
ok(app.includes("'Crea tu cuenta de Cliente'") && app.includes("'Crea tu cuenta de Especialista'"), 'el JS no nombra el perfil al crear la cuenta');
ok(app.includes("'Crea tu cuenta de '+roleName"), 'el formulario de acceso no nombra el perfil elegido');
ok((reg.match(/cp-pasos-mapa/g) || []).length >= 3, 'el mapa de pasos no está en crear cuenta y en los dos flujos');
for (const paso of ['1 · Crear cuenta', '2 · Tus datos y documento', '3 · Enviar', 'Queda pendiente de revisión'])
  ok(reg.includes(paso), 'falta el paso «' + paso + '»');
ok(css.includes('.cp-pasos-mapa strong') && css.includes('font:700 20px'), 'el mapa de pasos no está en grande');
// Sin rol elegido, primero la elección: el JS no entra en ningún flujo sin tipo válido
ok(app.includes("if(!['titular','especialista'].includes(roleParam)){choice.hidden=false"), 'sin rol elegido no se muestra primero la elección');

// 3) Plazo de revisión de 12 horas, sin tocar la frase exacta de Aina
ok(reg.includes('Regístrate mediante un proceso de verificación de identidad que garantiza la seguridad y la protección de tus datos personales.'), 'frase exacta de registro tocada en registro.html');
ok(app.includes('Regístrate mediante un proceso de verificación de identidad que garantiza la seguridad y la protección de tus datos personales.'), 'frase exacta de registro tocada en el JS');
ok((reg.match(/máximo de 12 horas/g) || []).length >= 3, 'el plazo de 12 horas no está en cliente, especialista y nota de revisión');
ok(app.includes('la revisamos en un máximo de 12 horas'), 'el JS no dice el plazo de 12 horas');
ok(!reg.includes('sin plazo prometido'), 'registro.html sigue diciendo «sin plazo prometido»');

// 4) WhatsApp no conectado: la web no promete aviso por WhatsApp y Administración lo dice claro
ok(adm.includes('tampoco llega ningún aviso por WhatsApp'), 'Administración ya no dice que no llega aviso por WhatsApp');
ok(!reg.includes('aviso por WhatsApp') && !reg.includes('avisamos por WhatsApp') && !reg.includes('te avisaremos por WhatsApp'), 'el registro promete un aviso por WhatsApp que no existe');

if (fails.length) { console.error('FALLOS:\n- ' + fails.join('\n- ')); process.exit(1); }
console.log('cp-registro-sin-sesion-12h OK');
