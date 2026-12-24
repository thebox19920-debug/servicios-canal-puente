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
       (o.titular_id = (select auth.uid()) or o.specialist_id = (select auth.uid())))))`,
  // Tramo fuente única + espacio + caducidad 2026-12-24.
  `alter type public.scp_order_status add value if not exists 'CANCELADO'`,
  `alter table public.service_requests add column if not exists published_at timestamptz`,
  `alter table public.service_requests add column if not exists expires_at timestamptz`,
  `alter table public.service_requests add column if not exists expired_at timestamptz`,
  `alter table public.specialist_offers add column if not exists published_at timestamptz`,
  `alter table public.specialist_offers add column if not exists expires_at timestamptz`,
  `alter table public.specialist_offers add column if not exists expired_at timestamptz`,
  `alter table public.service_orders add column if not exists payment_due_at timestamptz`,
  `alter table public.service_orders add column if not exists cancelled_at timestamptz`,
  `alter table public.service_orders add column if not exists test_paid_at timestamptz`,
  `alter table public.service_orders add column if not exists test_payment_reference text not null default ''`,
  `update public.service_requests set published_at=coalesce(published_at,updated_at,created_at), expires_at=coalesce(expires_at,now()+interval '24 hours') where status='PUBLISHED'`,
  `update public.specialist_offers set published_at=coalesce(published_at,updated_at,created_at), expires_at=coalesce(expires_at,now()+interval '24 hours') where status='PUBLISHED'`,
  `update public.service_orders set payment_due_at=coalesce(payment_due_at,created_at+interval '24 hours') where financial_status='UNPAID' and status<>'CANCELADO'`,
  `alter table public.service_orders drop constraint if exists service_orders_request_id_key`,
  `create unique index if not exists service_orders_one_live_request_idx on public.service_orders(request_id) where status<>'CANCELADO'`,
  `create table if not exists public.order_messages (
     id uuid primary key default gen_random_uuid(),
     order_id uuid not null references public.service_orders(id) on delete cascade,
     author_id uuid not null references public.profiles(id) on delete restrict,
     author_role public.scp_user_role not null,
     body text not null check (char_length(trim(body)) between 1 and 2000),
     is_test boolean not null default false,
     created_at timestamptz not null default now())`,
  `create table if not exists public.order_appointments (
     id uuid primary key default gen_random_uuid(),
     order_id uuid not null references public.service_orders(id) on delete cascade,
     created_by uuid not null references public.profiles(id) on delete restrict,
     title text not null check (char_length(trim(title)) between 1 and 160),
     starts_at timestamptz not null,
     place text not null default '',
     is_test boolean not null default false,
     created_at timestamptz not null default now())`,
  `create table if not exists public.order_documents (
     id uuid primary key default gen_random_uuid(),
     order_id uuid not null references public.service_orders(id) on delete cascade,
     uploaded_by uuid not null references public.profiles(id) on delete restrict,
     title text not null check (char_length(trim(title)) between 1 and 160),
     note text not null default '',
     is_test boolean not null default false,
     created_at timestamptz not null default now())`,
  `create table if not exists public.admin_decisions (
     id uuid primary key default gen_random_uuid(),
     profile_id uuid not null references public.profiles(id) on delete cascade,
     actor_id uuid references public.profiles(id) on delete set null,
     from_status public.scp_profile_status,
     to_status public.scp_profile_status not null,
     reason text not null default '',
     created_at timestamptz not null default now())`,
  `create index if not exists order_messages_order_idx on public.order_messages(order_id,created_at)`,
  `create index if not exists order_appointments_order_idx on public.order_appointments(order_id,starts_at)`,
  `create index if not exists order_documents_order_idx on public.order_documents(order_id,created_at)`,
  `alter table public.order_messages enable row level security`,
  `alter table public.order_appointments enable row level security`,
  `alter table public.order_documents enable row level security`,
  `alter table public.admin_decisions enable row level security`,
  `revoke all on public.order_messages,public.order_appointments,public.order_documents,public.admin_decisions from anon,authenticated`,
  `grant select,insert on public.order_messages,public.order_appointments,public.order_documents to authenticated`,
  `drop policy if exists order_messages_participants_paid on public.order_messages`,
  `create policy order_messages_participants_paid on public.order_messages for select to authenticated
     using ((select public.is_scp_admin()) or exists (select 1 from public.service_orders o where o.id=order_id
       and (o.titular_id=(select auth.uid()) or o.specialist_id=(select auth.uid()))
       and o.status<>'CANCELADO' and (o.financial_status in ('HELD_IN_ESCROW','RELEASED') or o.test_paid_at is not null)))`,
  `drop policy if exists order_messages_insert_paid on public.order_messages`,
  `create policy order_messages_insert_paid on public.order_messages for insert to authenticated
     with check (author_id=(select auth.uid()) and exists (select 1 from public.service_orders o where o.id=order_id
       and (o.titular_id=(select auth.uid()) or o.specialist_id=(select auth.uid()))
       and o.status<>'CANCELADO' and (o.financial_status in ('HELD_IN_ESCROW','RELEASED') or o.test_paid_at is not null)))`,
  `drop policy if exists order_appointments_participants_paid on public.order_appointments`,
  `create policy order_appointments_participants_paid on public.order_appointments for select to authenticated
     using ((select public.is_scp_admin()) or exists (select 1 from public.service_orders o where o.id=order_id
       and (o.titular_id=(select auth.uid()) or o.specialist_id=(select auth.uid()))
       and o.status<>'CANCELADO' and (o.financial_status in ('HELD_IN_ESCROW','RELEASED') or o.test_paid_at is not null)))`,
  `drop policy if exists order_appointments_insert_paid on public.order_appointments`,
  `create policy order_appointments_insert_paid on public.order_appointments for insert to authenticated
     with check (created_by=(select auth.uid()) and exists (select 1 from public.service_orders o where o.id=order_id
       and (o.titular_id=(select auth.uid()) or o.specialist_id=(select auth.uid()))
       and o.status<>'CANCELADO' and (o.financial_status in ('HELD_IN_ESCROW','RELEASED') or o.test_paid_at is not null)))`,
  `drop policy if exists order_documents_participants_paid on public.order_documents`,
  `create policy order_documents_participants_paid on public.order_documents for select to authenticated
     using ((select public.is_scp_admin()) or exists (select 1 from public.service_orders o where o.id=order_id
       and (o.titular_id=(select auth.uid()) or o.specialist_id=(select auth.uid()))
       and o.status<>'CANCELADO' and (o.financial_status in ('HELD_IN_ESCROW','RELEASED') or o.test_paid_at is not null)))`,
  `drop policy if exists order_documents_insert_paid on public.order_documents`,
  `create policy order_documents_insert_paid on public.order_documents for insert to authenticated
     with check (uploaded_by=(select auth.uid()) and exists (select 1 from public.service_orders o where o.id=order_id
       and (o.titular_id=(select auth.uid()) or o.specialist_id=(select auth.uid()))
       and o.status<>'CANCELADO' and (o.financial_status in ('HELD_IN_ESCROW','RELEASED') or o.test_paid_at is not null)))`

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
     if v_req.status <> 'PUBLISHED'::public.scp_listing_status or not v_req.share_with_verified or coalesce(v_req.expires_at,now()+interval '1 second') <= now() then raise exception 'La demanda no está publicada o ya caducó a las 24 horas.'; end if;
     if v_offer.status <> 'PUBLISHED'::public.scp_listing_status or coalesce(v_offer.expires_at,now()+interval '1 second') <= now() or not public.is_scp_active_user(v_offer.specialist_id, 'ESPECIALISTA'::public.scp_user_role) then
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
       status, financial_status, payment_due_at
     ) values (
       v_req.id, v_offer.id, v_req.titular_id, v_offer.specialist_id, v_offer.service_title,
       '', '', v_offer.fixed_fee_cents, 0, v_offer.fixed_fee_cents,
       'VISTO'::public.scp_order_status, 'UNPAID'::public.scp_financial_status, now()+interval '24 hours'
     ) returning * into v_order;
     -- Solicitar no consume el anuncio: solo el pago retenido lo cierra.
     insert into public.service_order_events (order_id, actor_id, event_type, to_status, note)
       values (v_order.id, (select auth.uid()), 'STATUS_CHANGED', 'VISTO'::public.scp_order_status,
               'Match solicitado. Pago pendiente; identidad protegida y espacio compartido cerrado.');
     return v_order.id;
   exception when unique_violation then
     raise exception 'Esta demanda ya tiene una solicitud viva. Cancélala o espera a que caduque sin pagar.';
   end;
   $$`,
  `revoke all on function public.create_service_order(uuid, uuid) from public, anon`,
  `grant execute on function public.create_service_order(uuid, uuid) to authenticated, service_role`
  ,
  `create or replace function public.set_cp_listing_expiry()
   returns trigger language plpgsql set search_path = '' as $$
   begin
     if new.status='PUBLISHED'::public.scp_listing_status and (tg_op='INSERT' or old.status is distinct from new.status) then
       new.published_at := now(); new.expires_at := now()+interval '24 hours'; new.expired_at := null;
     end if;
     return new;
   end; $$`,
  `drop trigger if exists service_requests_cp_expiry on public.service_requests`,
  `create trigger service_requests_cp_expiry before insert or update of status on public.service_requests for each row execute function public.set_cp_listing_expiry()`,
  `drop trigger if exists specialist_offers_cp_expiry on public.specialist_offers`,
  `create trigger specialist_offers_cp_expiry before insert or update of status on public.specialist_offers for each row execute function public.set_cp_listing_expiry()`,
  `create or replace function public.expire_cp_listings_and_unpaid_orders()
   returns integer language plpgsql security definer set search_path = '' as $$
   declare v_count integer := 0; v_n integer;
   begin
     update public.service_requests set status='PAUSED',expired_at=now() where status='PUBLISHED' and expires_at<=now();
     get diagnostics v_n=row_count; v_count:=v_count+v_n;
     update public.specialist_offers set status='PAUSED',expired_at=now() where status='PUBLISHED' and expires_at<=now();
     get diagnostics v_n=row_count; v_count:=v_count+v_n;
     with expired as (
       update public.service_orders set status='CANCELADO',cancelled_at=now()
       where financial_status='UNPAID' and test_paid_at is null and status<>'CANCELADO' and payment_due_at<=now()
       returning id)
     insert into public.service_order_events(order_id,event_type,from_status,to_status,note)
       select id,'STATUS_CHANGED','VISTO','CANCELADO','Solicitud caducada sin pagar. El anuncio queda libre.' from expired;
     get diagnostics v_n=row_count; v_count:=v_count+v_n;
     return v_count;
   end; $$`,
  `revoke all on function public.expire_cp_listings_and_unpaid_orders() from public,anon`,
  `grant execute on function public.expire_cp_listings_and_unpaid_orders() to authenticated,service_role`,
  `create or replace function public.cancel_unpaid_order(p_order_id uuid,p_note text default '')
   returns public.service_orders language plpgsql security definer set search_path = '' as $$
   declare v_order public.service_orders;
   begin
     select * into v_order from public.service_orders where id=p_order_id for update;
     if not found then raise exception 'No se encuentra el expediente.'; end if;
     if (select auth.uid()) not in (v_order.titular_id,v_order.specialist_id) and not public.is_scp_admin() then raise exception 'No tienes acceso a este expediente.'; end if;
     if v_order.financial_status<>'UNPAID' or v_order.status='CANCELADO' then raise exception 'Solo se puede cancelar una solicitud sin pagar.'; end if;
     update public.service_orders set status='CANCELADO',cancelled_at=now() where id=p_order_id returning * into v_order;
     insert into public.service_order_events(order_id,actor_id,event_type,from_status,to_status,note)
       values(p_order_id,(select auth.uid()),'STATUS_CHANGED','VISTO','CANCELADO',left(coalesce(nullif(trim(p_note),''),'Solicitud cancelada sin pagar. El anuncio queda libre.'),2000));
     return v_order;
   end; $$`,
  `revoke all on function public.cancel_unpaid_order(uuid,text) from public,anon`,
  `grant execute on function public.cancel_unpaid_order(uuid,text) to authenticated,service_role`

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
  // Caducidad real al leer: anuncios 24 h y solicitudes sin pagar.
  await db.prepare(`UPDATE service_requests SET status='PAUSED',expired_at=now() WHERE status='PUBLISHED' AND expires_at<=now()`).run();
  await db.prepare(`UPDATE specialist_offers SET status='PAUSED',expired_at=now() WHERE status='PUBLISHED' AND expires_at<=now()`).run();
  await db.prepare(`WITH expired AS (UPDATE service_orders SET status='CANCELADO',cancelled_at=now()
    WHERE financial_status='UNPAID' AND test_paid_at IS NULL AND status<>'CANCELADO' AND payment_due_at<=now() RETURNING id)
    INSERT INTO service_order_events(order_id,event_type,from_status,to_status,note)
    SELECT id,'STATUS_CHANGED','VISTO','CANCELADO','Solicitud caducada sin pagar. El anuncio queda libre.' FROM expired`).run();
  const input = context.request.method === 'POST' ? await context.request.clone().json().catch(() => ({})) : {};
  const orderForMe = async orderId => {
    if (!/^[0-9a-f-]{36}$/i.test(String(orderId || ''))) return null;
    return db.prepare('SELECT * FROM service_orders WHERE id=? AND (titular_id=? OR specialist_id=?)')
      .bind(orderId, context.user.id, context.user.id).first();
  };
  const spaceOpen = o => o && o.status !== 'CANCELADO' &&
    (['HELD_IN_ESCROW','RELEASED'].includes(o.financial_status) || !!o.test_paid_at);
  const contactLeak = text => /(\+?\d[\d\s.-]{7,}\d|[^\s@]+@[^\s@]+\.[^\s@]+|whatsapp|wa\.me|t\.me\/|instagram\.com|facebook\.com)/i.test(String(text || ''));

  if (marketPath === 'safe-offers') {
    if (!approved || me.role !== 'TITULAR') return json(403, { error: 'Solo un Titular aceptado por Administración puede ver perfiles sugeridos.' });
    const rows = (await db.prepare(
      `SELECT o.id,o.sector,o.service_title,o.city,o.fixed_fee_cents,o.availability_slots,o.status,o.created_at
         FROM specialist_offers o JOIN profiles p ON p.id=o.specialist_id
        WHERE o.status='PUBLISHED' AND o.expires_at>now() AND p.role='ESPECIALISTA' AND p.approval_status='APPROVED' AND p.is_verified
        ORDER BY o.created_at DESC LIMIT 200`).all()).results;
    return json(200, { items: rows });
  }
  if (marketPath === 'safe-requests') {
    if (!approved || me.role !== 'ESPECIALISTA' || !me.is_verified) return json(403, { error: 'Solo un Especialista aceptado por Administración puede ver demandas compartidas.' });
    const rows = (await db.prepare(
      `SELECT r.id,r.sector,r.service_title,r.city,r.urgency,r.time_window,r.description,r.budget_cents,r.status,r.created_at,r.expires_at
         FROM service_requests r JOIN profiles p ON p.id=r.titular_id
        WHERE r.status='PUBLISHED' AND r.expires_at>now() AND r.share_with_verified AND p.role='TITULAR' AND p.approval_status='APPROVED'
        ORDER BY created_at DESC LIMIT 200`).all()).results;
    return json(200, { items: rows });
  }
  if (marketPath === 'my-orders') {
    const rows = (await db.prepare(
      `SELECT o.id,o.request_id,o.offer_id,o.titular_id,o.specialist_id,o.service_title,o.total_cents,
              o.status,o.financial_status,o.created_at,o.payment_due_at,o.cancelled_at,o.test_paid_at,
              (o.status<>'CANCELADO' AND (o.financial_status IN ('HELD_IN_ESCROW','RELEASED') OR o.test_paid_at IS NOT NULL)) AS space_open,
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

  if (marketPath === 'order-cancel') {
    const order = await orderForMe(input.orderId);
    if (!order) return json(404, { error: 'No se encuentra ese expediente.' });
    if (order.financial_status !== 'UNPAID' || order.status === 'CANCELADO')
      return json(409, { error: 'Solo se puede cancelar una solicitud sin pagar.' });
    await db.prepare(`UPDATE service_orders SET status='CANCELADO',cancelled_at=now() WHERE id=?`).bind(order.id).run();
    await db.prepare(`INSERT INTO service_order_events(order_id,actor_id,event_type,from_status,to_status,note)
      VALUES(?,?,'STATUS_CHANGED','VISTO','CANCELADO','Solicitud cancelada sin pagar. El anuncio queda libre.')`)
      .bind(order.id, context.user.id).run();
    return json(200, { ok: true, message: 'Solicitud cancelada sin pagar. El anuncio queda libre.' });
  }
  if (marketPath === 'order-test-pay') {
    const order = await orderForMe(input.orderId);
    if (!order || order.titular_id !== context.user.id) return json(404, { error: 'No se encuentra ese expediente.' });
    if (order.financial_status !== 'UNPAID' || order.status === 'CANCELADO')
      return json(409, { error: 'Esta solicitud ya no admite pago de prueba.' });
    if (order.payment_due_at && new Date(order.payment_due_at) <= new Date())
      return json(409, { error: 'La solicitud caducó sin pagar. El anuncio quedó libre.' });
    await db.prepare(`UPDATE service_orders SET test_paid_at=coalesce(test_paid_at,now()),
      test_payment_reference='PRUEBA-SIN-DINERO-REAL' WHERE id=?`).bind(order.id).run();
    await db.prepare(`INSERT INTO service_order_events(order_id,actor_id,event_type,from_status,to_status,note)
      VALUES(?,?,'ADMIN_NOTE',NULL,NULL,'Pago en custodia de PRUEBA registrado en servidor. Sin dinero real; identidad protegida; espacio de prueba abierto solo en este expediente.')`)
      .bind(order.id, context.user.id).run();
    return json(200, { ok: true, message: 'Pago de prueba registrado. Sin dinero real; identidad protegida; espacio de prueba abierto en este expediente.' });
  }
  if (marketPath === 'order-space') {
    const order = await orderForMe(input.orderId);
    if (!order) return json(404, { error: 'No se encuentra ese expediente.' });
    if (!spaceOpen(order)) return json(403, { error: 'Espacio compartido cerrado: sin pago retenido o de prueba no hay chat, citas ni documentos.' });
    const [messages, appointments, documents] = await Promise.all([
      db.prepare('SELECT id,author_role,body,is_test,created_at FROM order_messages WHERE order_id=? ORDER BY created_at').bind(order.id).all(),
      db.prepare('SELECT id,title,starts_at,place,is_test,created_at FROM order_appointments WHERE order_id=? ORDER BY starts_at').bind(order.id).all(),
      db.prepare('SELECT id,title,note,is_test,created_at FROM order_documents WHERE order_id=? ORDER BY created_at').bind(order.id).all()
    ]);
    return json(200, { ok: true, isTest: !['HELD_IN_ESCROW','RELEASED'].includes(order.financial_status),
      messages: messages.results, appointments: appointments.results, documents: documents.results });
  }
  if (['order-message','order-appointment','order-document'].includes(marketPath)) {
    const order = await orderForMe(input.orderId);
    if (!order) return json(404, { error: 'No se encuentra ese expediente.' });
    if (!spaceOpen(order)) return json(403, { error: 'Espacio compartido cerrado: sin pago retenido o de prueba no se puede escribir.' });
    const isTest = !['HELD_IN_ESCROW','RELEASED'].includes(order.financial_status);
    if (marketPath === 'order-message') {
      const body = String(input.body || '').trim().slice(0, 2000);
      if (!body) return json(400, { error: 'Escribe un mensaje.' });
      if (contactLeak(body)) return json(400, { error: 'Chat vigilado: no compartas teléfono, correo, WhatsApp ni redes. Todo queda dentro de Canal Puente.' });
      await db.prepare('INSERT INTO order_messages(order_id,author_id,author_role,body,is_test) VALUES(?,?,?,?,?)')
        .bind(order.id, context.user.id, me.role, body, isTest).run();
      return json(201, { ok: true, message: 'Mensaje guardado en este expediente.' });
    }
    if (marketPath === 'order-appointment') {
      const title = String(input.title || '').trim().slice(0, 160);
      const startsAt = new Date(input.startsAt || '');
      const place = String(input.place || '').trim().slice(0, 200);
      if (!title || Number.isNaN(startsAt.getTime())) return json(400, { error: 'Escribe título y fecha de la cita.' });
      if (contactLeak(title + ' ' + place)) return json(400, { error: 'No pongas teléfono, correo ni redes en la cita.' });
      await db.prepare('INSERT INTO order_appointments(order_id,created_by,title,starts_at,place,is_test) VALUES(?,?,?,?,?,?)')
        .bind(order.id, context.user.id, title, startsAt.toISOString(), place, isTest).run();
      return json(201, { ok: true, message: 'Cita guardada en este expediente. Avisos al móvil todavía no están conectados.' });
    }
    const title = String(input.title || '').trim().slice(0, 160);
    const note = String(input.note || '').trim().slice(0, 1000);
    if (!title) return json(400, { error: 'Escribe el nombre del documento.' });
    if (contactLeak(title + ' ' + note)) return json(400, { error: 'No pongas teléfono, correo ni redes en el documento.' });
    await db.prepare('INSERT INTO order_documents(order_id,uploaded_by,title,note,is_test) VALUES(?,?,?,?,?)')
      .bind(order.id, context.user.id, title, note, isTest).run();
    return json(201, { ok: true, message: 'Documento registrado en este expediente. La subida de archivos a la nube todavía no está conectada.' });
  }
  if (marketPath === 'listing-action') {
    const kind = input.kind === 'offer' ? 'offer' : 'request';
    const table = kind === 'offer' ? 'specialist_offers' : 'service_requests';
    const ownerCol = kind === 'offer' ? 'specialist_id' : 'titular_id';
    const priceCol = kind === 'offer' ? 'fixed_fee_cents' : 'budget_cents';
    const id = String(input.id || '');
    if (!/^[0-9a-f-]{36}$/i.test(id)) return json(400, { error: 'Anuncio no válido.' });
    const item = await db.prepare(`SELECT * FROM ${table} WHERE id=? AND ${ownerCol}=?`).bind(id, context.user.id).first();
    if (!item) return json(404, { error: 'No se encuentra tu anuncio.' });
    if (input.action === 'pause') {
      if (item.status !== 'PUBLISHED') return json(409, { error: 'Solo se puede pausar un anuncio publicado.' });
      await db.prepare(`UPDATE ${table} SET status='PAUSED' WHERE id=?`).bind(id).run();
      return json(200, { ok: true, message: 'Anuncio pausado. Ya no sale ni recibe match.' });
    }
    if (input.action === 'reactivate') {
      if (item.status !== 'PAUSED') return json(409, { error: 'Solo se puede reactivar un anuncio pausado o caducado.' });
      await db.prepare(`UPDATE ${table} SET status='PUBLISHED',published_at=now(),expires_at=now()+interval '24 hours',expired_at=NULL WHERE id=?`).bind(id).run();
      return json(200, { ok: true, message: 'Anuncio reactivado sin reescribirlo. Caduca en 24 horas.' });
    }
    if (input.action === 'edit') {
      if (['MATCHED','CANCELLED'].includes(item.status)) return json(409, { error: 'Un anuncio con match no se edita desde aquí.' });
      const title = String(input.title || '').trim().slice(0, 120);
      const description = String(input.description || '').trim().slice(0, 1600);
      const city = String(input.city || '').trim().slice(0, 120);
      const price = Math.round(Number(input.price) * 100);
      if (title.length < 8 || !description || !city || !(price > 0)) return json(400, { error: 'Completa título, descripción, ciudad y precio cerrado.' });
      if (contactLeak(title + ' ' + description)) return json(400, { error: 'No pongas teléfono, correo, WhatsApp ni redes en el anuncio.' });
      await db.prepare(`UPDATE ${table} SET service_title=?,description=?,city=?,${priceCol}=?,
        status='PENDING_REVIEW',expires_at=NULL,expired_at=NULL WHERE id=?`)
        .bind(title, description, city, price, id).run();
      return json(200, { ok: true, message: 'Anuncio editado y enviado otra vez a revisión de Administración.' });
    }
    return json(400, { error: 'Acción no válida.' });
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
