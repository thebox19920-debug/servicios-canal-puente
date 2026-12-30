/* Canal Puente · recordatorios de citas (formato sencillo de Aina, 2026-12-30):
   solo lo necesario. Fuera «Tu cuenta en cualquier móvil», fuera la tienda de
   proveedores en la cuenta del Cliente y fuera notas internas de borrador. */
(function(){
'use strict';
function el(t,c,x){var e=document.createElement(t);if(c)e.className=c;if(x)e.textContent=x;return e}
function lista(){try{return JSON.parse(localStorage.getItem('cp-recordatorios-citas')||'[]')}catch(e){return[]}}
function guardar(v){try{localStorage.setItem('cp-recordatorios-citas',JSON.stringify(v))}catch(e){}}
function formatoCuando(c){return String(c||'').replace('T',' · ')}
var main=document.querySelector('main')||document.body;
var s=el('section','cp-tramo');s.id='cp-recordatorios';
s.innerHTML='<h2>Recordatorios de citas</h2><p>Apunta tus citas así: qué cita es, qué día, a qué hora y con qué especialista. El recordatorio te llegará como un mensaje a tu móvil.</p><p><strong>Ejemplos:</strong></p><ul><li>Primera visita y radiografía · Jueves 15 · 17:30 · con tu dentista</li><li>Revisión de un contrato · Martes 20 · 10:00 · con tu abogado</li></ul>';
var f=el('form');f.innerHTML='<label>Qué cita es <input required name="que" autocomplete="off"></label> <label>Día y hora <input required type="datetime-local" name="cuando"></label> <label>Con qué especialista <input required name="con" autocomplete="off"></label> <button type="submit">Guardar recordatorio</button>';
var ul=el('ul');ul.id='cp-recordatorios-lista';
function pintar(){ul.replaceChildren();lista().forEach(function(r,i){var li=el('li','',r.que+' · '+formatoCuando(r.cuando)+(r.con?' · con '+r.con:'')+' ');var b=el('button','','Quitar');b.type='button';b.onclick=function(){var v=lista();v.splice(i,1);guardar(v);pintar()};li.append(b);ul.append(li)})}
f.onsubmit=function(e){e.preventDefault();var d=new FormData(f);var v=lista();v.push({que:d.get('que'),cuando:d.get('cuando'),con:d.get('con')});guardar(v);f.reset();pintar()};
s.append(f,ul);main.append(s);pintar();
})();
