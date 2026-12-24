/* Alta directa de Cliente desde Administracion: ficha completa equivalente.
   Aina rellena, la cuenta nace aprobada y le llega correo para su contrasena. */
(()=>{'use strict';
const open=document.getElementById('cp-open-titular'),form=document.getElementById('cp-alta-titular');
const openSpec=document.getElementById('portal-open-invite'),formSpec=document.getElementById('portal-invite');
if(!open||!form)return;
open.addEventListener('click',()=>{const show=form.hidden;form.hidden=!show;open.setAttribute('aria-expanded',String(show));
 if(show&&formSpec){formSpec.hidden=true;openSpec?.setAttribute('aria-expanded','false')}
 /* Sin scroll automatico: los botones no se mueven y Aina no pierde su sitio. */});
openSpec?.addEventListener('click',()=>{if(formSpec&&!formSpec.hidden){form.hidden=true;open.setAttribute('aria-expanded','false')}});
form.addEventListener('submit',async e=>{e.preventDefault();
 const status=document.getElementById('cp-alta-titular-status'),btn=form.querySelector('button[type=submit]');
 const fd=new FormData(form),g=k=>String(fd.get(k)||'').trim();
 const payload={name:[g('firstName'),g('lastName')].filter(Boolean).join(' '),firstName:g('firstName'),lastName:g('lastName'),
  email:g('email'),phone:g('phone'),city:g('city'),address:g('address'),contactPreference:g('contactPreference'),
  interestArea:g('interestArea'),serviceLocation:g('serviceLocation'),requestSummary:g('requestSummary'),
  identityType:g('identityType'),identityExpiry:g('identityExpiry'),rulesAccepted:form.elements.rulesAccepted.checked};
 btn.disabled=true;status.textContent='Dando de alta…';
 try{
  const session=await window.SCP_SUPABASE?.auth.getSession();
  const token=session?.data?.session?.access_token;
  if(!token)throw Error('Tu sesión de administradora no está activa. Entra otra vez por tu botón.');
  const r=await fetch('/api/portal/admin/direct-titular',{method:'POST',credentials:'same-origin',cache:'no-store',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:JSON.stringify(payload)});
  const d=await r.json().catch(()=>({}));
  if(!r.ok)throw Error(d.error||'No se pudo dar de alta.');
  status.textContent='✅ '+d.message;form.reset();form.dataset.cpBorradorBorrado='1';window.cpBorrarBorradorFicha?.('cp-alta-titular');document.getElementById('cp-admin-refresh')?.click();
 }catch(err){status.textContent='⛔ '+err.message}
 finally{btn.disabled=false}});
})();
