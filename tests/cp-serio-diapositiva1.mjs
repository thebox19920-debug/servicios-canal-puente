import {readFileSync,existsSync} from 'node:fs';
const css=readFileSync('web/assets/cp-serio.css','utf8');
const idx=readFileSync('web/index.html','utf8');
const ok=(c,m)=>{if(!c){console.error('FALLO:',m);process.exit(1)}};
ok(existsSync('web/assets/puente-atardecer-lexpuente.webp'),'falta foto puente atardecer');
ok(css.includes('puente-atardecer-lexpuente.webp'),'la banda no usa el puente dorado al atardecer');
ok(css.includes('--cp-serif')&&css.includes('Georgia'),'sin serif de la diapositiva');
ok(!css.includes('999px'),'cp-serio no debe usar pastillas 999px');
ok(!css.includes('dashed'),'cp-serio no debe usar dashed');
ok(idx.includes('cp-mundo')&&idx.includes('Un puente se construye desde las dos orillas'),'portada sin banda mundo diapositiva 1');
ok(idx.includes('Busco un servicio')&&idx.includes('Ofrezco un servicio'),'portada sin botones dorados de la diapositiva');
ok(idx.includes('cp-serio.css'),'index sin enlazar cp-serio');
// 2026-12-24: cuentas/iniciar-sesion/mi-cuenta restauradas a su formato por orden de Aina; cp-serio queda en estas:
for(const p of ['publicaciones','areas-de-actividad','tienda']){
  ok(readFileSync(`web/${p}.html`,'utf8').includes('cp-serio.css'),`${p} sin cp-serio`);
}
console.log('cp-serio-diapositiva1 OK');
