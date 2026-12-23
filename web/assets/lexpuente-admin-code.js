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
 if(raw.includes('otp_expired')||raw.includes('expired')||raw.includes('access_denied')||raw.includes('invalid')&&raw.includes('token'))return 'El enlace seguro ha caducado o ya se usó. Escribe tu correo y pulsa «He olvidado mi contraseña» para pedir otro.';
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
 const forgot=document.createElement('button');forgot.type='button';forgot.textContent='He olvidado mi contraseña';forgot.style.cssText='min-height:3.5rem;font-size:1.15rem;font-weight:700;cursor:pointer';
 const nota=document.createElement('p');nota.textContent='Pulsa «He olvidado mi contraseña» y te llegará un enlace seguro a tu correo para poner tu contraseña nueva viéndola con el ojo.';
 const pegarNota=document.createElement('p');pegarNota.textContent='Si el enlace del correo te llevó a una página que no carga, no pidas otro: copia esa dirección completa de arriba del navegador y pégala aquí.';pegarNota.style.cssText='font-size:1.15rem;font-weight:700;line-height:1.45';
 const pegarLabel=document.createElement('label');pegarLabel.textContent='Pega aquí el enlace que te llegó por correo';
 const pegar=document.createElement('input');pegar.type='text';pegar.autocomplete='off';pegar.placeholder='Pega el enlace completo aquí';pegarLabel.append(pegar);
 const pegarBtn=document.createElement('button');pegarBtn.type='button';pegarBtn.textContent='Usar este enlace y poner mi contraseña nueva';pegarBtn.style.cssText='min-height:3.5rem;font-size:1.15rem;font-weight:700;cursor:pointer';
 box.append(emailLabel,passLabel,button,forgot,nota,pegarNota,pegarLabel,pegarBtn);main.insertBefore(box,codeForm);ojo(pass,'la contraseña');
 pegarBtn.addEventListener('click',async()=>{
  const texto=pegar.value.trim();let url=null;
  try{url=new URL(texto)}catch{message('Ese texto no es un enlace completo. Copia la dirección entera de arriba del navegador y pégala aquí, sin escribir tu contraseña por chat.');pegar.focus();return}
  const q=new URLSearchParams(url.search),h=new URLSearchParams(url.hash.replace(/^#/,''));
  for(const [k,v] of h)if(!q.has(k))q.set(k,v);
  if(!q.has('access_token')&&!q.has('token_hash')&&!q.has('code')){message('En ese enlace no viene la llave segura. Pega el enlace completo que te llegó por correo, tal cual, sin recortarlo.');pegar.focus();return}
  pegar.value='';pegarBtn.disabled=true;message('Enlace recibido. Comprobando tu sesión segura… Espera un momento.');
  history.replaceState(null,'','/butaina#'+q.toString());
  try{await showRecovery()}catch{showLogin('El enlace seguro ha caducado o ya se usó. No pidas otro todavía: avísame y lo miramos sin gastar intentos.')}
  finally{pegarBtn.disabled=false}
 });
 if(signin)signin.hidden=true;
 forgot.addEventListener('click',async()=>{
  const correo=email.value.trim().toLowerCase();
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo)){message('Escribe primero el correo de tu cuenta de administradora y pulsa «He olvidado mi contraseña».');email.focus();return}
  const ultimo=Number(localStorage.getItem('cp-ultimo-enlace-admin')||0);
  if(Date.now()-ultimo<600000){message('Ya pediste un enlace hace poco. No pulses otra vez: Supabase pausa los correos si se piden seguidos. Revisa tu correo y, si el enlace te llevó a una página que no carga, pégalo en la caja de abajo.');return}
  forgot.disabled=true;message('Enviando el enlace seguro a tu correo… Espera un momento.');
  try{
   const respuesta=await fetch('/api/supabase-config?cpRecovery=admin',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:correo})});
   const datos=await respuesta.json().catch(()=>({}));
   if(!respuesta.ok||!datos.ok)throw Error(datos.mensaje||'No se pudo enviar el enlace seguro.');
   localStorage.setItem('cp-ultimo-enlace-admin',String(Date.now()));
   message(datos.mensaje+' Si no llega en 5 minutos, no sigas pulsando: avísame y lo miramos.');nota.textContent=datos.mensaje;nota.style.cssText='font-size:1.2rem;font-weight:700;line-height:1.45';nota.scrollIntoView({block:'center',behavior:'smooth'});
  }catch(error){message(error?.message||'No se pudo enviar el enlace seguro. Revisa el correo y vuelve a intentarlo.')}
  finally{forgot.disabled=false}
 });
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
function recoveryParams(){
 const params=new URLSearchParams(location.search);
 const hash=new URLSearchParams(location.hash.replace(/^#/,'')); 
 for(const [key,value] of hash)if(!params.has(key))params.set(key,value);
 return params;
}
async function recoverySession(){
 if(!db?.auth)throw Error('sin_conexion');
 const params=recoveryParams();
 const errorCode=params.get('error_code')||params.get('error')||'';
 if(errorCode)throw Error(errorCode+' '+(params.get('error_description')||''));
 const code=params.get('code');
 if(code&&db.auth.exchangeCodeForSession){
  const {data,error}=await db.auth.exchangeCodeForSession(code);
  if(error)throw error;
  if(data?.session)return data.session;
 }
 const tokenHash=params.get('token_hash');
 if(tokenHash&&db.auth.verifyOtp){
  const type=params.get('type')||'recovery';
  const {data,error}=await db.auth.verifyOtp({token_hash:tokenHash,type:['recovery','invite','signup','email'].includes(type)?type:'recovery'});
  if(error)throw error;
  if(data?.session)return data.session;
 }
 const accessToken=params.get('access_token'),refreshToken=params.get('refresh_token');
 if(accessToken&&refreshToken&&db.auth.setSession){
  const {data,error}=await db.auth.setSession({access_token:accessToken,refresh_token:refreshToken});
  if(error)throw error;
  if(data?.session)return data.session;
 }
 for(let intento=0;intento<12;intento++){
  const {data,error}=await db.auth.getSession();
  if(error)throw error;
  if(data?.session)return data.session;
  await new Promise(resolve=>setTimeout(resolve,300));
 }
 return null;
}
async function showRecovery(){
 codeForm.hidden=true;if(signin)signin.hidden=true;
 message('Enlace seguro recibido. Comprobando tu sesión… Espera un momento.');
 let session=null;
 try{session=await recoverySession()}catch(error){showLogin(enEspanol(error,'El enlace seguro no se pudo comprobar. Escribe tu correo y pulsa «He olvidado mi contraseña» para pedir otro.'));return}
 if(!session){showLogin('El enlace seguro ha caducado o ya se usó. Escribe tu correo y pulsa «He olvidado mi contraseña» para pedir otro.');return}
 const loginViejo=main?.querySelector('#'+loginFormId);if(loginViejo)loginViejo.remove();
 const box=document.createElement('form');box.className='notice';box.noValidate=true;
 const h=document.createElement('h2');h.textContent='Pon tu contraseña nueva';
 const nota=document.createElement('p');nota.textContent='Escríbela aquí, en esta página segura. Nunca la pongas por chat. Al menos 12 caracteres, con mayúscula, minúscula y número.';
 const l1=document.createElement('label');l1.textContent='Contraseña nueva';const p1=document.createElement('input');p1.type='password';p1.autocomplete='new-password';l1.append(p1);
 const l2=document.createElement('label');l2.textContent='Repítela';const p2=document.createElement('input');p2.type='password';p2.autocomplete='new-password';l2.append(p2);
 const b=document.createElement('button');b.type='submit';b.textContent='Guardar mi contraseña nueva';
 box.append(h,nota,l1,l2,b);main.insertBefore(box,codeForm);ojo(p1,'la contraseña nueva');ojo(p2,'la contraseña repetida');
 message('Enlace seguro correcto. Pon tu contraseña nueva y pulsa «Guardar mi contraseña nueva».');
 box.addEventListener('submit',async event=>{
  event.preventDefault();
  if(p1.value.length<12||!/[A-ZÁÉÍÓÚÑ]/.test(p1.value)||!/[a-záéíóúñ]/.test(p1.value)||!/\d/.test(p1.value)){message('La contraseña necesita al menos 12 caracteres, con mayúscula, minúscula y número.');p1.focus();return}
  if(p1.value!==p2.value){message('Las dos contraseñas no coinciden. Revísalas con el ojo.');p2.focus();return}
  b.disabled=true;message('Guardando tu contraseña nueva… Espera un momento.');
  try{
   const {error}=await db.auth.updateUser({password:p1.value});
   if(error)throw error;
   box.remove();history.replaceState(null,'','/butaina');
   message('Contraseña nueva guardada de verdad. Ahora comprobamos tu cuenta y te pedirá tu código de fundadora.');
   await verifyAccount();
  }catch(error){message(enEspanol(error,'No se pudo guardar. El enlace puede haber caducado: pide otro con «He olvidado mi contraseña».'))}
  finally{b.disabled=false}
 });
}
const entrada=recoveryParams();
if(entrada.get('recuperar')==='1'||entrada.has('code')||entrada.has('token_hash')||entrada.has('access_token')||entrada.has('error')||entrada.has('error_code')||['recovery','invite','signup'].includes(entrada.get('type')))showRecovery().catch(()=>showLogin('El enlace seguro ha caducado o ya se usó. Pide otro con «He olvidado mi contraseña».'));
else verifyAccount().catch(error=>showLogin(enEspanol(error,'No se pudo comprobar tu cuenta. Inicia sesión y vuelve a intentarlo.')));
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