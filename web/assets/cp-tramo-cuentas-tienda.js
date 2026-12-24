/* Canal Puente · cuentas entre móviles, tienda proveedores, recordatorios y legales */
(function(){
'use strict';
function el(t,c,x){var e=document.createElement(t);if(c)e.className=c;if(x)e.textContent=x;return e}
function lista(){try{return JSON.parse(localStorage.getItem('cp-recordatorios-citas')||'[]')}catch(e){return[]}}
function guardar(v){try{localStorage.setItem('cp-recordatorios-citas',JSON.stringify(v))}catch(e){}}
var main=document.querySelector('main')||document.body;
var s=el('section','cp-tramo');s.id='cp-cuentas-tienda-recordatorios';
s.innerHTML='<h2>Tu cuenta en cualquier móvil</h2><p>Entra con el mismo correo y contraseña en otro móvil y tu cuenta Canal Puente sigue siendo la misma. Los anuncios aceptados por administración salen en Publicaciones para todos; los pendientes solo los ves tú y administración. Sin aceptación de Administración, nada se publica fuera.</p><p><a href="/iniciar-sesion.html">Entrar con mi cuenta</a> · <a href="/publicaciones.html">Ver Publicaciones</a></p><h2>Tienda de proveedores</h2><p>Material de proveedores todavía sin acuerdo firmado. Todavía no hay compra, envío ni pago dentro de la tienda: sin proveedor firmado y sin pago seguro conectado, ningún botón cobra ni finge una compra.</p><p><a href="/tienda.html">Ver la tienda</a></p><h2>Recordatorios de citas</h2><p>Apunta tu cita y el aviso que quieres. Queda guardado en este móvil; el aviso al móvil llegará cuando conectemos notificaciones de verdad.</p>';
var f=el('form');f.innerHTML='<label>Qué cita es <input required name="que" autocomplete="off"></label> <label>Día y hora <input required type="datetime-local" name="cuando"></label> <label>Avisar <select name="aviso"><option>1 hora antes</option><option>3 horas antes</option><option>1 día antes</option></select></label> <button type="submit">Guardar recordatorio</button>';
var ul=el('ul');ul.id='cp-recordatorios-lista';
function pintar(){ul.replaceChildren();lista().forEach(function(r,i){var li=el('li','',r.que+' · '+r.cuando.replace('T',' ')+' · '+r.aviso+' ');var b=el('button','','Quitar');b.type='button';b.onclick=function(){var v=lista();v.splice(i,1);guardar(v);pintar()};li.append(b);ul.append(li)})}
f.onsubmit=function(e){e.preventDefault();var d=new FormData(f);var v=lista();v.push({que:d.get('que'),cuando:d.get('cuando'),aviso:d.get('aviso')});guardar(v);f.reset();pintar()};
var legal=el('p');legal.innerHTML='<strong>Textos legales básicos:</strong> <a href="/aviso-legal.html">Aviso legal</a> · <a href="/privacidad.html">Privacidad</a> · <a href="/cookies.html">Cookies</a> · <a href="/condiciones.html">Condiciones</a>. Borrador básico pendiente de revisión legal antes de operar con dinero y datos reales.';
s.append(f,ul,legal);main.append(s);pintar();
})();
