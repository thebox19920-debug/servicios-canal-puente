// Cuenta Canal Puente: navegación por secciones y acciones de prueba.
document.querySelectorAll('nav.menu button,[data-ruta-panel]').forEach(function(b){
  b.addEventListener('click',function(){
    document.querySelectorAll('nav.menu button,[data-ruta-panel]').forEach(function(x){x.setAttribute('aria-pressed','false')});
    b.setAttribute('aria-pressed','true');
    document.querySelectorAll('section.panel').forEach(function(s){s.classList.remove('activo')});
    var p=document.getElementById(b.dataset.panel); if(p){p.classList.add('activo');p.scrollIntoView({behavior:'smooth',block:'start'});}
  });
});
function decir(id,texto){var e=document.getElementById(id);if(e)e.textContent=texto;}
document.querySelectorAll('[data-accion]').forEach(function(b){
  b.addEventListener('click',function(){decir(b.dataset.accion,'(Ejemplo, no se ha hecho de verdad) '+(b.dataset.mensaje||'Hecho.'));});
});
var chatForm=document.getElementById('chat-form');
if(chatForm){chatForm.addEventListener('submit',function(e){e.preventDefault();var t=document.getElementById('chat-texto');if(!t.value.trim())return;var p=document.createElement('p');p.className='yo';p.textContent='Tú: '+t.value;document.getElementById('chat-caja').appendChild(p);t.value='';});}
document.querySelectorAll('.estrellas').forEach(function(caja){
  caja.querySelectorAll('button').forEach(function(b,i){
    b.addEventListener('click',function(){
      caja.querySelectorAll('button').forEach(function(x,j){x.classList.toggle('on',j<=i);});
      decir('estado-estrellas','Has puesto '+(i+1)+' estrellas. Gracias por valorar con sensatez.');
    });
  });
});
var inc=document.getElementById('incidencia-form');
if(inc){inc.addEventListener('submit',function(e){e.preventDefault();decir('estado-incidencia','EJEMPLO: incidencia anotada solo en este navegador. No se ha enviado ni se ha retenido dinero real.');inc.reset();});}
var cita=document.getElementById('cita-form');
if(cita){cita.addEventListener('submit',function(e){e.preventDefault();var q=document.getElementById('cita-que').value,c=document.getElementById('cita-cuando').value;var li=document.createElement('li');li.textContent=q+' — '+c;document.getElementById('lista-citas').appendChild(li);decir('estado-cita','Cita añadida a tu agenda. Los avisos al móvil aún no están conectados.');cita.reset();});}
// Contador 24 horas de coincidencias
var cuenta=document.getElementById('contador-24h');
if(cuenta){var fin=Date.now()+23*3600*1000+59*60000;setInterval(function(){var r=Math.max(0,fin-Date.now());var h=Math.floor(r/3600000),m=Math.floor(r%3600000/60000),s=Math.floor(r%60000/1000);cuenta.textContent=h+' h '+m+' min '+s+' s para elegiros';},1000);}
