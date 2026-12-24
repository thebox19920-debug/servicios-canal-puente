(()=>{'use strict';
const $=id=>document.getElementById(id),status=$('code-status'),codeForm=$('code-form'),resetForm=$('code-reset-form'),signin=$('code-signin'),main=document.querySelector('main');
if(!status||!codeForm)return;
const db=window.SCP_SUPABASE;
const loginFormId='scp-admin-login';
function message(text){status.textContent=text;status.style.fontSize='1.25rem';status.style.fontWeight='700';status.style.lineHeight='1.45';status.setAttribute('tabindex','-1');status.scrollIntoView({block:'center',behavior:'smooth'})}
function enEspanol(error,fallback){
 const raw=String(error?.message||error||'').toLowerCase(),code=String(error?.code||error?.error_code||'').toLowerCase(),st=Number(error?.status||0);
 if(code.includes('invalid_credentials')||raw.includes('invalid login')||raw.includes('invalid credentials'))return 'Correo o contraseña incorrectos. Revisa lo escrito con el ojo y vuelve a intentarlo. No sigas adivinando si no la recuerdas.';
 if(st===429||code.includes('rate')||raw.includes('too many')||raw.includes('rate limit'))return 'Demasiados intentos seguidos: el servidor ha pausado la entrada por seguridad. Espera 15 minutos sin pulsar nada y vuelve a intentarlo una sola vez.';
 if(raw.includes('email not confirmed'))return 'Tu correo aún no está confirmado. Revisa tu correo y confirma la cuenta antes de entrar.';
 if(raw.includes('too many')||raw.includes('rate limit'))return 'Demasiados intentos seguidos. Espera unos minutos y vuelve a intentarlo.';
 if(raw.includes('failed to fetch')||raw.includes('network'))return 'No hay conexión con el servidor ahora. Revisa tu internet y vuelve a intentarlo.';
 if(raw.includes('invalid')&&raw.includes('email'))return 'El correo no está bien escrito. Revísalo y vuelve a intentarlo.';
 if(raw.includes('otp_expired')||raw.includes('expired')||raw.includes('access_denied')||raw.includes('invalid')&&raw.includes('token'))return 'El enlace seguro ha caducado o ya se usó. Escribe tu correo y pulsa «He olvidado mi contraseña» para pedir otro.';
 if(raw.includes('same password')||raw.includes('different from'))return 'Esa contraseña ya era la anterior. Pon una distinta.';
 if(raw.includes('password')&&(raw.includes('weak')||raw.includes('short')||raw.includes('least')))return 'Contraseña rechazada por débil o corta. Pon al menos 12 caracteres, mayúscula, minúscula y número.';
 if(raw.includes('session')||raw.includes('jwt')||raw.includes('auth'))return 'La sesión segura ya no vale. Pide un enlace nuevo con «He olvidado mi contraseña», una sola vez.';
 if(raw.includes('tiempo')||raw.includes('timeout'))return 'El servidor tardó demasiado y no confirmó el guardado. Revisa tu internet y pulsa guardar otra vez, sin pedir otro enlace.';
 return fallback;
}
function conTiempo(promesa,ms=15000){return Promise.race([promesa,new Promise((_,rej)=>setTimeout(()=>rej(Error('timeout tiempo')),ms))])}
function ojo(input,nombre){
 if(!input||input.dataset.cpOjo)return;input.dataset.cpOjo='1';
 const wrap=document.createElement('span');wrap.style.cssText='display:block;width:100%';
 input.parentNode.insertBefore(wrap,input);wrap.append(input);
 input.style.cssText='display:block;width:100%;min-height:4.75rem;font-size:1.55rem;line-height:1.3;padding:.85rem 1rem;margin-top:.5rem;border:4px solid #002e2e;border-radius:.9rem;background:#ffffff;color:#002e2e;box-sizing:border-box';
 const b=document.createElement('button');b.type='button';b.textContent='👁 Ver';b.setAttribute('aria-label','Ver '+nombre);b.setAttribute('aria-pressed','false');
 b.style.cssText='display:block;width:100%;min-height:4.25rem;font-size:1.35rem;font-weight:800;cursor:pointer;margin-top:.6rem';
 b.addEventListener('click',()=>{const ver=input.type==='password';input.type=ver?'text':'password';b.textContent=ver?'🙈 Ocultar':'👁 Ver';b.setAttribute('aria-label',(ver?'Ocultar ':'Ver ')+nombre);b.setAttribute('aria-pressed',String(ver));input.focus()});
 wrap.append(b);
}
function sessionToken(){
 if(!db?.auth?.getSession)return Promise.resolve('');
 return db.auth.getSession().then(({data})=>data?.session?.access_token||'');
}
function showLogin(text=''){
 codeForm.hidden=true;if(resetForm)resetForm.hidden=true;
 if(signin)signin.hidden=false;
 const existing=main?.querySelector('#'+loginFormId);
 if(existing){if(text)message(text);return}
 if(!main||!db?.auth?.signInWithPassword){
  message(text||'No se ha podido cargar el formulario automático. Usa «Iniciar sesión en Canal Puente» para continuar.');
  return;
 }
 const box=document.createElement('form');box.id=loginFormId;box.className='notice cp-recuperacion-nueva';box.noValidate=true;
 const emailLabel=document.createElement('label');emailLabel.textContent='Correo electrónico';
 const email=document.createElement('input');email.type='email';email.name='email';email.autocomplete='username';email.required=true;emailLabel.append(email);
 const passLabel=document.createElement('label');passLabel.textContent='Contraseña';
 const pass=document.createElement('input');pass.type='password';pass.name='password';pass.autocomplete='current-password';pass.required=true;passLabel.append(pass);
 const button=document.createElement('button');button.type='submit';button.textContent='Entrar en mi administración';
 const forgot=document.createElement('button');forgot.type='button';forgot.textContent='He olvidado mi contraseña';forgot.style.cssText='min-height:3.5rem;font-size:1.15rem;font-weight:700;cursor:pointer';
 const nota=document.createElement('p');nota.textContent='¿No recuerdas tu contraseña? Pulsa «He olvidado mi contraseña»: es la puerta normal, sin pegar enlaces raros.';
 const sesionNota=document.createElement('p');sesionNota.textContent='Si entras desde este mismo aparato y este mismo navegador de siempre, tu sesión queda guardada: la próxima vez no te pedirá la contraseña, solo tu código de fundadora de 8 números.';
 const rec=document.createElement('section');rec.hidden=true;rec.setAttribute('aria-label','Recuperar mi contraseña');
 const recH=document.createElement('h2');recH.textContent='Recuperar mi contraseña';recH.style.cssText='font-size:1.8rem;line-height:1.2';
 const recPasos=document.createElement('p');recPasos.textContent='1. Escribe tu correo de administradora. 2. Pulsa «Enviarme el enlace». 3. Abre el enlace que te llegue por correo: volverá a esta misma página para poner tu contraseña nueva viéndola con el ojo.';recPasos.style.cssText='font-size:1.2rem;font-weight:700;line-height:1.5';
 const recLabel=document.createElement('label');recLabel.textContent='Tu correo de administradora';
 const recEmail=document.createElement('input');recEmail.type='email';recEmail.autocomplete='username';recEmail.required=true;recEmail.placeholder='tu-correo@ejemplo.com';recLabel.append(recEmail);
 const enviar=document.createElement('button');enviar.type='button';enviar.textContent='Enviarme el enlace';enviar.style.cssText='min-height:4rem;font-size:1.3rem;font-weight:800;cursor:pointer;width:100%';
 const recAviso=document.createElement('p');recAviso.setAttribute('role','status');recAviso.setAttribute('aria-live','polite');recAviso.style.cssText='font-size:1.2rem;font-weight:700;line-height:1.5';
 const volver=document.createElement('button');volver.type='button';volver.textContent='Volver a iniciar sesión';volver.style.cssText='min-height:3.5rem;font-size:1.15rem;font-weight:700;cursor:pointer';
 const rescate=document.createElement('details');rescate.setAttribute('aria-label','Pega aquí el enlace copiado');
 const rescateTitulo=document.createElement('summary');rescateTitulo.textContent='Solo si el enlace del correo abre una página que no carga: pega aquí el enlace copiado';
 const pegarNota=document.createElement('p');pegarNota.textContent='Si ya copiaste el enlace de la página que no carga, pégalo en esta caja grande. No pidas otro correo.';pegarNota.style.cssText='font-size:1.3rem;font-weight:700;line-height:1.5';
 const pegarLabel=document.createElement('label');pegarLabel.textContent='Enlace copiado';pegarLabel.style.cssText='font-size:1.3rem;font-weight:800';
 const pegar=document.createElement('input');pegar.type='text';pegar.autocomplete='off';pegar.placeholder='Pega el enlace completo aquí';pegar.style.cssText='min-height:4.5rem;font-size:1.3rem;width:100%';pegarLabel.append(pegar);
 const pegarBtn=document.createElement('button');pegarBtn.type='button';pegarBtn.textContent='Usar este enlace y poner mi contraseña nueva';pegarBtn.style.cssText='min-height:4.5rem;font-size:1.35rem;font-weight:800;cursor:pointer;width:100%';
 rescate.append(rescateTitulo,pegarNota,pegarLabel,pegarBtn);
 rec.append(recH,recPasos,recLabel,enviar,recAviso,volver);
 box.append(emailLabel,passLabel,button,forgot,nota,sesionNota,rec,rescate);main.insertBefore(box,codeForm);ojo(pass,'la contraseña');
 let frenoTimer=null;
 function actualizarFreno(){
  const ultimo=Number(localStorage.getItem('cp-ultimo-enlace-admin')||0),resta=600000-(Date.now()-ultimo);
  if(resta>0){enviar.disabled=true;const min=Math.ceil(resta/60000);enviar.textContent='Enlace ya pedido · espera '+min+(min===1?' minuto':' minutos');if(!recAviso.textContent)recAviso.textContent='Ya se pidió un enlace hace poco. Revisa tu correo, también no deseado o spam. No pulses otra vez: pedirlos seguidos hace que Supabase pause los correos.';return true}
  enviar.disabled=false;enviar.textContent='Enviarme el enlace';return false;
 }
 forgot.addEventListener('click',()=>{
  recEmail.value=email.value.trim();emailLabel.hidden=true;passLabel.hidden=true;button.hidden=true;forgot.hidden=true;nota.hidden=true;rec.hidden=false;
  actualizarFreno();message('Puerta normal de recuperación: escribe tu correo y pulsa «Enviarme el enlace» una sola vez.');recEmail.focus();
 });
 volver.addEventListener('click',()=>{rec.hidden=true;emailLabel.hidden=false;passLabel.hidden=false;button.hidden=false;forgot.hidden=false;nota.hidden=false;message('Inicia sesión con tu cuenta Canal Puente para continuar.');email.focus()});
 enviar.addEventListener('click',async()=>{
  const correo=recEmail.value.trim().toLowerCase();email.value=correo;
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo)){recAviso.textContent='Escribe primero tu correo de administradora, bien escrito.';message(recAviso.textContent);recEmail.focus();return}
  if(actualizarFreno()){message(recAviso.textContent);return}
  enviar.disabled=true;enviar.textContent='Enviando… espera un momento';recAviso.textContent='Enviando el enlace seguro a tu correo…';message(recAviso.textContent);
  try{
   const respuesta=await fetch('/api/supabase-config?cpRecovery=admin',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:correo})});
   const datos=await respuesta.json().catch(()=>({}));
   if(!respuesta.ok||!datos.ok)throw Error(datos.mensaje||'No se pudo enviar el enlace seguro.');
   localStorage.setItem('cp-ultimo-enlace-admin',String(Date.now()));
   recAviso.textContent=datos.mensaje+' Abre ese enlace: volverá a esta página para poner tu contraseña nueva. Si no llega en 5 minutos, no sigas pulsando: avísame y lo miramos sin gastar intentos.';
   message(recAviso.textContent);actualizarFreno();clearInterval(frenoTimer);frenoTimer=setInterval(actualizarFreno,30000);
  }catch(error){recAviso.textContent=error?.message||'No se pudo enviar el enlace seguro. Revisa el correo y vuelve a intentarlo.';message(recAviso.textContent);enviar.disabled=false;enviar.textContent='Enviarme el enlace'}
 });
 pegarBtn.addEventListener('click',async()=>{
  const texto=pegar.value.trim();let url=null;
  try{url=new URL(texto)}catch{message('Ese texto no es un enlace completo. Copia la dirección entera de arriba del navegador y pégala aquí, sin escribir tu contraseña por chat.');pegar.focus();return}
  const q=new URLSearchParams(url.search),h=new URLSearchParams(url.hash.replace(/^#/,''));
  for(const [k,v] of h)if(!q.has(k))q.set(k,v);
  if(!q.has('token_hash')&&q.has('token'))q.set('token_hash',q.get('token'));
  if(!q.has('access_token')&&!q.has('token_hash')&&!q.has('code')){message('En ese enlace no viene la llave segura. Pega el enlace completo que te llegó por correo, tal cual, sin recortarlo.');pegar.focus();return}
  pegar.value='';pegarBtn.disabled=true;message('Enlace recibido. Comprobando tu sesión segura… Espera un momento.');
  history.replaceState(null,'','/butaina/#'+q.toString());
  try{await showRecovery()}catch{showLogin('El enlace seguro ha caducado o ya se usó. No pidas otro todavía: avísame y lo miramos sin gastar intentos.')}
  finally{pegarBtn.disabled=false}
 });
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
  }catch(error){message(enEspanol(error,'No se pudo iniciar sesión. Revisa tu correo y tu contraseña y vuelve a intentarlo.'));button.disabled=false;return}
  message('Correcto: correo y contraseña aceptados. Comprobando que eres la administradora…');
  box.remove();await comprobarCuenta();
 });
 if(text)message(text);else message('Inicia sesión con tu correo y tu contraseña de administradora.');
}
async function verifyAccount(){
 const token=await sessionToken();
 if(!token){showLogin();return}
 const response=await fetch('/api/portal/me?flow=reserved',{headers:{Authorization:'Bearer '+token},cache:'no-store',credentials:'same-origin',signal:typeof AbortSignal!=='undefined'&&AbortSignal.timeout?AbortSignal.timeout(15000):undefined}).catch(()=>null);
 if(!response)throw Error('servidor-comprobacion');
 if(response.status===429)throw Error('limite-comprobacion');
 const data=await response.json().catch(()=>({}));
 if(response.status===401){showLogin('Tu sesión no está iniciada o ha caducado. Inicia sesión con tu cuenta Canal Puente para continuar.');return}
 if(!response.ok)throw Error('servidor-comprobacion');
 if(!data.admin){codeForm.hidden=true;if(resetForm)resetForm.hidden=true;if(signin)signin.hidden=true;message('Esta cuenta ha entrado, pero no tiene permiso de administradora de Canal Puente. Entra con tu cuenta autorizada de fundadora.');return}
 const login=main?.querySelector('#'+loginFormId);if(login)login.remove();
 if(signin)signin.hidden=true;
 if(resetForm)resetForm.hidden=true;codeForm.hidden=false;message('Cuenta autorizada. Introduce tu código de fundadora. Si no lo recuerdas, pulsa «No recuerdo mi código: crear uno nuevo».');
}
async function comprobarCuenta(){
 const viejo=main?.querySelector('#cp-reintento-admin');if(viejo)viejo.remove();
 try{await verifyAccount()}
 catch(error){
  const detalle=String(error?.message||'');
  if(detalle.includes('limite-comprobacion')){message('El servidor ha pausado las comprobaciones por demasiados intentos seguidos. Espera 15 minutos sin pulsar nada y vuelve a intentarlo una sola vez.');return}
  const sesionGuardada=await sessionToken().catch(()=> '');
  if(!sesionGuardada){showLogin();return}
  message('Tu correo y contraseña han entrado bien: el fallo está en la comprobación del servidor, no en tu contraseña. Espera unos segundos y pulsa «Comprobar otra vez». No escribas la contraseña de nuevo.');
  if(main&&codeForm){const b=document.createElement('button');b.type='button';b.id='cp-reintento-admin';b.textContent='Comprobar otra vez';b.addEventListener('click',async()=>{b.disabled=true;b.textContent='Comprobando… espera';await comprobarCuenta()});main.insertBefore(b,codeForm)}
 }
}
function recoveryParams(){
 const params=new URLSearchParams(location.search);
 const hash=new URLSearchParams(location.hash.replace(/^#/,'')); 
 for(const [key,value] of hash)if(!params.has(key))params.set(key,value);
 return params;
}
async function recoverySession(){
 if(!db?.auth)throw Error('sin_conexion');
 const params=recoveryParams();const hayLlave=params.has('code')||params.has('token_hash')||params.has('access_token');if(!hayLlave){const previa=await db.auth.getSession().catch(()=>null);if(previa?.data?.session){history.replaceState(null,'','/butaina/');return previa.data.session}}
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
 codeForm.hidden=true;if(resetForm)resetForm.hidden=true;if(signin)signin.hidden=true;
 message('Enlace seguro recibido. Comprobando tu sesión… Espera un momento.');
 let session=null;
 try{session=await recoverySession()}catch(error){showLogin(enEspanol(error,'El enlace seguro no se pudo comprobar. Escribe tu correo y pulsa «He olvidado mi contraseña» para pedir otro.'));return}
 if(!session){showLogin('El enlace seguro ha caducado o ya se usó. Escribe tu correo y pulsa «He olvidado mi contraseña» para pedir otro.');return}
 history.replaceState(null,'','/butaina/');try{sessionStorage.setItem('cp-recuperando-admin','1')}catch{}
 const loginViejo=main?.querySelector('#'+loginFormId);if(loginViejo)loginViejo.remove();main?.querySelectorAll('.cp-recuperacion-nueva').forEach(x=>x.remove());
 const box=document.createElement('form');box.className='notice cp-recuperacion-nueva';box.noValidate=true;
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
  b.disabled=true;b.textContent='Guardando… espera';message('Guardando tu contraseña nueva… Espera un momento, no cierres esta página.');
  try{
   const correo=session?.user?.email;if(!correo)throw Error('session sin correo');
   const {error}=await conTiempo(db.auth.updateUser({password:p1.value}));
   if(error)throw error;
   message('Guardada. Comprobando entrando con tu contraseña nueva…');
   const entrada=await conTiempo(db.auth.signInWithPassword({email:correo,password:p1.value}));
   if(entrada.error)throw Error('La contraseña se guardó, pero la comprobación de entrada falló: '+entrada.error.message);
   p1.value='';p2.value='';box.remove();try{sessionStorage.removeItem('cp-recuperando-admin')}catch{}history.replaceState(null,'','/butaina/');
   message('Contraseña nueva guardada y comprobada entrando. Ahora tu código de fundadora.');
   await comprobarCuenta();
  }catch(error){message(enEspanol(error,'No se pudo guardar ni comprobar. No pidas otro enlace todavía: avísame con este aviso exacto.'))}
  finally{b.disabled=false;b.textContent='Guardar mi contraseña nueva'}
 });
}
const entrada=recoveryParams();
let recuperando=false;try{recuperando=sessionStorage.getItem('cp-recuperando-admin')==='1'}catch{}
if(recuperando||entrada.get('recuperar')==='1'||entrada.has('code')||entrada.has('token_hash')||entrada.has('access_token')||entrada.has('error')||entrada.has('error_code')||['recovery','invite','signup'].includes(entrada.get('type')))showRecovery().catch(()=>showLogin('El enlace seguro ha caducado o ya se usó. Pide otro con «He olvidado mi contraseña».'));
else comprobarCuenta();
codeForm.noValidate=true;ojo(codeForm.elements.code,'el código de acceso');
codeForm.addEventListener('submit',async event=>{
 event.preventDefault();const button=codeForm.querySelector('button[type="submit"],button:not([type])');
 if(!codeForm.elements.code.value.trim()){message('Falta tu código de acceso de fundadora. Escríbelo y pulsa «Entrar en mi administración».');codeForm.elements.code.focus();return}
 if(!/^\d{8}$/.test(codeForm.elements.code.value.replace(/\s/g,''))){message('Tu código tiene que tener exactamente 8 números. Revísalo con el ojo.');codeForm.elements.code.focus();return}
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

const codeForgot=$('code-forgot'),codeResetBack=$('code-reset-back');
if(codeForgot&&resetForm)codeForgot.addEventListener('click',()=>{
 codeForm.hidden=true;resetForm.hidden=false;
 message('Crea tu código nuevo aquí, sin ponerlo por chat: contraseña actual, 8 números y repetirlos.');
 resetForm.elements.password.focus();
});
if(codeResetBack&&resetForm)codeResetBack.addEventListener('click',()=>{
 resetForm.hidden=true;codeForm.hidden=false;message('Introduce tu código de fundadora.');codeForm.elements.code.focus();
});
if(resetForm){
 resetForm.noValidate=true;
 ojo(resetForm.elements.password,'la contraseña actual');
 ojo(resetForm.elements.code,'el código nuevo');
 ojo(resetForm.elements.codeRepeat,'el código nuevo repetido');
 resetForm.addEventListener('submit',async event=>{
  event.preventDefault();
  const button=resetForm.querySelector('button[type="submit"],button:not([type])');
  const password=resetForm.elements.password.value;
  const code=resetForm.elements.code.value.replace(/\s/g,'');
  const codeRepeat=resetForm.elements.codeRepeat.value.replace(/\s/g,'');
  if(!password){message('Falta tu contraseña actual. Escríbela para crear tu código nuevo.');resetForm.elements.password.focus();return}
  if(!/^\d{8}$/.test(code)){message('El código nuevo tiene que tener exactamente 8 números.');resetForm.elements.code.focus();return}
  if(code!==codeRepeat){message('Los dos códigos no coinciden. Revísalos con el ojo.');resetForm.elements.codeRepeat.focus();return}
  if(/^(\d)\1{7}$/.test(code)||code==='12345678'||code==='87654321'){message('Ese código es demasiado fácil de adivinar. Elige otros 8 números.');resetForm.elements.code.focus();return}
  button.disabled=true;message('Creando tu código nuevo de forma segura… Espera un momento.');
  try{
   const token=await sessionToken();if(!token){showLogin('La sesión ha caducado. Inicia sesión de nuevo con tu contraseña.');return}
   const response=await fetch('/api/portal/admin/code-reset',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:JSON.stringify({password,code,codeRepeat})});
   const data=await response.json().catch(()=>({}));
   if(!response.ok)throw Error(data.error||'No se pudo crear el código nuevo. Espera un momento y vuelve a intentarlo.');
   resetForm.elements.password.value='';resetForm.elements.code.value='';resetForm.elements.codeRepeat.value='';
   message(data.message||'Código nuevo creado y guardado. Entrando en tu administración…');
   location.replace('/administracion.html');
  }catch(error){message(enEspanol(error,'No se pudo crear el código nuevo. Revisa tu contraseña y vuelve a intentarlo.'))}
  finally{button.disabled=false}
 });
}
})();
