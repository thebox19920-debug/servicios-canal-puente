// Canal Puente · cierres de seguridad de la auditoría 2026-12-24.
// Se aplica en vivo, de forma idempotente, la primera vez que una ruta segura
// lo pide. La misma migración queda guardada en supabase/migrations/.
const DDL = [
  `alter table public.service_requests add column if not exists admin_review_note text not null default ''`,
  `create table if not exists public.identity_documents (
     id uuid primary key default gen_random_uuid(),
     profile_id uuid not null references public.profiles(id) on delete cascade,
     document_kind text not null check (document_kind in ('identity_front','identity_back','selfie')),
     object_path text not null unique,
     file_name text not null default '',
     mime_type text not null default '',
     size_bytes bigint not null check (size_bytes between 1 and 8388608),
     created_at timestamptz not null default now()
   )`,
  `create index if not exists identity_documents_profile_idx on public.identity_documents(profile_id, created_at desc)`,
  `alter table public.identity_documents enable row level security`,
  `drop policy if exists identity_documents_insert_own on public.identity_documents`,
  `create policy identity_documents_insert_own on public.identity_documents for insert to authenticated
     with check (profile_id = (select auth.uid()))`,
  `drop policy if exists identity_documents_read_own_or_admin on public.identity_documents`,
  `create policy identity_documents_read_own_or_admin on public.identity_documents for select to authenticated
     using (profile_id = (select auth.uid()) or (select public.is_scp_admin()))`,
  `revoke all on public.identity_documents from anon, authenticated`,
  `grant select, insert on public.identity_documents to authenticated`,
  `insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
     values ('cp-identity-documents','cp-identity-documents',false,8388608,
             array['image/jpeg','image/png','image/webp','application/pdf'])
     on conflict (id) do update set public=false, file_size_limit=8388608,
       allowed_mime_types=array['image/jpeg','image/png','image/webp','application/pdf']`,
  `drop policy if exists cp_identity_docs_insert_own on storage.objects`,
  `create policy cp_identity_docs_insert_own on storage.objects for insert to authenticated
     with check (bucket_id='cp-identity-documents' and (storage.foldername(name))[1]=(select auth.uid())::text)`,
  `drop policy if exists cp_identity_docs_read_own_or_admin on storage.objects`,
  `create policy cp_identity_docs_read_own_or_admin on storage.objects for select to authenticated
     using (bucket_id='cp-identity-documents' and ((storage.foldername(name))[1]=(select auth.uid())::text or (select public.is_scp_admin())))`,
  // Identidad protegida también por detrás: ofertas y demandas solo dueño/Administración.
  `drop policy if exists offers_read_public_verified_owner_or_admin on public.specialist_offers`,
  `drop policy if exists offers_read_owner_or_admin on public.specialist_offers`,
  `create policy offers_read_owner_or_admin on public.specialist_offers for select to authenticated
     using (specialist_id=(select auth.uid()) or (select public.is_scp_admin()))`,
  `drop policy if exists requests_read_own_shared_or_admin on public.service_requests`,
  `drop policy if exists requests_read_own_or_admin on public.service_requests`,
  `create policy requests_read_own_or_admin on public.service_requests for select to authenticated
     using (titular_id=(select auth.uid()) or (select public.is_scp_admin()))`,
  // Expedientes: participantes usan la ruta segura; nombres solo tras pago retenido.
  `drop policy if exists orders_read_participants_or_admin on public.service_orders`,
  `drop policy if exists orders_read_admin on public.service_orders`,
  `create policy orders_read_admin on public.service_orders for select to authenticated
     using ((select public.is_scp_admin()))`,
  // Nadie publica saltándose Administración.
  `drop policy if exists requests_insert_titular on public.service_requests`,
  `create policy requests_insert_titular on public.service_requests for insert to authenticated
     with check (titular_id=(select auth.uid())
       and exists (select 1 from public.profiles p where p.id=(select auth.uid()) and p.role='TITULAR'::public.scp_user_role)
       and status in ('DRAFT'::public.scp_listing_status,'PENDING_REVIEW'::public.scp_listing_status))`,
  // DNI nunca en texto plano: fuera columna editable y limpieza de valores antiguos.
  `update public.profiles set identity_number='' where identity_number<>'' and identity_number not like 'sha256:%'`,
  `update public.profiles set profile_data = profile_data - 'identityNumber' - 'cpDocumentoId' - 'documentoId'
     where profile_data ?| array['identityNumber','cpDocumentoId','documentoId']`,
  `revoke update on public.profiles from authenticated`,
  `grant update (display_name, first_name, last_name, phone, contact_preference, identity_type,
     address, profession, college, college_number, registration_required,
     business_name, legal_name, tax_id, business_address, business_activity, sector,
     license_number, requires_license, profile_data) on public.profiles to authenticated`,
  // Nombres fuera del expediente hasta pago retenido.
  `update public.service_orders set titular_display_name='', specialist_display_name=''
     where financial_status='UNPAID'::public.scp_financial_status
       and (titular_display_name<>'' or specialist_display_name<>'')`,
  // Cero comisiones también en el esquema viejo.
  `update public.scp_publication_fee_rules set amount_cents=0, active=0 where amount_cents<>0 or active<>0`,
  `do $$ declare c record; begin
     for c in select conname from pg_constraint
       where conrelid='public.scp_marketplace_cases'::regclass and contype='c'
         and pg_get_constraintdef(oid) ilike '%scp_fee_cents > 0%'
     loop execute 'alter table public.scp_marketplace_cases drop constraint ' || quote_ident(c.conname); end loop;
     if not exists (select 1 from pg_constraint where conrelid='public.scp_marketplace_cases'::regclass
       and conname='scp_marketplace_cases_fee_zero_check') then
       alter table public.scp_marketplace_cases
         add constraint scp_marketplace_cases_fee_zero_check check (scp_fee_cents = 0);
     end if;
   end $$`,
  `update public.scp_marketplace_cases set scp_fee_cents=0, specialist_price_cents=total_price_cents where scp_fee_cents<>0`,
  `alter table public.service_requests alter column share_with_verified set default false`,
  `drop policy if exists events_read_participants_or_admin on public.service_order_events`,
  `create policy events_read_participants_or_admin on public.service_order_events for select to authenticated
     using ((select public.is_scp_admin()) or (event_type <> 'ADMIN_NOTE' and exists (
       select 1 from public.service_orders o where o.id = order_id and
       (o.titular_id = (select auth.uid()) or o.specialist_id = (select auth.uid())))))`
];

const FUNCTIONS = [
  `create or replace function public.create_service_order(p_request_id uuid, p_offer_id uuid)
   returns uuid language plpgsql security definer set search_path = '' as $$
   declare v_req public.service_requests; v_offer public.specialist_offers; v_order public.service_orders;
   begin
     if (select auth.uid()) is null then raise exception 'Inicia sesión para conectar el servicio.'; end if;
     select * into v_req from public.service_requests where id = p_request_id for update;
     select * into v_offer from public.specialist_offers where id = p_offer_id;
     if not found or v_req.id is null then raise exception 'No se encuentra la demanda o la oferta.'; end if;
     if v_req.titular_id <> (select auth.uid()) then raise exception 'Solo el Usuario Titular propietario de la demanda puede conectar una oferta.'; end if;
     if not public.is_scp_active_user(v_req.titular_id, 'TITULAR'::public.scp_user_role) then raise exception 'El perfil Titular debe estar aprobado.'; end if;
     if v_req.status <> 'PUBLISHED'::public.scp_listing_status or not v_req.share_with_verified then raise exception 'La demanda no está publicada para especialistas.'; end if;
     if v_offer.status <> 'PUBLISHED'::public.scp_listing_status or not public.is_scp_active_user(v_offer.specialist_id, 'ESPECIALISTA'::public.scp_user_role) then
       raise exception 'La oferta no está publicada por un especialista aceptado por Administración.';
     end if;
     if v_offer.sector <> v_req.sector or lower(trim(v_offer.city)) <> lower(trim(v_req.city)) then raise exception 'No coincide el sector y la ciudad.'; end if;
     if v_req.budget_cents is null or v_offer.fixed_fee_cents > v_req.budget_cents then raise exception 'La tarifa supera el presupuesto cerrado.'; end if;
     if not ('flexible' = any(v_offer.availability_slots) or v_req.time_window = any(v_offer.availability_slots)) then raise exception 'No coincide la disponibilidad horaria.'; end if;
     if v_req.urgency = 'SCHEDULED'::public.scp_request_urgency and v_offer.available_from is not null and v_req.scheduled_for < v_offer.available_from then
       raise exception 'La fecha solicitada es anterior a la disponibilidad de la oferta.';
     end if;
     if v_req.urgency = 'SCHEDULED'::public.scp_request_urgency and v_offer.available_until is not null and v_req.scheduled_for > v_offer.available_until then
       raise exception 'La fecha solicitada queda fuera de la disponibilidad de la oferta.';
     end if;
     insert into public.service_orders (
       request_id, offer_id, titular_id, specialist_id, service_title,
       titular_display_name, specialist_display_name, total_cents, scp_fee_cents, specialist_net_cents,
       status, financial_status
     ) values (
       v_req.id, v_offer.id, v_req.titular_id, v_offer.specialist_id, v_offer.service_title,
       '', '', v_offer.fixed_fee_cents, 0, v_offer.fixed_fee_cents,
       'VISTO'::public.scp_order_status, 'UNPAID'::public.scp_financial_status
     ) returning * into v_order;
     update public.service_requests set status = 'MATCHED'::public.scp_listing_status where id = v_req.id;
     insert into public.service_order_events (order_id, actor_id, event_type, to_status, note)
       values (v_order.id, (select auth.uid()), 'STATUS_CHANGED', 'VISTO'::public.scp_order_status,
               'Match solicitado. Pago pendiente; identidad protegida y espacio compartido cerrado.');
     return v_order.id;
   exception when unique_violation then
     raise exception 'Esta demanda ya tiene un expediente de conexión.';
   end;
   $$`,
  `revoke all on function public.create_service_order(uuid, uuid) from public, anon`,
  `grant execute on function public.create_service_order(uuid, uuid) to authenticated, service_role`
];

export async function applyCpSecurity(db) {
  if (!globalThis.__cpSecurityReady) {
    globalThis.__cpSecurityReady = (async () => {
      for (const sql of [...DDL, ...FUNCTIONS]) await db.prepare(sql).run();
    })().catch(error => { globalThis.__cpSecurityReady = null; throw error; });
  }
  return globalThis.__cpSecurityReady;
}

const json = (status, body) => new Response(JSON.stringify(body), {
  status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow' }
});

export async function cpSafeRoute(context, marketPath, adminUnlocked) {
  const db = context.env.DB;
  await applyCpSecurity(db);
  if (marketPath === 'security/apply') return json(200, { ok: true });
  const me = await db.prepare('SELECT id,role,approval_status,is_verified FROM profiles WHERE id=?')
    .bind(context.user.id).first();
  if (!me) return json(403, { error: 'No se encontró tu perfil Canal Puente.' });
  const approved = me.approval_status === 'APPROVED';

  if (marketPath === 'safe-offers') {
    if (!approved || me.role !== 'TITULAR') return json(403, { error: 'Solo un Titular aceptado por Administración puede ver perfiles sugeridos.' });
    const rows = (await db.prepare(
      `SELECT o.id,o.sector,o.service_title,o.city,o.fixed_fee_cents,o.availability_slots,o.status,o.created_at
         FROM specialist_offers o JOIN profiles p ON p.id=o.specialist_id
        WHERE o.status='PUBLISHED' AND p.role='ESPECIALISTA' AND p.approval_status='APPROVED' AND p.is_verified
        ORDER BY o.created_at DESC LIMIT 200`).all()).results;
    return json(200, { items: rows });
  }
  if (marketPath === 'safe-requests') {
    if (!approved || me.role !== 'ESPECIALISTA' || !me.is_verified) return json(403, { error: 'Solo un Especialista aceptado por Administración puede ver demandas compartidas.' });
    const rows = (await db.prepare(
      `SELECT id,sector,service_title,city,urgency,time_window,description,budget_cents,status,created_at
         FROM service_requests
        WHERE status='PUBLISHED' AND share_with_verified
        ORDER BY created_at DESC LIMIT 200`).all()).results;
    return json(200, { items: rows });
  }
  if (marketPath === 'my-orders') {
    const rows = (await db.prepare(
      `SELECT o.id,o.request_id,o.offer_id,o.titular_id,o.specialist_id,o.service_title,o.total_cents,
              o.status,o.financial_status,o.created_at,
              CASE WHEN o.financial_status IN ('HELD_IN_ESCROW','RELEASED')
                   THEN coalesce(nullif(t.display_name,''), trim(t.first_name || ' ' || t.last_name)) ELSE '' END AS titular_display_name,
              CASE WHEN o.financial_status IN ('HELD_IN_ESCROW','RELEASED')
                   THEN coalesce(nullif(s.business_name,''), nullif(s.display_name,''), trim(s.first_name || ' ' || s.last_name)) ELSE '' END AS specialist_display_name
         FROM service_orders o
         JOIN profiles t ON t.id=o.titular_id
         JOIN profiles s ON s.id=o.specialist_id
        WHERE o.titular_id=? OR o.specialist_id=?
        ORDER BY o.created_at DESC LIMIT 200`).bind(context.user.id, context.user.id).all()).results;
    return json(200, { items: rows });
  }
  if (marketPath === 'admin/data') {
    if (!context.admin) return json(403, { error: 'Solo la administradora puede ver estos datos.' });
    if (!await adminUnlocked(context.request, context.env)) return json(423, { error: 'Introduce tu código de fundadora en tu puerta de acceso.' });
    const all = async sql => (await db.prepare(sql).all()).results;
    const [profiles, offers, requests, orders, specialistDocs, identityDocs, reviews, events] = await Promise.all([
      all('SELECT * FROM profiles ORDER BY created_at DESC LIMIT 500'),
      all('SELECT * FROM specialist_offers ORDER BY created_at DESC LIMIT 500'),
      all('SELECT * FROM service_requests ORDER BY created_at DESC LIMIT 500'),
      all(`SELECT o.*,
             coalesce(nullif(t.display_name,''), trim(t.first_name || ' ' || t.last_name)) AS titular_display_name,
             coalesce(nullif(s.business_name,''), nullif(s.display_name,''), trim(s.first_name || ' ' || s.last_name)) AS specialist_display_name
           FROM service_orders o JOIN profiles t ON t.id=o.titular_id JOIN profiles s ON s.id=o.specialist_id
           ORDER BY o.created_at DESC LIMIT 500`),
      all('SELECT * FROM specialist_documents ORDER BY created_at DESC LIMIT 500'),
      all('SELECT * FROM identity_documents ORDER BY created_at DESC LIMIT 500'),
      all('SELECT * FROM specialist_reviews ORDER BY created_at DESC LIMIT 500'),
      all('SELECT * FROM service_order_events ORDER BY created_at DESC LIMIT 1000')
    ]);
    const docs = [
      ...specialistDocs.map(d => ({ ...d, bucket: 'scp-specialist-documents' })),
      ...identityDocs.map(d => ({ ...d, specialist_id: d.profile_id, bucket: 'cp-identity-documents' }))
    ];
    return json(200, { profiles, offers, requests, orders, docs, reviews, events });
  }
  return json(404, { error: 'Ruta no disponible.' });
}
