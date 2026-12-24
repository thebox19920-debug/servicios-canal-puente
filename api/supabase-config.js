import {createHash,timingSafeEqual} from 'node:crypto'
import {Pool} from 'pg'
const recoveryHits=new Map();
const clientIp=req=>String(req.headers['x-real-ip']||'').trim()||String(req.headers['x-forwarded-for']||'').split(',').map(x=>x.trim()).filter(Boolean).pop()||'';
async function adminRecovery(req,res){
res.setHeader('Cache-Control','no-store');res.setHeader('X-Robots-Tag','noindex, nofollow');
const generic={ok:true,estado:'pedido',mensaje:'Pedido recibido. Si ese correo es el de tu cuenta de administradora, te llegará un enlace seguro. Revisa también correo no deseado o spam.'};
if(req.method!=='POST'||!req.headers['content-type']?.startsWith('application/json'))return res.status(405).json({ok:false,estado:'metodo',mensaje:'No se pudo pedir el enlace.'});
const originA=String(req.headers.origin||'');if(originA&&originA!=='https://servicios-canal-puente-pi.vercel.app'&&!originA.startsWith('https://servicios-canal-puente-'))return res.status(403).json({ok:false,estado:'origen',mensaje:'Solicitud no permitida.'});
const email=String(req.body?.email||'').trim().toLowerCase();
if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))return res.status(400).json({ok:false,estado:'correo',mensaje:'Escribe primero el correo de tu cuenta de administradora.'});
const clientIpA=clientIp(req);const hitKey='recovery:'+createHash('sha256').update(email+'|'+clientIpA).digest('hex');const ipKey='recovery-ip:'+createHash('sha256').update(clientIpA).digest('hex');
let pool=null;
if(process.env.SUPABASE_DB_URL){try{pool=new Pool({connectionString:process.env.SUPABASE_DB_URL,max:1,connectionTimeoutMillis:4000,ssl:{rejectUnauthorized:false}});const windowId=Math.floor(Date.now()/600000);const hit=await pool.query('insert into public.portal_admin_attempts (actor_id,window_id,attempts) values ($1,$2,1) on conflict (actor_id) do update set attempts=case when public.portal_admin_attempts.window_id=$2 then public.portal_admin_attempts.attempts+1 else 1 end,window_id=$2 returning attempts',[hitKey,windowId]);const ipHit=await pool.query('insert into public.portal_admin_attempts (actor_id,window_id,attempts) values ($1,$2,1) on conflict (actor_id) do update set attempts=case when public.portal_admin_attempts.window_id=$2 then public.portal_admin_attempts.attempts+1 else 1 end,window_id=$2 returning attempts',[ipKey,windowId]);if(Number(hit.rows[0]?.attempts||0)>1||Number(ipHit.rows[0]?.attempts||0)>5){await pool.end().catch(()=>{});return res.status(429).json({ok:false,estado:'limite',mensaje:'Ya se pidió un enlace hace poco. Revisa tu correo y espera 10 minutos antes de pedir otro.'})}}catch{if(pool)await pool.end().catch(()=>{});pool=null}}
if(!pool){const lastHit=recoveryHits.get(hitKey)||0;if(Date.now()-lastHit<600000)return res.status(429).json({ok:false,estado:'limite',mensaje:'Ya se pidió un enlace hace poco. Revisa tu correo y espera 10 minutos antes de pedir otro.'});if(recoveryHits.size>1000)recoveryHits.clear();recoveryHits.set(hitKey,Date.now())}
const url=(process.env.SUPABASE_URL||'').replace(/\/$/,''),anon=process.env.SUPABASE_ANON_KEY||'',service=process.env.SUPABASE_SERVICE_ROLE_KEY||'';
if(!/^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(url)||!anon||!service){console.error('cp_recovery_config_missing');if(pool)await pool.end().catch(()=>{});return res.status(503).json({ok:false,estado:'servidor',mensaje:'La recuperación no está conectada en el servidor. Avísame y lo arreglo.'})}
const serviceHeaders={apikey:service,Authorization:'Bearer '+service};
const founderEmails=new Set(String(process.env.SCP_FOUNDER_ADMIN_EMAILS||process.env.SCP_FOUNDER_ADMIN_EMAIL||'thebox19920@gmail.com,thebox1992@gmail.com').split(',').map(x=>x.trim().toLowerCase()).filter(Boolean));
const isFounder=founderEmails.has(email);
try{
 let profiles=[],profilesStatus=0;
 if(pool){
  try{const result=await pool.query('select id,email,role,approval_status from public.profiles where lower(email)=lower($1) limit 1',[email]);profiles=result.rows;profilesStatus=200}catch{profilesStatus=503}
 }
 const profilesResponse={ok:profilesStatus===200,status:profilesStatus};
 const adminProfile=Array.isArray(profiles)?profiles.find(p=>String(p.email||'').trim().toLowerCase()===email):null;const adminMatch=!!adminProfile&&String(adminProfile.role||'').toUpperCase()==='ADMIN'&&['APPROVED','APROBADO'].includes(String(adminProfile.approval_status||'').toUpperCase());
 let authUser=null,authStatus=0;
 if(adminProfile){
  const usersResponse=await fetch(url+'/auth/v1/admin/users/'+encodeURIComponent(adminProfile.id),{headers:serviceHeaders,cache:'no-store',signal:AbortSignal.timeout(4000)});
  authStatus=usersResponse.status;
  const usersData=usersResponse.ok?await usersResponse.json().catch(()=>({})):{};
  authUser=usersData?.id&&String(usersData.email||'').trim().toLowerCase()===email?usersData:null;
 }else{
  const usersResponse=await fetch(url+'/auth/v1/admin/users?page=1&per_page=1000',{headers:serviceHeaders,cache:'no-store',signal:AbortSignal.timeout(4000)});
  authStatus=usersResponse.status;
  const usersData=usersResponse.ok?await usersResponse.json().catch(()=>({})):{};
  authUser=(usersData.users||[]).find(u=>String(u.email||'').trim().toLowerCase()===email)||null;
 }
 let confirmed=!!(authUser?.email_confirmed_at||authUser?.confirmed_at);
 console.log('cp_recovery_check',JSON.stringify({adminMatch,authUser:!!authUser,confirmed,authStatus,profilesStatus:profilesResponse.status,isFounder}));
 if(authStatus>=500||(!profilesResponse.ok&&!authUser&&!isFounder))return res.status(502).json({ok:false,estado:'servidor',mensaje:'No se pudo comprobar tu cuenta en Supabase. Avísame y lo arreglo.'});
 const redirect='https://servicios-canal-puente-pi.vercel.app/butaina/';
 if(isFounder){
  let invited=false;
  if(!authUser){
   const invite=await fetch(url+'/auth/v1/invite?redirect_to='+encodeURIComponent(redirect),{method:'POST',headers:{...serviceHeaders,'Content-Type':'application/json'},body:JSON.stringify({email,data:{display_name:'Aina'}}),signal:AbortSignal.timeout(8000)});
   const inviteData=await invite.json().catch(()=>({}));
   console.log('cp_founder_invite',JSON.stringify({status:invite.status,code:String(inviteData.error_code||inviteData.code||'').slice(0,80)}));
   if(invite.status===429)return res.status(429).json({ok:false,estado:'limite',mensaje:'Supabase ha pausado los correos por demasiados intentos. Espera una hora y pulsa una sola vez.'});
   if(invite.ok&&inviteData?.id){authUser=inviteData;invited=true}
   else{
    const retry=await fetch(url+'/auth/v1/admin/users?page=1&per_page=1000',{headers:serviceHeaders,cache:'no-store',signal:AbortSignal.timeout(4000)});
    const retryData=retry.ok?await retry.json().catch(()=>({})):{};
    authUser=(retryData.users||[]).find(u=>String(u.email||'').trim().toLowerCase()===email)||null;
    if(!authUser)return res.status(502).json({ok:false,estado:'crear_cuenta',mensaje:'No se pudo crear tu cuenta de administradora ni enviar el enlace seguro. Avísame y lo arreglo.'});
   }
  }
  if(!pool)return res.status(503).json({ok:false,estado:'servidor',mensaje:'No se pudo vincular tu perfil de administradora en el servidor. Avísame y lo arreglo.'});
  if(!invited&&!(authUser.email_confirmed_at||authUser.confirmed_at)){
   // Seguridad: una cuenta pre-registrada sin confirmar no se confirma ni se promueve
   // sin prueba del buzón. Solo se envía el enlace genérico de recuperación.
   console.log('cp_founder_unconfirmed_no_promote',JSON.stringify({invited:false}));
   return res.json(generic);
  }
  if(invited||adminMatch)await pool.query(`insert into public.profiles (id,email,role,approval_status,is_subscribed,is_verified,display_name)
   values ($1,$2,'ADMIN','APPROVED',false,false,'Aina')
   on conflict (id) do update set email=excluded.email,role='ADMIN',approval_status='APPROVED',is_subscribed=false,is_verified=false,display_name=coalesce(nullif(public.profiles.display_name,''),'Aina'),updated_at=now()`,[authUser.id,email]);
  console.log('cp_founder_linked',JSON.stringify({invited,confirmed:!!(authUser.email_confirmed_at||authUser.confirmed_at)}));
  if(invited)return res.json(generic);
  if(!(authUser.email_confirmed_at||authUser.confirmed_at))return res.json(generic);
 }else{
  if(!authUser||!confirmed||!adminMatch)return res.json(generic);
 }
 const recover=await fetch(url+'/auth/v1/recover?redirect_to='+encodeURIComponent(redirect),{method:'POST',headers:{apikey:anon,'Content-Type':'application/json'},body:JSON.stringify({email}),signal:AbortSignal.timeout(5000)});
 const detail=await recover.json().catch(()=>({}));
 const code=String(detail.error_code||detail.code||'').slice(0,80);
 console.log('cp_recovery_send',JSON.stringify({status:recover.status,code}));
 if(recover.status===429||code.includes('rate'))return res.status(429).json({ok:false,estado:'limite',mensaje:'Supabase ha pausado los correos de recuperación por demasiados intentos. Espera una hora y pulsa una sola vez.'});
 if(!recover.ok)return res.status(502).json({ok:false,estado:'supabase',mensaje:'Supabase no aceptó enviar el enlace. Avísame: hay que revisar su configuración de correo y dirección de vuelta.'});
 return res.json(generic);
}catch(error){console.error('cp_recovery_error',String(error?.name||'error'));return res.status(502).json({ok:false,estado:'servidor',mensaje:'No se pudo conectar con Supabase para enviar el enlace. Avísame y lo arreglo.'})}finally{if(pool)await pool.end().catch(()=>{})}
}
async function generalRecovery(req,res){
res.setHeader('Cache-Control','no-store');res.setHeader('X-Robots-Tag','noindex, nofollow');
const generic={ok:true,estado:'pedido',mensaje:'Pedido recibido. Si ese correo tiene cuenta Canal Puente, te llegará un enlace seguro para poner tu contraseña nueva. Revisa también correo no deseado o spam.'};
if(req.method!=='POST'||!req.headers['content-type']?.startsWith('application/json'))return res.status(405).json({ok:false,estado:'metodo',mensaje:'No se pudo pedir el enlace.'});
const origin=String(req.headers.origin||'');if(origin&&origin!=='https://servicios-canal-puente-pi.vercel.app'&&!origin.startsWith('https://servicios-canal-puente-'))return res.status(403).json({ok:false,estado:'origen',mensaje:'Solicitud no permitida.'});
const email=String(req.body?.email||'').trim().toLowerCase();
if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))return res.status(400).json({ok:false,estado:'correo',mensaje:'Escribe el correo de tu cuenta para enviarte el enlace.'});
const ip=clientIp(req);
let pool=null;
try{
 if(process.env.SUPABASE_DB_URL){pool=new Pool({connectionString:process.env.SUPABASE_DB_URL,max:1,connectionTimeoutMillis:4000,ssl:{rejectUnauthorized:false}});const windowId=Math.floor(Date.now()/600000);
  for(const [prefix,value,cap] of [['general-recovery:',email+'|'+ip,1],['general-recovery-ip:',ip,5]]){const key=prefix+createHash('sha256').update(value).digest('hex');const hit=await pool.query('insert into public.portal_admin_attempts (actor_id,window_id,attempts) values ($1,$2,1) on conflict (actor_id) do update set attempts=case when public.portal_admin_attempts.window_id=$2 then public.portal_admin_attempts.attempts+1 else 1 end,window_id=$2 returning attempts',[key,windowId]);if(Number(hit.rows[0]?.attempts||0)>cap)return res.status(429).json({ok:false,estado:'limite',mensaje:'Ya se pidió un enlace hace poco. Revisa tu correo y espera 10 minutos antes de pedir otro.'})}}
}catch{if(pool)await pool.end().catch(()=>{});pool=null}
if(!pool){const key='general:'+createHash('sha256').update(email+'|'+ip).digest('hex');const lastHit=recoveryHits.get(key)||0;if(Date.now()-lastHit<600000)return res.status(429).json({ok:false,estado:'limite',mensaje:'Ya se pidió un enlace hace poco. Revisa tu correo y espera 10 minutos antes de pedir otro.'});if(recoveryHits.size>1000)recoveryHits.clear();recoveryHits.set(key,Date.now())}
const url=(process.env.SUPABASE_URL||'').replace(/\/$/,''),anon=process.env.SUPABASE_ANON_KEY||'';
if(!/^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(url)||!anon){console.error('cp_general_recovery_config_missing');return res.status(503).json({ok:false,estado:'servidor',mensaje:'La recuperación no está conectada en el servidor. Avísame y lo arreglo.'})}
try{
 const recover=await fetch(url+'/auth/v1/recover?redirect_to='+encodeURIComponent('https://servicios-canal-puente-pi.vercel.app/recuperar.html'),{method:'POST',headers:{apikey:anon,'Content-Type':'application/json'},body:JSON.stringify({email}),signal:AbortSignal.timeout(5000)});
 const detail=await recover.json().catch(()=>({}));const code=String(detail.error_code||detail.code||'').slice(0,80);
 console.log('cp_general_recovery_send',JSON.stringify({status:recover.status,code}));
 if(recover.status===429||code.includes('rate'))return res.status(429).json({ok:false,estado:'limite',mensaje:'Se han pausado los correos de recuperación por demasiados intentos. Espera una hora y pulsa una sola vez.'});
 // Respuesta genérica también si el correo no tiene cuenta: no revelar si existe.
 return res.json(generic);
}catch(error){console.error('cp_general_recovery_error',String(error?.name||'error'));return res.status(502).json({ok:false,estado:'servidor',mensaje:'No se pudo conectar para enviar el enlace. Avísame y lo arreglo.'})}
finally{if(pool)await pool.end().catch(()=>{})}
}
export default async function handler(req, res) {
  if(req.method==='POST' && req.query?.cpRecovery==='admin')return adminRecovery(req,res);
  if(req.method==='POST' && req.query?.cpRecovery==='general')return generalRecovery(req,res);
  res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store, max-age=0');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Robots-Tag', 'noindex, nofollow');

  const url = process.env.SUPABASE_URL || '';
  const key = process.env.SUPABASE_ANON_KEY || '';
  const validUrl = /^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(url);
  if (!validUrl || !key) {
    res.statusCode = 503;
    res.end('window.SCP_SUPABASE_CONFIG = {};');
    return;
  }

  res.statusCode = 200;
  res.end('window.SCP_SUPABASE_CONFIG = ' + JSON.stringify({
    SUPABASE_URL: url,
    SUPABASE_ANON_KEY: key
  }) + ';');
}
