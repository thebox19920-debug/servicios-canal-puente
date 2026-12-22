import {createHash,timingSafeEqual} from 'node:crypto'
import {Pool} from 'pg'
function previewAccess(req,res){
res.setHeader('Cache-Control','no-store')
if(req.method!=='POST'||!req.headers['content-type']?.startsWith('application/json'))return res.status(405).end()
const {code,action}=req.body||{}
if(typeof code!=='string'||code.length!==16||!timingSafeEqual(createHash('sha256').update(code).digest(),Buffer.from('c961f5efdc94de5c5b86cf88d375eee373479cbf3b1c8f88be3fb7fabce0c769','hex')))return res.status(403).json({ok:false})
if(!['access','preview'].includes(action))return res.status(400).end()
return res.json({ok:true,scope:'private-preview',expires:Date.now()+86400000})
}
async function adminRecovery(req,res){
res.setHeader('Cache-Control','no-store');res.setHeader('X-Robots-Tag','noindex, nofollow');
const generic={ok:true,estado:'pedido',mensaje:'Pedido recibido. Si ese correo es el de tu cuenta de administradora, te llegará un enlace seguro. Revisa también correo no deseado o spam.'};
if(req.method!=='POST'||!req.headers['content-type']?.startsWith('application/json'))return res.status(405).json({ok:false,estado:'metodo',mensaje:'No se pudo pedir el enlace.'});
const email=String(req.body?.email||'').trim().toLowerCase();
if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))return res.status(400).json({ok:false,estado:'correo',mensaje:'Escribe primero el correo de tu cuenta de administradora.'});
const url=(process.env.SUPABASE_URL||'').replace(/\/$/,''),anon=process.env.SUPABASE_ANON_KEY||'',service=process.env.SUPABASE_SERVICE_ROLE_KEY||'';
if(!/^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(url)||!anon||!service){console.error('cp_recovery_config_missing');return res.status(503).json({ok:false,estado:'servidor',mensaje:'La recuperación no está conectada en el servidor. Avísame y lo arreglo.'})}
const serviceHeaders={apikey:service,Authorization:'Bearer '+service};
try{
 let profiles=[],profilesStatus=0,adminHint='';
 if(process.env.SUPABASE_DB_URL){
  const pool=new Pool({connectionString:process.env.SUPABASE_DB_URL,max:1,connectionTimeoutMillis:4000,ssl:{rejectUnauthorized:false}});
  try{const result=await pool.query('select id,email,role,approval_status from public.profiles where lower(email)=lower($1) limit 1',[email]);profiles=result.rows;profilesStatus=200;if(!profiles.length){const admins=await pool.query("select email from public.profiles where role::text='ADMIN' and approval_status::text in ('APPROVED','APROBADO') order by created_at limit 1");const adminEmail=String(admins.rows[0]?.email||'').toLowerCase();if(adminEmail.includes('@')){const [name,domain]=adminEmail.split('@');adminHint=name.slice(0,2)+'***@'+domain}}}catch{profilesStatus=503}finally{await pool.end().catch(()=>{})}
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
 const confirmed=!!(authUser?.email_confirmed_at||authUser?.confirmed_at);
 console.log('cp_recovery_check',JSON.stringify({adminMatch,authUser:!!authUser,confirmed,authStatus,profilesStatus:profilesResponse.status}));
 if(authStatus>=500||(!profilesResponse.ok&&!authUser))return res.status(502).json({ok:false,estado:'servidor_'+profilesResponse.status+'_'+authStatus,mensaje:'No se pudo comprobar tu cuenta en Supabase. Avísame y lo arreglo.'});
 if(!authUser)return res.json({ok:true,estado:'sin_cuenta',mensaje:'Ese correo no figura como cuenta de administradora en Supabase, por eso no llega ningún enlace.'+(adminHint?' El correo administrador guardado empieza así: '+adminHint+'. Escribe ese correo completo y pulsa una sola vez.':' No sigas pulsando: hay que entrar con el correo correcto o crear/confirmar esa cuenta en Supabase.')});
 if(!confirmed)return res.json({ok:true,estado:'sin_confirmar',mensaje:'Esa cuenta existe en Supabase pero su correo no está confirmado, por eso no llega el enlace. Hay que confirmarla en Supabase antes de recuperar la contraseña.'});
 const redirect='https://servicios-canal-puente-pi.vercel.app/butaina';
 const recover=await fetch(url+'/auth/v1/recover?redirect_to='+encodeURIComponent(redirect),{method:'POST',headers:{apikey:anon,'Content-Type':'application/json'},body:JSON.stringify({email}),signal:AbortSignal.timeout(5000)});
 const detail=await recover.json().catch(()=>({}));
 const code=String(detail.error_code||detail.code||'').slice(0,80);
 console.log('cp_recovery_send',JSON.stringify({status:recover.status,code}));
 if(recover.status===429||code.includes('rate'))return res.status(429).json({ok:false,estado:'limite',mensaje:'Supabase ha pausado los correos de recuperación por demasiados intentos. Espera una hora y pulsa una sola vez.'});
 if(!recover.ok)return res.status(502).json({ok:false,estado:'supabase',mensaje:'Supabase no aceptó enviar el enlace. Avísame: hay que revisar su configuración de correo y dirección de vuelta.'});
 return res.json({...generic,estado:'enviado',mensaje:'Enlace seguro enviado a tu correo de administradora. Revisa también correo no deseado o spam y busca «Canal Puente» o «Supabase».'});
}catch(error){console.error('cp_recovery_error',String(error?.name||'error'));return res.status(502).json({ok:false,estado:'servidor',mensaje:'No se pudo conectar con Supabase para enviar el enlace. Avísame y lo arreglo.'})}
}
export default async function handler(req, res) {
  if(req.method==='POST' && req.query?.cpRecovery==='admin')return adminRecovery(req,res);
  if(req.method==='POST' && req.query?.cpPreview==='titular')return previewAccess(req,res);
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
