(()=>{'use strict';
const $=id=>document.getElementById(id),status=$('code-status'),codeForm=$('code-form'),signin=$('code-signin'),main=document.querySelector('main');
if(!status||!codeForm)return;
const db=window.SCP_SUPABASE;
const loginFormId='scp-admin-login';
function message(text){status.textContent=text;status.style.fontSize='1.25rem';status.style.fontWeight='700';status.style.lineHeight='1.45';status.setAttribute('tabindex','-1');status.scrollIntoView({block:'center',behavior:'smooth'})}
function enEspanol(error,fallback){
 const raw=String(error?.message||error||'').toLowerCase();
 if(raw.includes('invalid login')||raw.includes('invalid credentials'))return 'Correo o contraseña incorrectos. Revisa lo escrito con el ojo y vuelve a intentarlo. No sigas adivinando si no la recuerdas.';
 if(raw.includes('email not confirmed'))return 'Tu correo aún no está confirmado. Revisa tu correo y confirma la cuenta antes de entrar.';
 if(raw.includes('too many')||raw.includes('rate limit'))return 'Demasiados intentos seguidos. Espera unos minutos y vuelve a intentarlo.';
 if(raw.includes('failed to fetch')||raw.includes('network'))return 'No hay conexión con el servidor ahora. Revisa tu internet y vuelve a intentarlo.';
 if(raw.includes('invalid')&&raw.includes('email'))return 'El correo no está bien escrito. Revísalo y vuelve a intentarlo.';
 return fallback;
}
function ojo(input,nombre){
 if(!input||input.dataset.cpOjo)return;input.dataset.cpOjo='1';
 const wrap=document.createElement('span');wrap.style.cssText='display:flex;gap:.6rem;align-items:stretch';
 input.parentNode.insertBefore(wrap,input);wrap.append(input);input.style.flex='1';input.style.minWidth='0';
 const b=document.createElement('button');b.type='button';b.textContent='👁 Ver';b.setAttribute('aria-label','Ver '+nombre);b.setAttribute('aria-pressed','false');
 b.style.cssText='min-width:7.5rem;min-height:3.5rem;font-size:1.15rem;font-weight:700;cursor:pointer';
 b.addEventListener('click',()=>{const ver=input.type==='password';input.type=ver?'text':'password';b.textContent=ver?'🙈 Ocultar':'👁 Ver';b.setAttribute('aria-label',(ver?'Ocultar ':'Ver ')+nombre);b.setAttribute('aria-pressed',String(ver));input.focus()});
 wrap.append(b);
}
function sessionToken(){
 if(!db?.auth?.getSession)return Promise.resolve('');
 return db.auth.getSession().then(({data})=>data?.session?.access_token||'');
}
function showLogin(text=''){
 codeForm.hidden=true;
 if(signin)signin.hidden=false;
 const existing=main?.querySelector('#'+loginFormId);
 if(existing){if(text)message(text);return}
 if(!main||!db?.auth?.signInWithPassword){
  message(text||'No se ha podido cargar el formulario automático. Usa «Iniciar sesión en Canal Puente» para continuar.');
  return;
 }
 const box=document.createElement('form');box.id=loginFormId;box.className='notice';box.noValidate=true;
 const emailLabel=document.createElement('label');emailLabel.textContent='Correo electrónico';
 const email=document.createElement('input');email.type='email';email.name='email';email.autocomplete='username';email.required=true;emailLabel.append(email);
 const passLabel=document.createElement('label');passLabel.textContent='Contraseña';
 const pass=document.createElement('input');pass.type='password';pass.name='password';pass.autocomplete='current-password';pass.required=true;passLabel.append(pass);
 const button=document.createElement('button');button.type='submit';button.textContent='Iniciar sesión';
 box.append(emailLabel,passLabel,button);main.insertBefore(box,codeForm);ojo(pass,'la contraseña');
 if(signin)signin.hidden=true;
 box.addEventListener('submit',async event=>{
  event.preventDefault();
  if(!email.value.trim()){message('Falta tu correo electrónico. Escríbelo y pulsa «Iniciar sesión».');email.focus();return}
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.value.trim())){message('El correo no está bien escrito. Revísalo y vuelve a intentarlo.');email.focus();return}
  if(!pass.value){message('Falta tu contraseña. Escríbela y pulsa «Iniciar sesión».');pass.focus();return}
  button.disabled=true;message('Comprobando tu correo y tu contraseña… Espera un momento.');
  try{
   const {error}=await db.auth.signInWithPassword({email:email.value.trim().toLowerCase(),password:pass.value});
   if(error)throw error;
   message('Correcto: correo y contraseña aceptados. Comprobando que eres la administradora…');
   box.remove();await verifyAccount();
  }catch(error){message(enEspanol(error,'No se pudo iniciar sesión. Revisa tu correo y tu contraseña y vuelve a intentarlo.'))}
  finally{button.disabled=false}
 });
 if(text)message(text);else message('Inicia sesión con tu cuenta Canal Puente para continuar.');
}
async function verifyAccount(){
 const token=await sessionToken();
 if(!token){showLogin();return}
 const response=await fetch('/api/portal/me?flow=reserved',{headers:{Authorization:'Bearer '+token},cache:'no-store',credentials:'same-origin'});
 const data=await response.json().catch(()=>({}));
 if(response.status===401){showLogin('Tu sesión no está iniciada o ha caducado. Inicia sesión con tu cuenta Canal Puente para continuar.');return}
 if(!response.ok)throw Error('No se pudo comprobar tu cuenta en el servidor. Espera un momento y vuelve a intentarlo.');
 if(!data.admin){codeForm.hidden=true;if(signin)signin.hidden=true;message('Esta cuenta ha entrado, pero no tiene permiso de administradora de Canal Puente. Entra con tu cuenta autorizada de fundadora.');return}
 const login=main?.querySelector('#'+loginFormId);if(login)login.remove();
 if(signin)signin.hidden=true;
 codeForm.hidden=false;message('Cuenta autorizada. Introduce tu código de acceso Canal Puente.');
}
verifyAccount().catch(error=>showLogin(enEspanol(error,'No se pudo comprobar tu cuenta. Inicia sesión y vuelve a intentarlo.')));
codeForm.noValidate=true;ojo(codeForm.elements.code,'el código de acceso');
codeForm.addEventListener('submit',async event=>{
 event.preventDefault();const button=codeForm.querySelector('button');
 if(!codeForm.elements.code.value.trim()){message('Falta tu código de acceso de fundadora. Escríbelo y pulsa «Entrar en mi administración».');codeForm.elements.code.focus();return}
 if(codeForm.elements.code.value.trim().length<8){message('Tu código es demasiado corto: tiene que tener entre 8 y 16 números. Revísalo con el ojo.');codeForm.elements.code.focus();return}
 button.disabled=true;message('Comprobando tu código de fundadora… Espera un momento.');
 try{
  const token=await sessionToken();if(!token){showLogin('La sesión ha caducado. Inicia sesión de nuevo.');return}
  const response=await fetch('/api/portal/admin/unlock',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:JSON.stringify({code:codeForm.elements.code.value})});
  codeForm.elements.code.value='';const data=await response.json().catch(()=>({}));
  if(!response.ok)throw Error(response.status===401||response.status===403?'Código incorrecto. Revísalo con el ojo y vuelve a intentarlo. Si fallas 5 veces, se bloquea 15 minutos: no adivines.':'No se pudo comprobar el código en el servidor. Espera un momento y vuelve a intentarlo.');
  message('Correcto: código aceptado. Entrando en tu administración…');location.replace(new URLSearchParams(location.search).get('continuar')==='prueba-alta'?'/prueba-alta.html':'/administracion.html');
 }catch(error){message(enEspanol(error,'No se pudo comprobar el código. Vuelve a intentarlo.'))}
 finally{button.disabled=false}
});
})();