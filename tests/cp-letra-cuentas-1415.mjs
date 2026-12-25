// Tramo 2026-12-25 14:15 — letra de cuentas a 20px.
// Ningun texto de las dos cuentas de ejemplo puede quedar por debajo de 20px.
import { readFileSync } from 'node:fs';
let ok = 0, total = 0;
for (const f of ['web/cuenta-titular.html', 'web/cuenta-especialista.html', 'web/assets/cp-cuenta.css']) {
  const src = readFileSync(f, 'utf8');
  const malos = [...src.matchAll(/font-size:(\d+)px/g)].filter(m => +m[1] < 20);
  total++;
  if (malos.length === 0) { ok++; console.log(`OK ${f}: sin tamanos <20px`); }
  else console.log(`FALLO ${f}: ${malos.length} tamanos <20px`);
}
console.log(`${ok}/${total}`);
process.exit(ok === total ? 0 : 1);
