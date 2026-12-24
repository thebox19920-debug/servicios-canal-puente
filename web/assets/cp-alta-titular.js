/* Alta directa de Titular desde Administracion: Aina rellena, la cuenta
   nace aprobada y al Titular le llega correo para poner su contrasena. */
(()=>{'use strict';
const open=document.getElementById('cp-open-titular'),form=document.getElementById('cp-alta-titular');
if(!open||!form)return;
open.addEventListener('click',()=>{const show=form.hidden;form.hidden=!show;open.setAttribute('aria-expanded',String(show));if(show)form.scrollIntoView({behavior:'smooth',block:'start'})});
form.addEventListener('submit',async e=>{e.preventDefault();
 const status=document.getElementById('cp-alta-titular-status'),btn=form.querySelector('button[type=submit]');
 const fd=new FormData(form),payload={name:String(fd.get('name')||'').trim(),email:String(fd.get('email')||'').trim(),phone:String(fd.get('phone')||'').trim(),city:String(fd.get('city')||'').trim()};
 btn.disabled=true;status.textContent='Dando de alta…';
 try{
  const session=await window.SCP_SUPABASE?.auth.getSession();
  const token=session?.data?.session?.access_token;
  if(!token)throw Error('Tu sesión de administradora no está activa. Entra otra vez por tu botón.');
  const r=await fetch('/api/portal/admin/direct-titular',{method:'POST',credentials:'same-origin',cache:'no-store',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:JSON.stringify(payload)});
  const d=await r.json().catch(()=>({}));
  if(!r.ok)throw Error(d.error||'No se pudo dar de alta.');
  status.textContent='✅ '+d.message;form.reset();
 }catch(err){status.textContent='⛔ '+err.message}
 finally{btn.disabled=false}});
})();
