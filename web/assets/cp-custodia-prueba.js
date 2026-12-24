/* Canal Puente · Pagos y custodia EN PRUEBA (punto 5)
   SIN DINERO REAL: no cobra, no guarda tarjetas, no mueve euros.
   Es el circuito de estados que luego ejecutará un proveedor autorizado:
   retenido -> (incidencia: mediación, sigue retenido) ->
   liberado solo tras servicio completo + garantía + cierre confirmado,
   o devuelto tras mediación. Nunca liberar por fases. */
(function(root,factory){const api=factory();if(typeof module!=='undefined'&&module.exports)module.exports=api;if(root)root.CPCustodiaPrueba=api;if(typeof document!=='undefined')api.init();})(typeof window!=='undefined'?window:null,function(){
'use strict';
function crear(datos,ahora){
  const importe=Number(datos&&datos.importe);
  if(!datos||!datos.anuncioId)return{ok:false,errores:['Falta el anuncio del match: sin anuncio no hay custodia.']};
  if(!Number.isFinite(importe)||importe<=0||importe>1)return{ok:false,errores:['Importe de prueba: máximo 1,00 € y nunca cobrado.']};
  return{ok:true,registro:{id:'custodia-prueba-'+datos.anuncioId,anuncioId:datos.anuncioId,
    importe:Math.round(importe*100)/100,moneda:'EUR',modo:'prueba-sin-dinero-real',
    proveedor:{estado:'hueco listo, sin conectar',nombre:null},
    estado:'retenido-en-prueba',servicioCompleto:false,garantiaSuperada:false,
    cierreConfirmadoCliente:false,incidenciaAbierta:false,
    historial:[{accion:'retenido-en-prueba',fecha:ahora||null}],creado:ahora||null}};
}
function transicion(r,accion,ahora){
  if(!r)return{ok:false,errores:['No hay custodia.']};
  const c=JSON.parse(JSON.stringify(r));const fin=['liberado-en-prueba','devuelto-en-prueba'];
  if(fin.includes(c.estado))return{ok:false,errores:['Esta custodia de prueba ya está cerrada: '+c.estado+'.']};
  if(accion==='abrir-incidencia'){c.incidenciaAbierta=true;c.estado='mediacion-dinero-retenido';}
  else if(accion==='servicio-completo')c.servicioCompleto=true;
  else if(accion==='garantia-superada'){if(!c.servicioCompleto)return{ok:false,errores:['Primero el servicio completo: nunca liberar por fases.']};c.garantiaSuperada=true;}
  else if(accion==='resolver-incidencia'){if(!c.incidenciaAbierta)return{ok:false,errores:['No hay incidencia abierta que resolver.']};c.incidenciaAbierta=false;c.estado='retenido-en-prueba';}
  else if(accion==='cierre-confirmado'){if(!c.servicioCompleto||!c.garantiaSuperada)return{ok:false,errores:['Primero servicio completo y garantía; después tu cierre confirmado.']};c.cierreConfirmadoCliente=true;}
  else if(accion==='liberar'){
    if(c.incidenciaAbierta)return{ok:false,errores:['Incidencia abierta: el dinero sigue retenido en mediación.']};
    if(!c.servicioCompleto||!c.garantiaSuperada||!c.cierreConfirmadoCliente)
      return{ok:false,errores:['No se libera todavía: falta servicio completo, garantía superada o tu cierre confirmado. Nunca por fases.']};
    c.estado='liberado-en-prueba';
  }
  else if(accion==='devolver'){
    if(!c.incidenciaAbierta)return{ok:false,errores:['La devolución sale de una incidencia en mediación, no automática.']};
    c.estado='devuelto-en-prueba';c.incidenciaAbierta=false;
  }
  else return{ok:false,errores:['Acción no conocida.']};
  c.historial.push({accion,fecha:ahora||null});
  return{ok:true,registro:c};
}
function init(){
  const destino=document.getElementById('dinero')||document.getElementById('caja');
  if(!destino||document.getElementById('cp-custodia-prueba'))return;
  const CLAVE='cp-custodia-prueba-v2-'+location.pathname;
  const leer=()=>{try{return JSON.parse(localStorage.getItem(CLAVE)||'null')}catch(e){return null}};
  const guardar=r=>{try{localStorage.setItem(CLAVE,JSON.stringify(r))}catch(e){}};
  const caja=document.createElement('div');caja.id='cp-custodia-prueba';
  caja.setAttribute('style','border:3px solid #701d37;border-radius:22px;background:#fff;color:#002e2e;padding:24px;margin:22px 0;font-size:20px;line-height:1.55');
  caja.innerHTML='<h3 style="font-size:28px;color:#701d37;margin:0 0 10px">🔒 Custodia en prueba, sin dinero real</h3>'
   +'<p><strong>La verdad de hoy:</strong> esto <strong>no cobra ni mueve euros</strong> y no guarda tarjetas. '
   +'Es el circuito completo en prueba: dinero retenido, incidencia en mediación sin liberar, y liberación solo tras '
   +'servicio completo, garantía superada y cierre confirmado. <strong>Nunca por fases.</strong> '
   +'El hueco queda listo para el proveedor autorizado.</p>'
   +'<label style="display:block;font-weight:800;margin:14px 0 6px">Importe de prueba (€)</label>'
   +'<input id="cp-custodia-importe" type="number" min="1" step="0.01" value="1" max="1" style="width:100%;box-sizing:border-box;font-size:20px;padding:16px;border:3px solid #002e2e;border-radius:14px;background:#fff9e9">'
   +'<div id="cp-custodia-botones"></div><p id="cp-custodia-estado" aria-live="polite" style="font-weight:800"></p>';
  destino.appendChild(caja);
  const estado=caja.querySelector('#cp-custodia-estado'),botones=caja.querySelector('#cp-custodia-botones');
  const btn=(txt,accion)=>'<button type="button" data-custodia="'+accion+'" style="min-height:64px;width:100%;font-size:21px;font-weight:900;border-radius:16px;background:#002e2e;color:#ffda8b;border:3px solid #701d37;margin-top:12px;cursor:pointer">'+txt+'</button>';
  function pintar(msg){
    const r=leer();
    botones.innerHTML=!r?btn('Simular retención de prueba (no mueve dinero)','crear')
      :btn('Abrir incidencia (mediación)','abrir-incidencia')+btn('Marcar servicio completo','servicio-completo')
      +btn('Marcar garantía superada','garantia-superada')+btn('Confirmar cierre (cliente)','cierre-confirmado')
      +btn('Resolver incidencia a favor de seguir (mediación)','resolver-incidencia')+btn('Simular liberación (no mueve dinero)','liberar')+btn('Simular devolución tras mediación (no mueve dinero)','devolver');
    estado.textContent=msg||(r?('Estado: '+r.estado+' · '+r.importe+' € de prueba · sin dinero real.'):'Todavía no hay custodia de prueba.');
  }
  botones.addEventListener('click',e=>{
    const a=e.target.dataset&&e.target.dataset.custodia;if(!a)return;
    const ahora=new Date().toISOString();let res;
    if(a==='crear')res=crear({anuncioId:'match-prueba',importe:caja.querySelector('#cp-custodia-importe').value},ahora);
    else res=transicion(leer(),a,ahora);
    if(!res.ok){pintar('⛔ '+res.errores.join(' '));return;}
    guardar(res.registro);pintar('✅ Estado: '+res.registro.estado+' · '+res.registro.importe+' € de prueba · sin dinero real.');
  });
  pintar();
}
return{crear,transicion,init};
});
