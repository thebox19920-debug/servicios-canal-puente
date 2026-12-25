// Tramo 2026-12-25 20:15 — letra de páginas de apoyo a 20px.
// Ningún texto de agenda, recorrido, verificadora ni instalar puede
// quedar por debajo de 20px en sus estilos propios.
import { readFileSync } from 'node:fs';
let ok = 0, total = 0;
for (const f of ['web/agenda.html', 'web/recorrido-canal.html', 'web/verificadora.html', 'web/instalar.html']) {
  const src = readFileSync(f, 'utf8');
  const malos = [...src.matchAll(/font-size\s*:\s*(\d+(?:\.\d+)?)px/g)].filter(m => +m[1] < 20);
  const malosCortos = [...src.matchAll(/font\s*:\s*[^;"']*?(\d+(?:\.\d+)?)px/g)].filter(m => +m[1] < 20);
  total++;
  if (malos.length === 0 && malosCortos.length === 0) { ok++; console.log(`OK ${f}: sin tamanos <20px`); }
  else console.log(`FALLO ${f}: ${malos.length} font-size y ${malosCortos.length} font <20px`);
}
console.log(`${ok}/${total}`);
process.exit(ok === total ? 0 : 1);
