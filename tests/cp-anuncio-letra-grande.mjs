import {readFileSync} from 'node:fs';
const tit=readFileSync('web/cuenta-titular.html','utf8');
let fails=0; const ok=(c,m)=>{if(!c){console.error('FAIL',m);fails++}};
// La tarjeta de anuncio de Cliente: los textos auxiliares que la regla general
// de 20-22px no alcanzaba (estado, muted, trust y small) quedan a 19px como minimo.
const regla='main .ad .status,main .ad .muted,main .ad .trust,main .ad small,main .ad .details small{font-size:19px;line-height:1.5}';
ok(tit.includes(regla),'cuenta Cliente: falta la regla de 19px para textos auxiliares del anuncio');
// La regla tiene que ir despues de la regla general de main, para que mande en pantalla.
const general=tit.indexOf('main p,main li,main label,main .desc');
const especifica=tit.indexOf(regla);
ok(general!==-1&&especifica>general,'cuenta Cliente: la regla de 19px no va despues de la general');
// Los cuerpos principales del anuncio siguen con la regla general grande.
ok(tit.includes('main .desc,main .details'),'cuenta Cliente: falta la regla general de desc/details');
if(fails){console.error(fails+' fallos');process.exit(1)}
console.log('cp-anuncio-letra-grande OK');
