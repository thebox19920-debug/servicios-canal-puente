import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const app = read('web/assets/scp-supabase-app.js');
const security = read('api/_cp-security.js');

// Servidor: totals solo en la página 0 y techo de paginación en admin/data
assert.match(security, /const totals = page === 0/);
assert.match(security, /Math\.min\(20, Math\.max\(0/);

// Cliente: el aviso de techo compara totales esperados con filas recibidas
assert.match(app, /datosAdmin\.totals/);
assert.match(app, /esperado>x\.recibidos|esperado > x\.recibidos/);
assert.match(app, /no se han podido cargar todos los datos/);
assert.match(app, /no uses los números de esta pantalla como si fueran el total/);
assert.match(app, /cp-hay-avisos',total>0\|\|!!avisoTecho/);
assert.match(app, /avisoTecho\+' Actualizado a las '/);

// Ejecución del cálculo real extraído del cliente, con datos simulados
const inicio = app.indexOf('const nombresTotales=');
const fin = app.indexOf('host.replaceChildren();', inicio);
assert.ok(inicio >= 0 && fin > inicio, 'bloque de cálculo del aviso localizado');
const bloque = app.slice(inicio, fin);
const calcular = datosAdmin => new Function('datosAdmin', bloque + '; return { avisoTecho, faltanTotales };')(datosAdmin);
const filas = n => Array.from({ length: n }, () => ({}));

// Positivo: faltan filas tras el techo de páginas
let r = calcular({ totals: { profiles: 10501 }, profiles: filas(10500), offers: [], requests: [], orders: [], truncated: {} });
assert.match(r.avisoTecho, /Faltan 1 de 10501 personas \(solo se muestran 10500\)/);
assert.match(r.avisoTecho, /no se han podido cargar todos los datos/);

// Negativo: el total cabe justo en el techo, sin aviso
r = calcular({ totals: { profiles: 10500 }, profiles: filas(10500), offers: [], requests: [], orders: [], truncated: {} });
assert.equal(r.avisoTecho, '');

// Negativo: total pequeño, el bucle para antes del techo, sin aviso
r = calcular({ totals: { profiles: 600 }, profiles: filas(600), offers: [], requests: [], orders: [], truncated: {} });
assert.equal(r.avisoTecho, '');

// Sin total en servidor (documentos): aviso genérico, sin inventar cifras
r = calcular({ totals: { profiles: 10 }, profiles: filas(10), offers: [], requests: [], orders: [], truncated: { specialistDocs: true } });
assert.match(r.avisoTecho, /pueden faltar documentos, valoraciones o historial/);
assert.doesNotMatch(r.avisoTecho, /Faltan \d+ de \d+ documentos/);

console.log('cp-admin-techo-totales OK');
