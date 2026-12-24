// 2026-12-24 · Aina ordenó restaurar el formato de cuentas e iniciar sesión
// tal como estaba antes de los rediseños de hoy (radios, sombras y degradados
// originales), sin overlays cp-serio/cp-luminoso encima. Lo serio sigue en
// Administración, Publicaciones, Áreas, Tienda y Legales (otros tests).
import { readFileSync } from 'node:fs';
const ok=(c,m)=>{if(!c){console.error('FALLO:',m);process.exit(1)}};
for(const f of ['web/cuenta-titular.html','web/cuenta-especialista.html','web/iniciar-sesion.html']){
  const h=readFileSync(f,'utf8');
  ok(!h.includes('cp-serio.css')&&!h.includes('cp-luminoso.css'),`${f}: sigue con overlay serio/luminoso`);
}
const tit=readFileSync('web/cuenta-titular.html','utf8');
ok(tit.includes('.ad{border-radius:26px'),'titular: formato original de tarjetas no restaurado');
ok(tit.includes('border:3px dashed #701d37'),'titular: candado original (dashed) no restaurado');
ok(tit.includes('foto-perfil-titular.jpg'),'titular: foto real de perfil perdida');
const ses=readFileSync('web/iniciar-sesion.html','utf8');
ok(ses.includes('border-radius:999px'),'iniciar sesion: boton pastilla original no restaurado');
console.log('cp-serio-migracion (formato restaurado) OK');
