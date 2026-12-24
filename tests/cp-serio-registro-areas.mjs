import {readFileSync} from 'node:fs';
const ok=(c,m)=>{if(!c){console.error('FALLO:',m);process.exit(1)}};
const R=(f)=>readFileSync(f,'utf8');

/* Registro: CSS en origen sin pastillas, sin degradados, radios sobrios */
const reg=R('web/assets/lexpuente-registration.css');
ok(!reg.includes('999px'),'registro css: queda pastilla 999px');
ok(!reg.includes('linear-gradient'),'registro css: queda degradado');
ok(!/border-radius:(2[0-9]|3[0-9])px/.test(reg),'registro css: queda radio grande');
ok(reg.includes('.lp-entry-button')&&reg.includes('min-height:56px'),'registro css: boton de entrada sin 56px');
ok(reg.includes('font:600 16px/1.45'),'registro css: etiquetas de formulario pequenas');

/* Registro y registrarme enlazan el sistema serio; la frase exacta no se toca */
for(const f of ['web/registro.html','web/registrarme.html']){
  ok(R(f).includes('cp-serio.css'),`${f}: no enlaza cp-serio`);
}
ok(R('web/registro.html').includes('Crea tu cuenta de forma segura y gratuita'),'registro: frase exacta de Aina tocada');
ok(R('web/registro.html').includes('Regístrate mediante un proceso de verificación de identidad que garantiza la seguridad y la protección de tus datos personales.'),'registro: segunda frase exacta tocada');

/* CSS compartidos de áreas y legales */
const cards=R('web/assets/lexpuente-cards.css');
ok(!cards.includes('999px'),'cards css: queda pastilla 999px');
const san=R('web/assets/lexpuente-sanidad.css');
ok(!san.includes('border-radius:30px'),'sanidad css: queda pastilla 30px');
ok(san.includes('.health-card p{font-size:19px'),'sanidad css: texto de tarjeta pequeno');
const pay=R('web/assets/lexpuente-payments.css');
ok(!pay.includes('border-radius:30px'),'payments css: queda pastilla 30px');
ok(pay.includes('border-radius:12px'),'payments css: tarjetas sin radio sobrio');
ok(pay.includes('min-height:56px'),'payments css: botones sin 56px');
const con=R('web/assets/lexpuente-contact.css');
ok(con.includes('.lp-social-card span{font-size:16px'),'contacto css: letra pequena en redes');

/* Áreas individuales enlazadas y con ámbito serio */
for(const f of ['web/areas/sanidad.html','web/areas/tramites.html','web/areas/vivienda.html','web/areas/academia.html','web/areas/animales.html']){
  const t=R(f);
  ok(t.includes('cp-serio.css'),`${f}: no enlaza cp-serio`);
  ok(t.includes('<body class="cp-area">'),`${f}: body sin clase cp-area`);
}
const serio=R('web/assets/cp-serio.css');
ok(serio.includes('body.cp-area .hero'),'cp-serio: areas sin hero plano serio');
ok(serio.includes('body.cp-area .lp{border-radius:var(--cp-radio)}'),'cp-serio: medallon de area sin radio sobrio');
ok(!serio.includes('999px')&&!serio.includes('dashed'),'cp-serio: pastillas o dashed');

/* Contacto enlazado y con reglas serias */
ok(R('web/contacto.html').includes('cp-serio.css'),'contacto: no enlaza cp-serio');
ok(serio.includes('body.lp-contact-page main .contact-card'),'cp-serio: contacto sin tarjeta seria');

/* Legales enlazados, con clase y suelo de letra */
for(const f of ['web/aviso-legal.html','web/privacidad.html','web/cookies.html','web/condiciones.html']){
  const t=R(f);
  ok(t.includes('cp-serio.css'),`${f}: no enlaza cp-serio`);
  ok(t.includes('<body class="cp-legal">'),`${f}: body sin clase cp-legal`);
}
ok(serio.includes('body.cp-legal main p'),'cp-serio: legales sin suelo de letra');
console.log('cp-serio-registro-areas OK');
