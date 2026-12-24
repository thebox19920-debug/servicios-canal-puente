// Canal Puente: persistencia interior (2026-12-22).
// Publicar, editar y activar/desactivar deja de perderse al recargar.
// Solo guarda en este navegador hasta conectar la base de datos real.
// No toca cabezal, carrusel ni estética.
(function(){
  function leer(clave){try{return JSON.parse(localStorage.getItem(clave)||'null');}catch(e){return null;}}
  function guardar(clave,valor){try{localStorage.setItem(clave,JSON.stringify(valor));}catch(e){}}

  // ---------- Cuenta Titular: Mis anuncios ----------
  var seccion=document.getElementById('anuncios');
  if(seccion){
    var CLAVE='cp-anuncios-titular-v1';
    function fotoAnuncio(card){
      var campos={};
      card.querySelectorAll('[data-campo]').forEach(function(el){campos[el.dataset.campo]=el.textContent;});
      var h3=card.querySelector('h3');
      return {id:card.id,estado:card.dataset.estado||'activado',campos:campos,
        titulo:h3?h3.textContent:'',nuevo:!/^ad-(dental|juridico|salud)$/.test(card.id),
        sector:((card.querySelectorAll('.row .muted')[1])||{}).textContent||'',
        precio:(card.querySelector('.meta strong')||{}).textContent||'',
        dispo:(card.querySelector('.details span')||{}).textContent||''};
    }
    function guardarAnuncios(){
      var lista=[];
      seccion.querySelectorAll('article.ad').forEach(function(c){lista.push(fotoAnuncio(c));});
      guardar(CLAVE,lista);
    }
    function aplicarEstado(card,estado){
      card.dataset.estado=estado;
      var st=card.querySelector('.status'),fin=card.querySelector('.end'),
          btn=card.querySelector('[data-alternar]');
      if(estado==='desactivado'){
        if(st){st.textContent='● Desactivado';st.classList.add('pending');}
        if(fin)fin.textContent='Anuncio desactivado por ti. No se ha borrado; actívalo cuando quieras, sin reescribirlo.';
        if(btn)btn.textContent='Activar anuncio';
      }else{
        if(st){st.textContent='● Pendiente de conexión';st.classList.remove('pending');}
        if(fin)fin.innerHTML='Anuncio activado: tenéis 24 horas para elegiros. Si nadie se elige, quedará desactivado y podrás activarlo sin reescribirlo.';
        if(btn)btn.textContent='Desactivar anuncio';
      }
    }
    function recrearNuevo(a){
      var btnNuevo=document.getElementById('btn-nuevo');
      if(!btnNuevo||document.getElementById(a.id))return;
      var art=document.createElement('article');art.className='ad';art.id=a.id;
      art.innerHTML='<div class="row"><span class="status">● Pendiente de conexión</span><span class="muted">Anuncio de ejemplo · pendiente de revisión</span></div>'
        +'<div class="row"><small>Solicitud de servicio</small><span class="muted"></span></div>'
        +'<div class="person"><div class="pic" style="background-image:url(/assets/cuentas/foto-perfil-titular.jpg);background-size:cover;background-position:center"></div>'
        +'<div><small>Publicado por</small><br><strong>María García López</strong><div class="muted">Cuenta Titular</div><div class="trust">Identidad pendiente de revisión · Anuncio de ejemplo</div></div></div>'
        +'<h3></h3><p class="desc">Anuncio recién publicado desde tu cuenta. Tú marcas tu precio, tu disponibilidad y tus normas.</p>'
        +'<p class="meta">Presencial · Presupuesto: <strong></strong></p>'
        +'<div class="details"><div><small>Día y hora preferentes</small><span></span></div></div>'
        +'<div class="end"></div>'
        +'<div class="acciones"><button class="btn" data-alternar="'+a.id+'">Desactivar anuncio</button></div>'
        +'<p class="estado" id="estado-'+a.id.replace('ad-','')+'"></p>';
      art.querySelectorAll('.row .muted')[1].textContent=
        (a.sector&&a.sector!=='Anuncio de ejemplo · pendiente de revisión')?a.sector:'';
      art.querySelector('h3').textContent=a.titulo||'';
      art.querySelector('.meta strong').textContent=a.precio||'';
      art.querySelector('.details span').textContent=a.dispo||'';
      btnNuevo.parentNode.insertBefore(art,btnNuevo);
      aplicarEstado(art,a.estado||'activado');
    }
    var guardados=leer(CLAVE);
    if(guardados&&guardados.length){
      var vistos={};
      guardados=guardados.filter(function(a){
        if(!a||!a.id||vistos[a.id])return false;vistos[a.id]=1;return true;
      });
      guardados.forEach(function(a){
        if(a.nuevo)recrearNuevo(a);
        var card=document.getElementById(a.id);
        if(!card)return;
        Object.keys(a.campos||{}).forEach(function(k){
          var out=card.querySelector('[data-campo="'+k+'"]');
          if(out)out.textContent=a.campos[k];
        });
        aplicarEstado(card,a.estado||'activado');
      });
    }
    document.addEventListener('click',function(e){
      if(e.target.closest&&e.target.closest('[data-alternar]'))setTimeout(guardarAnuncios,0);
    });
    document.addEventListener('submit',function(){setTimeout(guardarAnuncios,0);});
  }

  // ---------- Cuenta Especialista: oferta y firma ----------
  var oferta=document.getElementById('oferta-publicada');
  if(oferta){
    var CLAVE_E='cp-especialista-v1';
    var datos=leer(CLAVE_E)||{};
    if(datos.ofertaResumen){
      document.getElementById('oferta-resumen').textContent=datos.ofertaResumen;
      oferta.classList.remove('oculto');
    }
    if(datos.firma){
      var est=document.getElementById('estado-firma-especialista');
      if(est)est.textContent='✅ Normas de la casa del Especialista firmadas. Queda registrado: fraude confirmado = expulsión inmediata de Canal Puente y de todo su ecosistema.';
    }
    document.addEventListener('submit',function(){
      setTimeout(function(){
        var d=leer(CLAVE_E)||{};
        var estOferta=document.getElementById('estado-oferta');
        if(!oferta.classList.contains('oculto')&&estOferta
           &&estOferta.textContent.indexOf('✅')===0){
          d.ofertaResumen=document.getElementById('oferta-resumen').textContent;
          if(d.ofertaActiva===undefined)d.ofertaActiva=true;
        }
        var est=document.getElementById('estado-firma-especialista');
        if(est&&est.textContent.indexOf('firmadas')>-1)d.firma=true;
        guardar(CLAVE_E,d);
      },0);
    });
  }

  // ---------- Tramo 2: espacio compartido, citas, incidencias ----------
  // Chat, siguiente cita, incidencia, denuncia, escudo y firma dejan de
  // perderse al recargar. Solo este navegador hasta la base de datos real.
  var esTitular=!!document.getElementById('chat-form-titular');
  var cajaChat=document.getElementById('chat-caja');
  if(cajaChat){
    var CLAVE2=esTitular?'cp-espacio-titular-v1':'cp-espacio-especialista-v1';
    var iniciales=cajaChat.querySelectorAll('.msg').length;
    var d2=leer(CLAVE2)||{};
    (d2.chat||[]).forEach(function(m){
      var p=document.createElement('p');p.className='msg '+(m.clase||'yo');
      var n=document.createElement('span');n.className='nombre';n.textContent=m.nombre||'';
      p.appendChild(n);p.appendChild(document.createTextNode(m.texto||''));
      cajaChat.appendChild(p);
    });
    function textoEstado(id){var e=document.getElementById(id);return e?e.textContent:'';}
    function ponerEstado(id,txt){var e=document.getElementById(id);if(e&&txt)e.textContent=txt;}
    if(d2.citaPedida){
      var bc=document.getElementById('btn-siguiente-cita');
      if(bc){bc.disabled=true;bc.textContent='✓ Siguiente cita pedida dentro de Canal Puente';}
      ponerEstado('estado-cita',d2.estadoCita);
    }
    ponerEstado('estado-incidencia',d2.estadoIncidencia);
    ponerEstado('estado-denuncia',d2.estadoDenuncia);
    ponerEstado('estado-presupuesto',d2.estadoPresupuesto);
    ponerEstado('estado-tras-visita',d2.estadoTrasVisita);
    ponerEstado('estado-firma-titular',d2.estadoFirmaTitular);
    if(d2.escudoActivo){
      ponerEstado('estado-suscripcion','🛡️ Ejemplo: escudo activado solo en esta cuenta ficticia · 7 €/mes de ejemplo, precio aún por cerrar con tu nivel Plata. Sirve para todos los sectores.');
      ponerEstado('estado-escudo','Ejemplo: escudo activado solo en esta cuenta ficticia · sin cobro ni renovación real.');
      ponerEstado('aviso-escudo','🛡️ Tu escudo está activo: 7 €/mes de ejemplo, precio aún por cerrar con tu nivel Plata, se renueva el día 1.');
      var bs=document.getElementById('btn-suscribir');
      if(bs){bs.textContent='✓ Escudo activo';bs.disabled=true;}
    }
    function guardarEspacio(){
      var msgs=[];
      cajaChat.querySelectorAll('.msg').forEach(function(p,i){
        if(i<iniciales)return;
        var n=p.querySelector('.nombre');
        msgs.push({clase:(p.className||'').replace('msg','').trim()||'yo',
          nombre:n?n.textContent:'',
          texto:p.textContent.slice(n?n.textContent.length:0)});
      });
      var bc2=document.getElementById('btn-siguiente-cita');
      var previo=leer(CLAVE2)||{};
      guardar(CLAVE2,{
        incidenciaTexto:previo.incidenciaTexto||'',
        chat:msgs.slice(-100),
        citaPedida:!!(bc2&&bc2.disabled),
        estadoCita:textoEstado('estado-cita'),
        estadoIncidencia:textoEstado('estado-incidencia'),
        estadoDenuncia:textoEstado('estado-denuncia'),
        estadoPresupuesto:textoEstado('estado-presupuesto'),
        estadoTrasVisita:textoEstado('estado-tras-visita'),
        estadoFirmaTitular:textoEstado('estado-firma-titular'),
        escudoActivo:!!(document.getElementById('btn-suscribir')&&document.getElementById('btn-suscribir').disabled)
      });
    }
    var formChatEsp=document.getElementById('chat-form');
    if(formChatEsp){
      formChatEsp.addEventListener('submit',function(ev){
        // El chat vigilado del Especialista ya bloquea la fuga antes;
        // aquí solo se recoge el mensaje bueno para que no se pierda.
        var t=document.getElementById('chat-texto');
        if(!t||!t.value.trim()){ev.preventDefault();return;}
        ev.preventDefault();
        var p=document.createElement('p');p.className='msg yo';
        var n=document.createElement('span');n.className='nombre';n.textContent='Tú';
        p.appendChild(n);p.appendChild(document.createTextNode(t.value.trim()));
        cajaChat.appendChild(p);t.value='';
        setTimeout(guardarEspacio,50);
      });
    }
    var formInc=document.getElementById('incidencia-form');
    if(formInc){
      if(d2.incidenciaTexto){
        var ta=formInc.querySelector('textarea');if(ta)ta.value=d2.incidenciaTexto;
      }
      formInc.addEventListener('submit',function(ev){
        ev.preventDefault();
        var ta2=formInc.querySelector('textarea');
        ponerEstado('estado-incidencia','EJEMPLO: incidencia anotada solo en este navegador. No se ha enviado ni se ha retenido dinero real.');
        var d3=leer(CLAVE2)||{};d3.incidenciaTexto=ta2?ta2.value:'';
        d3.estadoIncidencia=textoEstado('estado-incidencia');guardar(CLAVE2,d3);
      });
    }
    // Guardar tras cada acción y también cuando llega la respuesta del chat
    document.addEventListener('click',function(){setTimeout(guardarEspacio,50);setTimeout(guardarEspacio,1200);});
    document.addEventListener('submit',function(){setTimeout(guardarEspacio,50);setTimeout(guardarEspacio,1200);});
  }
})();
