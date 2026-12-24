import {adminUnlocked} from './admin-access.mjs';
import {syncScpUserProfile} from './module-a-schema.mjs';

const marketHeaders={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','X-Robots-Tag':'noindex,nofollow'};
const marketJSON=(data,status=200,headers={})=>Response.json(data,{status,headers:{...marketHeaders,...headers}});
const marketSectors=new Set(['sanidad','administrativo','academia','inmobiliario','bienestar','comunica','otros']);
const marketAvailability=new Set(['flexible','morning','afternoon','evening','weekend']);
const clean=(value,max=240)=>typeof value==='string'?value.trim().slice(0,max):'';
const normalized=value=>String(value||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('es').replace(/[^a-z0-9 ]/g,' ').replace(/\s+/g,' ').trim();
const marketAvailabilityMatches=(a,b)=>!!a&&!!b&&a===b;
const marketLocationMatches=(a,b)=>!!normalized(a)&&normalized(a)===normalized(b);
function marketIdentity(req){const id=req.headers.get('oai-authenticated-user-id'),email=req.headers.get('oai-authenticated-user-email')?.trim().toLowerCase();return id&&email&&id.length<=200&&email.length<=254?{id,email}:null}
async function marketBody(req,max=6000){const text=await req.text();if(text.length>max)throw Error('body');return JSON.parse(text)}
async function marketAccount(env,who){return env.DB.prepare('SELECT id,email,name,role,status FROM portal_users WHERE id=?').bind(who.id).first()}
async function marketEffectiveStatus(env,profile){const object=await env.BUCKET?.get('portal/access/'+encodeURIComponent(profile.email)+'.json');if(!object)return profile.status;try{return (await object.json()).status||profile.status}catch{return profile.status}}
function validUuid(value){return typeof value==='string'&&/^[a-f0-9-]{36}$/i.test(value)}
function roleTitle(role){return role==='collaborator'?'Usuario Especialista':'Usuario Titular'}
async function marketListingSpec(env,id){return env.DB.prepare('SELECT * FROM scp_listing_specs WHERE listing_id=?').bind(id).first()}
async function marketIsVerifiedSpecialist(env,id){const u=await env.DB.prepare("SELECT id,email,status FROM portal_users WHERE id=? AND role='collaborator' AND status='active'").bind(id).first();if(!u||await marketEffectiveStatus(env,u)!=='active')return false;const row=await env.DB.prepare("SELECT status FROM portal_collaborators WHERE email=?").bind(u.email).first();return row?.status==='active'}
async function marketExactMatch(env,demand,offer){const [dSpec,oSpec]=await Promise.all([marketListingSpec(env,demand.id),marketListingSpec(env,offer.id)]);return !!dSpec&&!!oSpec&&demand.sector===offer.sector&&marketLocationMatches(dSpec.location_key,oSpec.location_key)&&marketAvailabilityMatches(dSpec.time_slot_key,oSpec.time_slot_key)&&Number.isSafeInteger(dSpec.budget_cents)&&dSpec.budget_cents===offer.fixed_price_cents}
async function marketRefreshDemandMatches(env,demand){const offers=(await env.DB.prepare("SELECT * FROM scp_marketplace_listings WHERE kind='offer' AND status='published' AND sector=? ORDER BY created_at ASC LIMIT 500").bind(demand.sector).all()).results;const created=[];for(const offer of offers){if(!await marketIsVerifiedSpecialist(env,offer.owner_id)||!await marketExactMatch(env,demand,offer))continue;const id=crypto.randomUUID(),now=new Date().toISOString();try{await env.DB.prepare("INSERT INTO scp_service_matches(id,demand_id,offer_id,specialist_id,status,matched_criteria_json,matched_at) VALUES (?,?,?,?,?,?,?) ON CONFLICT(demand_id,offer_id) DO UPDATE SET specialist_id=excluded.specialist_id,status=CASE WHEN scp_service_matches.status IN ('connected','selected') THEN scp_service_matches.status ELSE 'candidate' END,matched_criteria_json=excluded.matched_criteria_json,matched_at=excluded.matched_at").bind(id,demand.id,offer.id,offer.owner_id,'candidate',JSON.stringify({sector:true,location:true,timeSlot:true,budget:true}),now).run();created.push(id)}catch{}}
 return created}
const workflowForCase=record=>record.payment_status==='held'?record.status==='in_progress'?'EN_CURSO':record.status==='holder_validation'?'VALIDACION_TITULAR':record.status==='closed'?'CERRADO':'HELD_IN_ESCROW':record.status==='awaiting_payment'?'PAGO_PENDIENTE':record.status==='incident'?'INCIDENCIA_REPORTADA':record.status==='rejected'?'CANCELADO':'CONEXION_CONFIRMADA';
async function listingPublic(row,env){if(!await marketIsVerifiedSpecialist(env,row.owner_id))return null;const spec=await marketListingSpec(env,row.id);return {id:row.id,kind:row.kind,title:row.title,sector:row.sector,city:row.city,details:row.details,availability:row.availability,priceCents:row.fixed_price_cents,name:'Especialista aceptado por Administración · identidad protegida hasta el pago',verified:false,locationKey:spec?.location_key||'',timeSlotKey:spec?.time_slot_key||'',createdAt:row.created_at}}
async function marketApi(req,env){
 // Sistema antiguo cerrado en su propia entrada (tramo 2026-12-24): el feed
 // seguro vive en api/portal-admin.js; esta función no debe servir datos
 // aunque cambie el orden del router.
 return marketJSON({error:'Sistema antiguo cerrado. Usa Publicaciones y tu cuenta Canal Puente: una sola fuente de verdad.'},410);
 const url=new URL(req.url),path=url.pathname.slice('/api/marketplace/'.length),method=req.method,who=marketIdentity(req);
 if(!env.DB)return marketJSON({error:'El área de publicaciones no está disponible ahora.'},503);
 if(!['GET','POST'].includes(method))return marketJSON({error:'Método no permitido.'},405);
 if(method==='POST'&&(req.headers.get('Origin')!==url.origin||!req.headers.get('Content-Type')?.toLowerCase().startsWith('application/json')))return marketJSON({error:'Solicitud no permitida.'},403);
 if(method==='GET'&&path==='feed'){
  const kind=url.searchParams.get('kind')||'offer',sector=url.searchParams.get('sector'),city=url.searchParams.get('city');
  if(kind==='demand'){
   if(!who)return marketJSON({error:'Inicia sesión y accede como Usuario Especialista.'},401);
   const profile=await marketAccount(env,who);if(!profile||profile.role!=='collaborator'||await marketEffectiveStatus(env,profile)!=='active')return marketJSON({error:'Solo los especialistas aceptados por Administración pueden consultar demandas compartidas.'},403);
   const detailsObject=await env.BUCKET?.get('portal/details/'+encodeURIComponent(who.email)+'.json'),details=detailsObject?await detailsObject.json():{};
   const matches=(await env.DB.prepare("SELECT d.* FROM scp_marketplace_listings d WHERE d.kind='demand' AND d.status='published' AND d.shared_with_verified=1 AND d.sector=? ORDER BY d.created_at ASC LIMIT 100").bind(details.sector||'').all()).results;
   const ownOffers=(await env.DB.prepare("SELECT * FROM scp_marketplace_listings WHERE owner_id=? AND kind='offer' AND sector=? AND status='published'").bind(who.id,details.sector||'').all()).results;
   const filtered=[];for(const item of matches){if(city&&!marketLocationMatches(item.city,city))continue;const matchedOffers=[];for(const offer of ownOffers){if(await marketExactMatch(env,item,offer))matchedOffers.push(offer.id)}if(matchedOffers.length){const spec=await marketListingSpec(env,item.id);const {owner_id:_o,public_name:_p,...safeItem}=item;filtered.push({...safeItem,budget_cents:spec?.budget_cents??null,urgency_mode:spec?.urgency_mode||null,requested_at:spec?.requested_at||null,matched_offer_ids:matchedOffers})}}
   return marketJSON({items:filtered,visibility:'Solo especialistas aceptados por Administración con coincidencia exacta de sector, zona, horario y presupuesto. La identidad del Usuario Titular permanece oculta.'});
  }
  if(kind==='public'){
   const items=[];
   try{const reqs=(await env.DB.prepare("SELECT id,sector,service_title,description,city,budget_cents,created_at FROM service_requests WHERE status='PUBLISHED' AND share_with_verified ORDER BY created_at DESC LIMIT 100").all()).results;
   for(const r of reqs)items.push({id:r.id,kind:'demand',title:r.service_title,sector:r.sector,city:r.city,details:r.description,priceCents:r.budget_cents,createdAt:r.created_at});}catch{}
   try{const offs=(await env.DB.prepare("SELECT id,sector,service_title,description,city,fixed_fee_cents,created_at FROM specialist_offers WHERE status='PUBLISHED' ORDER BY created_at DESC LIMIT 100").all()).results;
   for(const o of offs)items.push({id:o.id,kind:'offer',title:o.service_title,sector:o.sector,city:o.city,details:o.description,priceCents:o.fixed_fee_cents,createdAt:o.created_at});}catch{}
   try{const rows=(await env.DB.prepare("SELECT * FROM scp_marketplace_listings WHERE status='published' ORDER BY created_at DESC LIMIT 100").all()).results;
   for(const row of rows){if(row.kind==='offer'){const item=await listingPublic(row,env);if(item)items.push(item)}else items.push({id:row.id,kind:'demand',title:row.title,sector:row.sector,city:row.city,details:row.details,priceCents:row.spec?.budget_cents??null,createdAt:row.created_at})}}catch{}
   return marketJSON({items,visibility:'Solo anuncios aceptados en Administración Canal Puente.'});
  }
  if(kind!=='offer')return marketJSON({error:'Tipo de publicación no válido.'},400);
  const rows=(await env.DB.prepare("SELECT * FROM scp_marketplace_listings WHERE kind='offer' AND status='published' AND (? IS NULL OR sector=?) AND (? IS NULL OR lower(city)=lower(?)) ORDER BY created_at DESC LIMIT 100").bind(sector,sector,city,city).all()).results;
  const items=[];for(const row of rows){const item=await listingPublic(row,env);if(item)items.push(item)}
  return marketJSON({items,visibility:'Ofertas aceptadas por Administración. Identidad protegida hasta el pago.'});
 }
 if(!who)return marketJSON({error:'Inicia sesión con la cuenta asociada a tu perfil SCP.',signIn:'/signin-with-chatgpt?return_to=%2Fmi-cuenta.html'},401);
 const profile=await marketAccount(env,who),admin=!!(who.email&&env.STATISTICS_OWNER_EMAIL&&who.email===env.STATISTICS_OWNER_EMAIL.toLowerCase()),effectiveStatus=profile?await marketEffectiveStatus(env,profile):null;
 const scpProfile=await syncScpUserProfile(env,who,profile,admin,effectiveStatus);
 const adminRoute=path.startsWith('admin/');
 if(adminRoute&&(!admin||!await adminUnlocked(req,env)))return marketJSON({error:admin?'Introduce tu código del Acceso reservado SCP.':'Solo la administración puede realizar esta acción.',codeRequired:admin,url:'/acceso-scp.html'},admin?423:403);
 if(!admin&&(!profile||effectiveStatus!=='active'))return marketJSON({error:'Activa primero tu cuenta SCP para publicar o gestionar servicios.'},403);
 try{
  if(path==='mine'&&method==='GET'){
   const listings=(await env.DB.prepare('SELECT * FROM scp_marketplace_listings WHERE owner_id=? ORDER BY created_at DESC LIMIT 100').bind(who.id).all()).results;
   for(const listing of listings)listing.spec=await marketListingSpec(env,listing.id);
   const cases=(await env.DB.prepare('SELECT c.*,d.title AS demand_title,d.details AS demand_details,d.city AS demand_city,o.title AS offer_title,CASE WHEN c.payment_status IN (\'held\',\'released\') THEN o.public_name ELSE NULL END AS specialist_public_name,w.state AS workflow_state,w.is_subscribed_snapshot,w.refund_percent FROM scp_marketplace_cases c JOIN scp_marketplace_listings d ON d.id=c.demand_id JOIN scp_marketplace_listings o ON o.id=c.offer_id LEFT JOIN scp_service_workflows w ON w.case_id=c.id WHERE c.titular_id=? OR c.specialist_id=? ORDER BY c.created_at DESC LIMIT 100').bind(who.id,who.id).all()).results;
   for(const item of cases)if(!item.workflow_state)item.workflow_state=workflowForCase(item);
   const interests=profile?.role==='client'?(await env.DB.prepare("SELECT i.id,i.demand_id,i.offer_id,i.note,i.status,i.created_at,d.title AS demand_title,o.title AS offer_title,o.city AS offer_city,o.fixed_price_cents FROM scp_marketplace_interests i JOIN scp_marketplace_listings d ON d.id=i.demand_id JOIN scp_marketplace_listings o ON o.id=i.offer_id WHERE d.owner_id=? ORDER BY i.created_at DESC LIMIT 100").bind(who.id).all()).results:(await env.DB.prepare("SELECT i.id,i.demand_id,i.offer_id,i.note,i.status,i.created_at,d.title AS demand_title,d.city AS demand_city,d.details AS demand_details,o.title AS offer_title,o.fixed_price_cents FROM scp_marketplace_interests i JOIN scp_marketplace_listings d ON d.id=i.demand_id JOIN scp_marketplace_listings o ON o.id=i.offer_id WHERE i.specialist_id=? ORDER BY i.created_at DESC LIMIT 100").bind(who.id).all()).results;
   const reviews=profile?.role==='collaborator'?(await env.DB.prepare('SELECT r.id,r.case_id,r.rating,r.note,r.created_at,c.title FROM scp_private_reviews r JOIN scp_marketplace_cases c ON c.id=r.case_id WHERE r.specialist_id=? ORDER BY r.created_at DESC LIMIT 100').bind(who.id).all()).results:(await env.DB.prepare('SELECT r.id,r.case_id,r.rating,r.note,r.created_at,c.title FROM scp_private_reviews r JOIN scp_marketplace_cases c ON c.id=r.case_id WHERE r.titular_id=? ORDER BY r.created_at DESC LIMIT 100').bind(who.id).all()).results;
   const caseIds=cases.map(item=>item.id),events=caseIds.length?(await env.DB.prepare(`SELECT case_id,actor_id,kind,note,created_at FROM scp_marketplace_events WHERE case_id IN (${caseIds.map(()=>'?').join(',')}) AND kind NOT IN ('incident','incident_review') ORDER BY created_at ASC`).bind(...caseIds).all()).results:[];
   const internalNotes=admin?(await env.DB.prepare('SELECT id,specialist_id,note,created_at FROM scp_specialist_internal_notes ORDER BY created_at DESC LIMIT 200').all()).results:[];
   const candidateRows=profile?.role==='client'?(await env.DB.prepare("SELECT m.id AS match_id,m.status AS match_status,m.matched_at,o.*,d.id AS demand_id,d.title AS demand_title,d.owner_id AS demand_owner FROM scp_service_matches m JOIN scp_marketplace_listings d ON d.id=m.demand_id JOIN scp_marketplace_listings o ON o.id=m.offer_id WHERE d.owner_id=? AND d.status='published' AND o.status='published' AND m.status IN ('candidate','selected') ORDER BY m.matched_at DESC LIMIT 100").bind(who.id).all()).results:[];
   const candidateMatches=[];for(const match of candidateRows){if(await marketIsVerifiedSpecialist(env,match.owner_id)){const spec=await marketListingSpec(env,match.id);const {public_name:_pn,owner_id:_oid,specialist_id:_sid,...safeMatch}=match;candidateMatches.push({...safeMatch,name:'Especialista aceptado por Administración · identidad protegida hasta el pago',offer_spec:spec})}}
   const assignments=cases.length?(await env.DB.prepare(`SELECT * FROM scp_service_assignments WHERE case_id IN (${cases.map(()=>'?').join(',')}) ORDER BY case_id,sequence`).bind(...cases.map(item=>item.id)).all()).results:[];
   const incidents=admin?(await env.DB.prepare('SELECT i.*,c.title,c.total_price_cents,c.payment_status FROM scp_service_incidents i JOIN scp_marketplace_cases c ON c.id=i.case_id ORDER BY i.created_at DESC LIMIT 200').all()).results:profile?.role==='client'&&caseIds.length?(await env.DB.prepare(`SELECT i.id,i.case_id,i.status,i.created_at,c.title FROM scp_service_incidents i JOIN scp_marketplace_cases c ON c.id=i.case_id WHERE i.reported_by=? AND i.case_id IN (${caseIds.map(()=>'?').join(',')}) ORDER BY i.created_at DESC`).bind(who.id,...caseIds).all()).results:[];
   const payments=cases.length?(await env.DB.prepare(`SELECT case_id,provider,provider_payment_id,amount_cents,currency,status,created_at,updated_at FROM scp_payment_records WHERE case_id IN (${cases.map(()=>'?').join(',')})`).bind(...cases.map(item=>item.id)).all()).results:[];
   return marketJSON({profile:{role:profile?.role,canonicalRole:scpProfile?.role,name:profile?.name,isSubscribed:scpProfile?.isSubscribed||false,verified:scpProfile?.verificationStatus==='VERIFIED'},listings,cases,assignments,candidateMatches,events,interests,reviews,incidents,payments,internalNotes,paymentStatus:'not_configured',paymentsEnabled:false});
  }
  if(path==='listings'&&method==='POST'){
   if(!profile)return marketJSON({error:'Primero completa el registro de tu cuenta.'},409);
   const input=await marketBody(req),kind=input.kind,role=profile.role;
   if((kind==='demand'&&role!=='client')||(kind==='offer'&&role!=='collaborator')||!['demand','offer'].includes(kind))return marketJSON({error:'Cada perfil solo puede publicar el tipo de anuncio que le corresponde.'},403);
   const title=clean(input.title,120),sector=clean(input.sector,40),city=clean(input.city,100),details=clean(input.details,1600),availability=clean(input.availability,300);
   const price=Number(input.fixedPriceCents),budget=Number(input.budgetCents),urgencyMode=kind==='demand'?(input.urgencyMode==='scheduled'?'scheduled':'under_24h'):null,requestedAt=typeof input.requestedAt==='string'?input.requestedAt:null,urgency=urgencyMode==='under_24h'?'urgent':'normal';
   if(!title||!sector||!city||!details||!marketSectors.has(sector))return marketJSON({error:'Completa el título, sector, ciudad y descripción.'},400);
   if(/[^\s@]+@[^\s@]+\.[^\s@]{2,}/.test(title+' '+details)||/(?:\+?34[\s.-]?)?[6-9](?:[\s.-]?\d){8}\b/.test(title+' '+details)||/\b\d{8}[A-Za-z]\b/.test(title+' '+details))return marketJSON({error:'No escribas correo, teléfono ni DNI en el anuncio: tu identidad va protegida hasta el pago.'},400);
   if(!marketAvailability.has(availability))return marketJSON({error:'Selecciona una franja horaria válida.'},400);
   if(kind==='offer'&&(!Number.isSafeInteger(price)||price<100||price>100000000))return marketJSON({error:'Indica una tarifa cerrada válida en euros.'},400);
   if(kind==='demand'&&(!Number.isSafeInteger(budget)||budget<100||budget>100000000))return marketJSON({error:'Indica el presupuesto máximo cerrado del servicio.'},400);
   if(kind==='demand'&&urgencyMode==='scheduled'&&(!requestedAt||!Number.isFinite(Date.parse(requestedAt))||Date.parse(requestedAt)<=Date.now()))return marketJSON({error:'Elige una fecha y hora futura para el servicio programado.'},400);
   if(kind==='demand'&&urgencyMode==='under_24h'&&requestedAt)return marketJSON({error:'Para la modalidad urgente no se debe indicar una fecha programada.'},400);
   if(kind==='offer'&&!await marketIsVerifiedSpecialist(env,who.id))return marketJSON({error:'Solo un Usuario Especialista aceptado por Administración puede publicar una oferta.'},403);
   if(kind==='demand'&&input.shareWithVerified!==true)return marketJSON({error:'Para publicar la demanda debes autorizar que se comparta su descripción, sin tus datos personales, con especialistas aceptados por Administración del sector.'},400);
   const feeRule=await env.DB.prepare('SELECT amount_cents FROM scp_publication_fee_rules WHERE listing_kind=? AND active=1 ORDER BY updated_at DESC LIMIT 1').bind(kind).first();
   if(feeRule?.amount_cents>0)return marketJSON({error:'La tarifa de publicación está configurada, pero falta activar el cobro online. No se ha publicado ni cobrado nada.'},503);
   let publicName='';if(kind==='offer'){const data=await env.BUCKET?.get('portal/details/'+encodeURIComponent(who.email)+'.json');if(data){try{const d=await data.json();publicName=clean(d.businessName||profile.name,120)}catch{}}if(!publicName)publicName=clean(profile.name,120)}
   const now=new Date().toISOString(),id=crypto.randomUUID(),deadline=kind==='demand'&&urgencyMode==='under_24h'?new Date(Date.now()+86400000).toISOString():null;
   const status='submitted';
   await env.DB.batch([env.DB.prepare('INSERT INTO scp_marketplace_listings(id,owner_id,kind,title,sector,city,details,availability,urgency,fixed_price_cents,public_name,shared_with_verified,status,response_deadline,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)').bind(id,who.id,kind,title,sector,city,details,availability,urgency,kind==='offer'?price:null,publicName,kind==='demand'?1:0,status,deadline,now,now),env.DB.prepare('INSERT INTO scp_listing_specs(listing_id,urgency_mode,requested_at,location_key,time_slot_key,budget_cents,created_at) VALUES (?,?,?,?,?,?,?)').bind(id,urgencyMode,requestedAt,normalized(city),availability,kind==='demand'?budget:null,now)]);
   const matches=[];
   return marketJSON({id,status,kind,responseDeadline:deadline,matchCount:matches.length,message:'Anuncio recibido y pendiente de revisión en Administración Canal Puente. Solo saldrá cuando la administradora lo acepte.'},201);
  }
  if(path==='admin/queue'&&method==='GET'){
   const listings=(await env.DB.prepare("SELECT * FROM scp_marketplace_listings WHERE status IN ('submitted','published','matched','paused') ORDER BY CASE kind WHEN 'demand' THEN 0 ELSE 1 END,created_at ASC LIMIT 500").all()).results;for(const listing of listings)listing.spec=await marketListingSpec(env,listing.id);
   const cases=(await env.DB.prepare('SELECT c.*,w.state AS workflow_state,w.is_subscribed_snapshot,w.refund_percent FROM scp_marketplace_cases c LEFT JOIN scp_service_workflows w ON w.case_id=c.id ORDER BY c.created_at DESC LIMIT 500').all()).results;
   const interests=(await env.DB.prepare("SELECT i.*,d.title AS demand_title,d.city AS demand_city,o.title AS offer_title,o.fixed_price_cents,o.public_name,u.name AS specialist_name FROM scp_marketplace_interests i JOIN scp_marketplace_listings d ON d.id=i.demand_id JOIN scp_marketplace_listings o ON o.id=i.offer_id JOIN portal_users u ON u.id=i.specialist_id WHERE i.status IN ('interested','selected') ORDER BY CASE i.status WHEN 'selected' THEN 0 ELSE 1 END,i.created_at ASC LIMIT 500").all()).results;
   const reviews=(await env.DB.prepare('SELECT r.*,c.title FROM scp_private_reviews r JOIN scp_marketplace_cases c ON c.id=r.case_id ORDER BY r.created_at DESC LIMIT 500').all()).results;
   const newIncidents=(await env.DB.prepare('SELECT i.id,i.case_id,i.reported_by,i.reason AS note,i.status,i.created_at,c.title,c.sector,c.demand_id,c.specialist_id,c.total_price_cents,c.payment_status FROM scp_service_incidents i JOIN scp_marketplace_cases c ON c.id=i.case_id ORDER BY i.created_at DESC LIMIT 500').all()).results;
   const legacyIncidents=(await env.DB.prepare("SELECT e.id,e.case_id,e.actor_id AS reported_by,e.note,e.created_at,c.title,c.sector,c.demand_id,c.specialist_id,c.total_price_cents,c.payment_status FROM scp_marketplace_events e JOIN scp_marketplace_cases c ON c.id=e.case_id WHERE e.kind='incident' ORDER BY e.created_at DESC LIMIT 100").all()).results;
   const incidents=[...newIncidents,...legacyIncidents.filter(e=>!newIncidents.some(i=>i.case_id===e.case_id))].sort((a,b)=>b.created_at.localeCompare(a.created_at));
   const incidentNotes=(await env.DB.prepare('SELECT * FROM scp_marketplace_admin_notes ORDER BY created_at DESC LIMIT 500').all()).results;
   const specialistRows=(await env.DB.prepare("SELECT id,email,name FROM portal_users WHERE role='collaborator' AND status='active' ORDER BY name LIMIT 500").all()).results,specialists=[];for(const specialist of specialistRows)if(await marketIsVerifiedSpecialist(env,specialist.id))specialists.push(specialist);
   const internalNotes=(await env.DB.prepare('SELECT * FROM scp_specialist_internal_notes ORDER BY created_at DESC LIMIT 500').all()).results;
   const payments=(await env.DB.prepare('SELECT * FROM scp_payment_records ORDER BY created_at DESC LIMIT 500').all()).results;
   const feeRules=(await env.DB.prepare('SELECT * FROM scp_publication_fee_rules ORDER BY listing_kind,updated_at DESC').all()).results;
   return marketJSON({listings,cases,interests,reviews,incidents,incidentNotes,specialists,internalNotes,payments,feeRules,paymentsEnabled:false,paymentSetup:'Sin proveedor de custodia conectado. No se cobran, retienen, liquidan ni reembolsan fondos.'});
  }
  if(path==='admin/fees'&&method==='POST'){
   const input=await marketBody(req),kind=input.kind,amountCents=Number(input.amountCents),active=input.active===true;
   if(!['demand','offer'].includes(kind)||!Number.isSafeInteger(amountCents)||amountCents<0||amountCents>100000000)return marketJSON({error:'Indica un tipo de publicación y una tarifa válida en céntimos.'},400);
   const now=new Date().toISOString(),existing=await env.DB.prepare('SELECT id FROM scp_publication_fee_rules WHERE listing_kind=? AND active=1 ORDER BY updated_at DESC LIMIT 1').bind(kind).first(),id=existing?.id||crypto.randomUUID();
   await env.DB.batch([env.DB.prepare('UPDATE scp_publication_fee_rules SET active=0,updated_at=? WHERE listing_kind=? AND active=1').bind(now,kind),env.DB.prepare('INSERT INTO scp_publication_fee_rules(id,listing_kind,amount_cents,active,created_at,updated_at) VALUES (?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET amount_cents=excluded.amount_cents,active=excluded.active,updated_at=excluded.updated_at').bind(id,kind,amountCents,active?1:0,now,now)]);
   return marketJSON({kind,amountCents,active,paymentReady:false,message:active&&amountCents>0?'Tarifa guardada. Las nuevas publicaciones quedarán bloqueadas hasta habilitar un cobro online real; no se cobrará nada ahora.':'Tarifa guardada. No se ha iniciado ningún cobro.'});
  }
  if(path==='admin/listing'&&method==='POST'){
   const input=await marketBody(req),id=input.id,action=input.action;
   if(!validUuid(id)||!['publish','reject','pause','close'].includes(action))return marketJSON({error:'Indica una ficha y una acción válidas.'},400);
   const listing=await env.DB.prepare('SELECT * FROM scp_marketplace_listings WHERE id=?').bind(id).first();if(!listing)return marketJSON({error:'Publicación no encontrada.'},404);
   if(listing.kind==='demand'&&action==='publish'&&listing.shared_with_verified!==1)return marketJSON({error:'La demanda no tiene consentimiento para compartirse.'},409);
   if(action==='publish'){const feeRule=await env.DB.prepare('SELECT amount_cents FROM scp_publication_fee_rules WHERE listing_kind=? AND active=1 ORDER BY updated_at DESC LIMIT 1').bind(listing.kind).first();if(feeRule?.amount_cents>0)return marketJSON({error:'No se puede publicar: esta ficha requiere un cobro real y el proveedor de pagos aún no está habilitado.'},503)}
   if(listing.kind==='offer'&&action==='publish'){
    const owner=await env.DB.prepare("SELECT id,email,status FROM portal_users WHERE id=? AND role='collaborator'").bind(listing.owner_id).first();
    if(!owner||await marketEffectiveStatus(env,owner)!=='active')return marketJSON({error:'No se puede publicar: el especialista no está aceptado y activo.'},409);
   }
   const reason=clean(input.reason,1500);
   if(action==='reject'&&!reason)return marketJSON({error:'Escribe el motivo del rechazo: queda registrado y el anuncio no sale.'},400);
   const status=({publish:'published',reject:'rejected',pause:'paused',close:'closed'})[action],now=new Date().toISOString();
   try{await env.DB.prepare('ALTER TABLE scp_marketplace_listings ADD COLUMN IF NOT EXISTS admin_review_note TEXT NOT NULL DEFAULT \'\'').run()}catch{}
   await env.DB.prepare('UPDATE scp_marketplace_listings SET status=?,admin_review_note=?,updated_at=? WHERE id=?').bind(status,action==='reject'?reason:'',now,id).run();
   if(action==='publish'&&listing.kind==='demand')await marketRefreshDemandMatches(env,listing);
   if(action==='publish'&&listing.kind==='offer'){
    await env.DB.prepare('INSERT OR IGNORE INTO scp_listing_specs(listing_id,urgency_mode,requested_at,location_key,time_slot_key,budget_cents,created_at) VALUES (?,NULL,NULL,?,?,NULL,?)').bind(listing.id,normalized(listing.city),listing.availability,now).run();
    const demands=(await env.DB.prepare("SELECT * FROM scp_marketplace_listings WHERE kind='demand' AND status='published' AND sector=? AND shared_with_verified=1 ORDER BY created_at LIMIT 500").bind(listing.sector).all()).results;
    for(const demand of demands)await marketRefreshDemandMatches(env,demand);
   }
   return marketJSON({status,message:'Estado actualizado. La publicación se guarda en la base de datos SCP.'});
  }
  if(path==='admin/connect'&&method==='POST'){
   const input=await marketBody(req),interestId=input.interestId,fee=0;
   if(!validUuid(interestId))return marketJSON({error:'Elige una propuesta aceptada.'},400);
   const interest=await env.DB.prepare("SELECT * FROM scp_marketplace_interests WHERE id=? AND status='selected'").bind(interestId).first();if(!interest)return marketJSON({error:'La propuesta ya no está seleccionada por el Usuario Titular.'},409);
   const demand=await env.DB.prepare("SELECT * FROM scp_marketplace_listings WHERE id=? AND kind='demand' AND status IN ('published','matched') AND shared_with_verified=1").bind(interest.demand_id).first();
   const offer=await env.DB.prepare("SELECT * FROM scp_marketplace_listings WHERE id=? AND kind='offer' AND status='published'").bind(interest.offer_id).first();
   if(!demand||!offer||!await marketExactMatch(env,demand,offer))return marketJSON({error:'La oferta y la demanda deben coincidir exactamente en sector, zona, franja horaria y presupuesto.'},409);
   const specialist=await env.DB.prepare("SELECT id,email,status FROM portal_users WHERE id=? AND role='collaborator'").bind(offer.owner_id).first();
   if(!specialist||!await marketIsVerifiedSpecialist(env,specialist.id))return marketJSON({error:'El especialista debe estar aceptado por Administración y activo.'},409);
   
   const titular=await env.DB.prepare("SELECT id,email,status FROM portal_users WHERE id=? AND role='client' AND status='active'").bind(demand.owner_id).first();if(!titular)return marketJSON({error:'La cuenta titular ya no está activa.'},409);
   const activeCase=await env.DB.prepare("SELECT id FROM scp_marketplace_cases WHERE demand_id=? AND status NOT IN ('closed','rejected') LIMIT 1").bind(demand.id).first();if(activeCase)return marketJSON({error:'Esta demanda ya tiene un expediente activo.'},409);
   const id=crypto.randomUUID(),assignmentId=crypto.randomUUID(),paymentId=crypto.randomUUID(),now=new Date().toISOString(),total=offer.fixed_price_cents,holderProfile=await syncScpUserProfile(env,{id:titular.id,email:titular.email},titular,false,'active'),subscribed=holderProfile?.isSubscribed===true;
   await env.DB.batch([env.DB.prepare('INSERT INTO scp_marketplace_cases(id,demand_id,offer_id,titular_id,specialist_id,title,sector,specialist_price_cents,scp_fee_cents,total_price_cents,status,payment_status,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)').bind(id,demand.id,offer.id,titular.id,specialist.id,offer.title,offer.sector,offer.fixed_price_cents,fee,total,'connection_pending','provider_unconfigured',now,now),env.DB.prepare("INSERT INTO scp_service_workflows(case_id,state,is_subscribed_snapshot,refund_policy_version,refund_percent,active_assignment_id,updated_at) VALUES (?,'CONEXION_CONFIRMADA',?,'scp-refund-v1',?,?,?)").bind(id,subscribed?1:0,subscribed?100:90,assignmentId,now),env.DB.prepare("INSERT INTO scp_service_assignments(id,case_id,specialist_id,offer_id,sequence,status,agreed_amount_cents,payout_amount_cents,created_at) VALUES (?,?,?, ?,1,'PENDING',?,0,?)").bind(assignmentId,id,specialist.id,offer.id,offer.fixed_price_cents,now),env.DB.prepare("INSERT INTO scp_payment_records(id,case_id,provider,amount_cents,currency,status,idempotency_key,created_at,updated_at) VALUES (?,?,'stripe_connect',?,'EUR','provider_unconfigured',?,?,?)").bind(paymentId,id,total,'case-'+id+'-payment',now,now),env.DB.prepare("UPDATE scp_marketplace_listings SET status='matched',updated_at=? WHERE id=?").bind(now,demand.id),env.DB.prepare("UPDATE scp_marketplace_interests SET status='matched' WHERE id=? AND status='selected'").bind(interest.id),env.DB.prepare("UPDATE scp_service_matches SET status='connected' WHERE demand_id=? AND offer_id=?").bind(demand.id,offer.id),env.DB.prepare('INSERT INTO scp_marketplace_events(id,case_id,actor_id,kind,note,created_at) VALUES (?,?,?,?,?,?)').bind(crypto.randomUUID(),id,who.id,'connection_proposed','Conexión Canal Puente creada con precio cerrado y cero comisiones; custodia pendiente de proveedor autorizado.',now)]);
   return marketJSON({id,priceCents:total,scpFeeCents:fee,specialistNetCents:total-fee,paymentStatus:'provider_unconfigured',message:'Conexión propuesta. El cobro y la custodia siguen bloqueados hasta conectar un proveedor de pagos autorizado.'},201);
  }
  if(path==='interest'&&method==='POST'){
   if(profile?.role!=='collaborator')return marketJSON({error:'Solo un Usuario Especialista puede responder a una demanda.'},403);
   const input=await marketBody(req),demandId=input.demandId,offerId=input.offerId,note=clean(input.note,600);
   const demand=await env.DB.prepare("SELECT * FROM scp_marketplace_listings WHERE id=? AND kind='demand'").bind(demandId||'').first();
   const offer=await env.DB.prepare("SELECT * FROM scp_marketplace_listings WHERE id=? AND kind='offer'").bind(offerId||'').first();
   if(!await marketIsVerifiedSpecialist(env,who.id)||!demand||demand.owner_id===who.id||demand.status!=='published'||demand.shared_with_verified!==1||!offer||offer.status!=='published'||offer.owner_id!==who.id||!await marketExactMatch(env,demand,offer))return marketJSON({error:'La demanda o tu oferta ya no coinciden exactamente en sector, zona, horario y presupuesto, o el perfil no está aceptado por Administración.'},409);
   const id=crypto.randomUUID(),now=new Date().toISOString();try{await env.DB.prepare("INSERT INTO scp_marketplace_interests(id,demand_id,specialist_id,offer_id,note,status,created_at) VALUES (?,?,?,?,?,'interested',?)").bind(id,demand.id,who.id,offer.id,note,now).run()}catch{return marketJSON({error:'Ya has enviado una propuesta para esta demanda.'},409)}
   return marketJSON({id,status:'interested',message:'Tu propuesta privada se ha enviado al Usuario Titular para que la revise.'},201);
  }
  if(path==='interest/select'&&method==='POST'){
   if(profile?.role!=='client')return marketJSON({error:'Solo el Usuario Titular que publicó la demanda puede escoger una propuesta.'},403);
   const input=await marketBody(req),interest=await env.DB.prepare("SELECT i.id AS interest_id,i.specialist_id,i.offer_id,d.* FROM scp_marketplace_interests i JOIN scp_marketplace_listings d ON d.id=i.demand_id JOIN scp_marketplace_listings o ON o.id=i.offer_id WHERE i.id=? AND d.owner_id=? AND i.status IN ('interested','selected') AND d.status='published' AND o.status='published'").bind(input.interestId||'',who.id).first();if(!interest)return marketJSON({error:'Propuesta no encontrada o ya no disponible.'},404);
   const offer=await env.DB.prepare('SELECT * FROM scp_marketplace_listings WHERE id=?').bind(interest.offer_id).first();if(!offer||!await marketIsVerifiedSpecialist(env,interest.specialist_id)||!await marketExactMatch(env,interest,offer))return marketJSON({error:'La propuesta ya no cumple la casación exacta o el especialista no está aceptado por Administración.'},409);
   const now=new Date().toISOString();await env.DB.batch([env.DB.prepare("UPDATE scp_marketplace_interests SET status='interested' WHERE demand_id=? AND status='selected'").bind(interest.id),env.DB.prepare("UPDATE scp_marketplace_interests SET status='selected' WHERE id=?").bind(interest.interest_id),env.DB.prepare("UPDATE scp_service_matches SET status='selected' WHERE demand_id=? AND offer_id=? AND status IN ('candidate','selected')").bind(interest.id,interest.offer_id)]);return marketJSON({status:'selected',message:'Has seleccionado la propuesta. Canal Puente confirmará el precio cerrado, con cero comisiones, antes de crear el expediente.'});
  }
  if(path==='matches/select'&&method==='POST'){
   if(profile?.role!=='client')return marketJSON({error:'Solo un Usuario Titular puede elegir una coincidencia.'},403);
   const input=await marketBody(req),match=await env.DB.prepare("SELECT m.id AS match_id,m.status AS match_status,m.demand_id,m.offer_id,m.specialist_id,d.owner_id,d.status AS demand_status,d.shared_with_verified,o.status AS offer_status FROM scp_service_matches m JOIN scp_marketplace_listings d ON d.id=m.demand_id JOIN scp_marketplace_listings o ON o.id=m.offer_id WHERE m.id=?").bind(input.matchId||'').first();
   if(!match||match.owner_id!==who.id||match.demand_status!=='published'||match.offer_status!=='published'||match.shared_with_verified!==1||!['candidate','selected'].includes(match.match_status))return marketJSON({error:'La coincidencia ya no está disponible.'},409);
   const [demand,offer]=await Promise.all([env.DB.prepare('SELECT * FROM scp_marketplace_listings WHERE id=?').bind(match.demand_id).first(),env.DB.prepare('SELECT * FROM scp_marketplace_listings WHERE id=?').bind(match.offer_id).first()]);
   if(!await marketIsVerifiedSpecialist(env,match.specialist_id)||!await marketExactMatch(env,demand,offer))return marketJSON({error:'El especialista ya no está aceptado por Administración o la coincidencia ha cambiado.'},409);
   const now=new Date().toISOString(),interestId=crypto.randomUUID();await env.DB.batch([env.DB.prepare("INSERT INTO scp_marketplace_interests(id,demand_id,specialist_id,offer_id,note,status,created_at) VALUES (?,?,?,?,?,'selected',?) ON CONFLICT(demand_id,specialist_id) DO UPDATE SET offer_id=excluded.offer_id,note=excluded.note,status='selected'").bind(interestId,demand.id,match.specialist_id,offer.id,'Coincidencia exacta seleccionada por el Usuario Titular.',now),env.DB.prepare("UPDATE scp_marketplace_interests SET status='interested' WHERE demand_id=? AND specialist_id<>? AND status='selected'").bind(demand.id,match.specialist_id),env.DB.prepare("UPDATE scp_service_matches SET status='selected' WHERE id=?").bind(match.match_id)]);
   return marketJSON({status:'selected',message:'Has elegido al especialista aceptado por Administración. Canal Puente confirmará el precio cerrado, con cero comisiones, antes de abrir el expediente.'},201);
  }
  if(path==='admin/internal-note'&&method==='POST'){
   const input=await marketBody(req),specialistId=input.specialistId,note=clean(input.note,1500);
   const specialist=await env.DB.prepare("SELECT id FROM portal_users WHERE id=? AND role='collaborator'").bind(specialistId||'').first();if(!specialist||!note)return marketJSON({error:'Selecciona un especialista y escribe una nota interna.'},400);
   const id=crypto.randomUUID(),now=new Date().toISOString();await env.DB.prepare('INSERT INTO scp_specialist_internal_notes(id,specialist_id,admin_id,note,created_at) VALUES (?,?,?,?,?)').bind(id,specialist.id,who.id,note,now).run();return marketJSON({id,message:'Nota privada de SCP guardada. Solo la ve la administración.'},201);
  }
  if(path==='admin/incident-note'&&method==='POST'){
   const input=await marketBody(req),caseId=input.caseId,note=clean(input.note,1500),record=await env.DB.prepare('SELECT id FROM scp_marketplace_cases WHERE id=?').bind(caseId||'').first();
   if(!record||!note)return marketJSON({error:'Selecciona un expediente y escribe la nota de revisión.'},400);
   const id=crypto.randomUUID(),now=new Date().toISOString();await env.DB.prepare('INSERT INTO scp_marketplace_admin_notes(id,case_id,admin_id,note,created_at) VALUES (?,?,?,?,?)').bind(id,record.id,who.id,note,now).run();return marketJSON({id,message:'Revisión interna de la incidencia guardada. No se ha ejecutado ningún reembolso.'},201);
  }
  if(path==='admin/incident-action'&&method==='POST'){
   const input=await marketBody(req),incident=await env.DB.prepare('SELECT * FROM scp_service_incidents WHERE id=?').bind(input.incidentId||'').first();if(!incident)return marketJSON({error:'Incidencia no encontrada.'},404);
   const record=await env.DB.prepare('SELECT * FROM scp_marketplace_cases WHERE id=?').bind(incident.case_id).first();if(!record)return marketJSON({error:'Expediente no encontrado.'},404);
   const action=input.action,now=new Date().toISOString();
   if(action==='review'){
    await env.DB.prepare("UPDATE scp_service_incidents SET status='UNDER_REVIEW' WHERE id=? AND status='OPEN'").bind(incident.id).run();
    return marketJSON({status:'UNDER_REVIEW',message:'Incidencia marcada para revisión. No se han movido fondos.'});
   }
   if(action==='reassign'){
    if(record.payment_status!=='held')return marketJSON({error:'La reasignación con importe protegido requiere que el proveedor confirme una custodia real. No se modificó el expediente.'},409);
    const offer=await env.DB.prepare("SELECT * FROM scp_marketplace_listings WHERE id=? AND kind='offer' AND status='published'").bind(input.replacementOfferId||'').first();
    if(!offer||offer.owner_id===record.specialist_id||offer.sector!==record.sector||offer.fixed_price_cents!==record.total_price_cents||!await marketIsVerifiedSpecialist(env,offer.owner_id)||!await marketExactMatch(env,await env.DB.prepare('SELECT * FROM scp_marketplace_listings WHERE id=?').bind(record.demand_id).first(),offer))return marketJSON({error:'La nueva oferta debe ser de otro especialista aceptado por Administración y coincidir exactamente con el sector, zona, horario y precio protegido.'},409);
    const previous=await env.DB.prepare("SELECT id FROM scp_service_assignments WHERE case_id=? AND status IN ('ACTIVE','PENDING','COMPLETED') ORDER BY sequence DESC LIMIT 1").bind(record.id).first();
    const nextSequence=Number((await env.DB.prepare('SELECT COALESCE(MAX(sequence),0)+1 AS n FROM scp_service_assignments WHERE case_id=?').bind(record.id).first())?.n||1),assignmentId=crypto.randomUUID();
    await env.DB.batch([...(previous?[env.DB.prepare("UPDATE scp_service_assignments SET status='REPLACED',payout_amount_cents=0,ended_at=? WHERE id=?").bind(now,previous.id)]:[]),env.DB.prepare("INSERT INTO scp_service_assignments(id,case_id,specialist_id,offer_id,sequence,status,agreed_amount_cents,payout_amount_cents,created_at) VALUES (?,?,?,?,?,'ACTIVE',?,0,?)").bind(assignmentId,record.id,offer.owner_id,offer.id,nextSequence,record.total_price_cents,now),env.DB.prepare("UPDATE scp_marketplace_cases SET offer_id=?,specialist_id=?,status='in_progress',updated_at=? WHERE id=?").bind(offer.id,offer.owner_id,now,record.id),env.DB.prepare("UPDATE scp_service_workflows SET state='REASIGNADO',active_assignment_id=?,updated_at=? WHERE case_id=?").bind(assignmentId,now,record.id),env.DB.prepare("UPDATE scp_service_incidents SET status='REASSIGNED',replacement_assignment_id=?,resolution_note='Reasignación a oferta aceptada con el mismo importe protegido.',resolved_at=? WHERE id=?").bind(assignmentId,now,incident.id),env.DB.prepare("UPDATE scp_service_matches SET status='connected' WHERE demand_id=? AND offer_id=?").bind(record.demand_id,offer.id),env.DB.prepare('INSERT INTO scp_marketplace_events(id,case_id,actor_id,kind,note,created_at) VALUES (?,?,?,?,?,?)').bind(crypto.randomUUID(),record.id,who.id,'specialist_reassigned','SCP ha reasignado el expediente a otro especialista aceptado por Administración; el importe protegido se conserva.',now)]);
    return marketJSON({status:'REASSIGNED',paymentStatus:'held',message:'Expediente reasignado. La custodia confirmada permanece sin cambios; no se ha liberado ningún pago al especialista anterior.'});
   }
   if(action==='refund_unresolved'){
    if(record.payment_status!=='held')return marketJSON({error:'No consta una custodia real que el proveedor pueda reembolsar.'},409);
    await env.DB.batch([env.DB.prepare("UPDATE scp_service_incidents SET status='REFUND_PENDING',resolution_note='Incidencia validada; reembolso solicitado al proveedor.',resolved_at=? WHERE id=?").bind(now,incident.id),env.DB.prepare("UPDATE scp_service_workflows SET state='REFUND_PENDING',updated_at=? WHERE case_id=?").bind(now,record.id),env.DB.prepare("UPDATE scp_payment_records SET status='refund_pending',updated_at=? WHERE case_id=? AND status='held'").bind(now,record.id)]);
    return marketJSON({status:'REFUND_PENDING',refundPercent:record.titular_id?Number((await env.DB.prepare('SELECT refund_percent FROM scp_service_workflows WHERE case_id=?').bind(record.id).first())?.refund_percent||90):90,message:'Reembolso marcado como pendiente. Esta acción no ordena un movimiento bancario: falta la integración operativa del proveedor.'},202);
   }
   return marketJSON({error:'Acción de incidencia no válida.'},400);
  }
  if(path==='case-action'&&method==='POST'){
   const input=await marketBody(req),id=input.caseId,action=input.action,note=clean(input.note,1200);
   const record=await env.DB.prepare('SELECT * FROM scp_marketplace_cases WHERE id=?').bind(id||'').first();if(!record||![record.titular_id,record.specialist_id].includes(who.id))return marketJSON({error:'Servicio no encontrado.'},404);
   const actorRole=who.id===record.titular_id?'client':'collaborator',now=new Date().toISOString();
   if(actorRole==='collaborator'&&action==='view'&&record.status==='connection_pending'){
    await env.DB.batch([env.DB.prepare("UPDATE scp_service_workflows SET state='VISTO',updated_at=? WHERE case_id=? AND state='CONEXION_CONFIRMADA'").bind(now,id),env.DB.prepare('INSERT INTO scp_marketplace_events(id,case_id,actor_id,kind,note,created_at) VALUES (?,?,?,?,?,?)').bind(crypto.randomUUID(),id,who.id,'viewed','El especialista ha revisado la conexión.',now)]);return marketJSON({status:'VISTO',message:'Conexión marcada como vista.'});
   }
   if(actorRole==='collaborator'&&action==='accept'&&record.status==='connection_pending'){
    await env.DB.batch([env.DB.prepare("UPDATE scp_marketplace_cases SET status='awaiting_payment',updated_at=? WHERE id=?").bind(now,id),env.DB.prepare("UPDATE scp_service_workflows SET state='PAGO_PENDIENTE',updated_at=? WHERE case_id=?").bind(now,id),env.DB.prepare("UPDATE scp_service_assignments SET status='PENDING' WHERE case_id=? AND specialist_id=?").bind(id,who.id),env.DB.prepare('INSERT INTO scp_marketplace_events(id,case_id,actor_id,kind,note,created_at) VALUES (?,?,?,?,?,?)').bind(crypto.randomUUID(),id,who.id,'accepted','El especialista ha aceptado. El servicio espera el pago protegido.',now)]);return marketJSON({status:'PAGO_PENDIENTE',paymentStatus:record.payment_status,message:'Conexión aceptada. El servicio no comenzará hasta que el pago real quede protegido por el proveedor.'});
   }
   if(actorRole==='collaborator'&&action==='reject'&&record.status==='connection_pending'){
    await env.DB.batch([env.DB.prepare("UPDATE scp_marketplace_cases SET status='rejected',updated_at=? WHERE id=?").bind(now,id),env.DB.prepare("UPDATE scp_service_workflows SET state='CANCELADO',updated_at=? WHERE case_id=?").bind(now,id),env.DB.prepare("UPDATE scp_service_assignments SET status='REJECTED',ended_at=? WHERE case_id=? AND specialist_id=?").bind(now,id,who.id),env.DB.prepare("UPDATE scp_service_matches SET status='declined' WHERE demand_id=? AND offer_id=?").bind(record.demand_id,record.offer_id),env.DB.prepare("UPDATE scp_marketplace_interests SET status='withdrawn' WHERE demand_id=? AND offer_id=?").bind(record.demand_id,record.offer_id),env.DB.prepare("UPDATE scp_marketplace_listings SET status='published',updated_at=? WHERE id=? AND kind='demand'").bind(now,record.demand_id),env.DB.prepare('INSERT INTO scp_marketplace_events(id,case_id,actor_id,kind,note,created_at) VALUES (?,?,?,?,?,?)').bind(crypto.randomUUID(),id,who.id,'rejected','El especialista ha declinado la conexión.',now)]);return marketJSON({status:'CANCELADO',message:'Conexión declinada. No se ha cobrado ni retenido ningún importe. La demanda vuelve a estar disponible.'});
   }
   if(actorRole==='collaborator'&&action==='start'&&record.status==='funds_protected'&&record.payment_status==='held'){
    await env.DB.batch([env.DB.prepare("UPDATE scp_marketplace_cases SET status='in_progress',updated_at=? WHERE id=?").bind(now,id),env.DB.prepare("UPDATE scp_service_workflows SET state='EN_CURSO',updated_at=? WHERE case_id=?").bind(now,id),env.DB.prepare("UPDATE scp_service_assignments SET status='ACTIVE' WHERE case_id=? AND specialist_id=?").bind(id,who.id),env.DB.prepare('INSERT INTO scp_marketplace_events(id,case_id,actor_id,kind,note,created_at) VALUES (?,?,?,?,?,?)').bind(crypto.randomUUID(),id,who.id,'started',note,now)]);return marketJSON({status:'EN_CURSO',paymentStatus:'held',message:'Servicio iniciado con fondos protegidos por el proveedor.'});
   }
   if(actorRole==='collaborator'&&action==='finish'&&record.status==='in_progress'&&record.payment_status==='held'){
    await env.DB.batch([env.DB.prepare("UPDATE scp_marketplace_cases SET status='holder_validation',updated_at=? WHERE id=?").bind(now,id),env.DB.prepare("UPDATE scp_service_workflows SET state='VALIDACION_TITULAR',updated_at=? WHERE case_id=?").bind(now,id),env.DB.prepare("UPDATE scp_service_assignments SET status='COMPLETED',ended_at=? WHERE case_id=? AND specialist_id=? AND status='ACTIVE'").bind(now,id,who.id),env.DB.prepare('INSERT INTO scp_marketplace_events(id,case_id,actor_id,kind,note,created_at) VALUES (?,?,?,?,?,?)').bind(crypto.randomUUID(),id,who.id,'delivered',note,now)]);return marketJSON({status:'VALIDACION_TITULAR',paymentStatus:'held',message:'Servicio entregado. Espera la validación del Usuario Titular.'});
   }
   if(actorRole==='client'&&action==='confirm'&&record.status==='holder_validation'&&record.payment_status==='held')return marketJSON({error:'La conformidad está registrada como paso pendiente, pero la liberación requiere que SCP complete la integración de pagos y liquidación. No se ha liberado dinero.'},503);
   if(actorRole==='client'&&action==='incident'&&!['closed','rejected'].includes(record.status)){
    if(!note)return marketJSON({error:'Describe brevemente la incidencia, sin incluir datos personales sensibles.'},400);
    const active=await env.DB.prepare("SELECT id FROM scp_service_incidents WHERE case_id=? AND status IN ('OPEN','UNDER_REVIEW','REASSIGNMENT_PENDING','REFUND_PENDING') LIMIT 1").bind(id).first();if(active)return marketJSON({error:'Ya hay una incidencia abierta en este expediente.'},409);
    const incidentId=crypto.randomUUID();await env.DB.batch([env.DB.prepare("INSERT INTO scp_service_incidents(id,case_id,reported_by,reason,status,created_at) VALUES (?,?,?,?,'OPEN',?)").bind(incidentId,id,who.id,note,now),env.DB.prepare("UPDATE scp_marketplace_cases SET status='incident',updated_at=? WHERE id=?").bind(now,id),env.DB.prepare("UPDATE scp_service_workflows SET state='INCIDENCIA_REPORTADA',updated_at=? WHERE case_id=?").bind(now,id),env.DB.prepare('INSERT INTO scp_marketplace_events(id,case_id,actor_id,kind,note,created_at) VALUES (?,?,?,?,?,?)').bind(crypto.randomUUID(),id,who.id,'incident','Incidencia remitida a revisión privada de SCP.',now)]);return marketJSON({status:'INCIDENCIA_REPORTADA',incidentId,paymentStatus:record.payment_status,message:'Incidencia enviada de forma privada a SCP. No se ha ordenado ningún reembolso ni movimiento de fondos.'},201);
   }
   return marketJSON({error:record.payment_status!=='held'&&['start','finish','confirm'].includes(action)?'No se puede avanzar: no consta un pago real retenido por el proveedor.':'Este paso no está disponible en el estado actual.'},409);
  }
  if(path==='review'&&method==='POST'){
   const input=await marketBody(req),caseId=input.caseId,rating=Number(input.rating),note=clean(input.note,1200);
   const record=await env.DB.prepare("SELECT * FROM scp_marketplace_cases WHERE id=? AND titular_id=? AND status IN ('holder_validation','closed')").bind(caseId||'',who.id).first();if(!record||profile.role!=='client')return marketJSON({error:'La valoración privada se habilita cuando el servicio está entregado y pendiente de validación o cerrado.'},403);
   if(!Number.isInteger(rating)||rating<1||rating>5)return marketJSON({error:'Elige una valoración entre 1 y 5.'},400);
   const existing=await env.DB.prepare('SELECT id FROM scp_private_reviews WHERE case_id=? AND titular_id=?').bind(caseId,who.id).first();if(existing)return marketJSON({error:'Ya has enviado la valoración privada de este servicio.'},409);
   const id=crypto.randomUUID(),now=new Date().toISOString();await env.DB.prepare('INSERT INTO scp_private_reviews(id,case_id,titular_id,specialist_id,rating,note,created_at) VALUES (?,?,?,?,?,?,?)').bind(id,record.id,record.titular_id,record.specialist_id,rating,note,now).run();return marketJSON({id,message:'Valoración privada enviada al especialista y a SCP. No se publica en abierto.'},201);
  }
  if(path==='payment-status'&&method==='GET')return marketJSON({enabled:false,provider:'not_configured',message:'No hay una pasarela de pago/custodia conectada. Esta plataforma no cobrará ni retendrá fondos hasta que se configure y verifique el proveedor.'});
  return marketJSON({error:'Ruta no disponible.'},404);
 }catch(error){if(error?.message==='body')return marketJSON({error:'Solicitud demasiado grande.'},413);if(error instanceof SyntaxError)return marketJSON({error:'Formato JSON no válido.'},400);return marketJSON({error:'No se pudo guardar el cambio. Vuelve a intentarlo.'},500)}
}

export {marketApi};
