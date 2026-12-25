// Tramo 2026-12-25 18:15 — letra de acceso y pago de prueba a 20px.
// Ningún texto de la página de entrar a la cuenta ni de la demostración
// de pago puede quedar por debajo de 20px en sus estilos propios.
import { readFileSync } from 'node:fs';
let ok = 0, total = 0;
for (const f of ['web/iniciar-sesion.html', 'web/pagar.html']) {
  const src = readFileSync(f, 'utf8');
  const malos = [...src.matchAll(/font-size\s*:\s*(\d+(?:\.\d+)?)px/g)].filter(m => +m[1] < 20);
  const malosCortos = [...src.matchAll(/font\s*:\s*[^;"']*?(\d+(?:\.\d+)?)px/g)].filter(m => +m[1] < 20);
  total++;
  if (malos.length === 0 && malosCortos.length === 0) { ok++; console.log(`OK ${f}: sin tamanos <20px`); }
  else console.log(`FALLO ${f}: ${malos.length} font-size y ${malosCortos.length} font <20px`);
}
console.log(`${ok}/${total}`);
process.exit(ok === total ? 0 : 1);
