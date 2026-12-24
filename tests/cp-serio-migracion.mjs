import {readFileSync} from 'node:fs';
const ok=(c,m)=>{if(!c){console.error('FALLO:',m);process.exit(1)}};
const styleOf=(f)=>{const t=readFileSync(f,'utf8');const m=t.match(/<style>[\s\S]*?<\/style>/);return m?m[0]:''};

for(const f of ['web/cuenta-titular.html','web/cuenta-especialista.html']){
  const s=styleOf(f);
  ok(!/border-radius:(2[2-9]|3[0-9]|[4-9][0-9])px/.test(s),`${f}: queda radio grande 22-99 en estilos`);
  ok(!s.includes('border-radius:999px'),`${f}: queda pastilla 999px`);
  ok(!s.includes('dashed'),`${f}: queda borde dashed`);
  ok(!/box-shadow:0 0 0 [0-9]/.test(s.replace(/:focus-visible\{[^}]*\}/g,'')),`${f}: queda halo de anillo en sombras`);
  ok(!s.includes('0 0 42px'),`${f}: queda halo luminoso 42px`);
}
const cuentaCss=readFileSync('web/assets/cp-cuenta.css','utf8');
ok(!cuentaCss.includes('999px')&&!cuentaCss.includes('dashed'),'cp-cuenta.css: pastillas o dashed');
ok(!/border-radius:(2[2-9]|3[0-9])px/.test(cuentaCss),'cp-cuenta.css: radio grande');

const tit=readFileSync('web/cuenta-titular.html','utf8');
ok(tit.includes('Bloqueado · Tu historia solo se abre dentro'),'titular: candado sin palabra Bloqueado');
ok(tit.includes('pic-protegida">Bloqueado</div>'),'titular: foto protegida sin bloque Bloqueado');
ok(!tit.includes('pic-protegida" aria-hidden="true">🛡️'),'titular: queda circulo emoji de escudo');
ok(tit.includes('outline:none'),'titular: foto sin limpiar contorno');

const esp=readFileSync('web/cuenta-especialista.html','utf8');
ok(esp.includes('Bloqueado · Publicidad en vídeo'),'especialista: bloqueada sin palabra Bloqueado');
ok(esp.includes('Bloqueado · Espacio compartido cerrado'),'especialista: candado-chat sin palabra Bloqueado');

const pub=readFileSync('web/publicaciones.html','utf8');
ok(pub.includes('font:19px/1.55 Arial'),'publicaciones: base no es 19px');
ok(!/<style>[\s\S]*?border-radius:28px/.test(pub),'publicaciones: queda radio 28px');

const serio=readFileSync('web/assets/cp-serio.css','utf8');
ok(serio.includes('cp-cuenta-real')&&serio.includes('min-height:64px!important'),'cp-serio: mi cuenta sin botones de 64');
ok(serio.includes('#scp-home-under-carousel-actions>.scp-header-whatsapp'),'cp-serio: barra bajo carrusel sin WhatsApp serio');
ok(!serio.includes('999px')&&!serio.includes('dashed'),'cp-serio: pastillas o dashed');

const ses=readFileSync('web/iniciar-sesion.html','utf8');
ok(!ses.includes('border-radius:999px'),'iniciar sesion: queda pastilla 999px');
ok(!ses.includes('linear-gradient(135deg,#701d37'),'iniciar sesion: queda degradado granate');
console.log('cp-serio-migracion OK');
