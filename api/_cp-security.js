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
  // Ofertas y expedientes: nadie inserta directo saltándose Administración ni
  // las rutas seguras. Oferta solo nace en DRAFT/PENDING_REVIEW y es del dueño;
  // expedientes solo nacen por create_service_order (service_role / función).
  `revoke insert on public.specialist_offers, public.service_orders from anon, authenticated`,
  `drop policy if exists offers_insert_own_pending on public.specialist_offers`,
  `create policy offers_insert_own_pending on public.specialist_offers for insert to authenticated
     with check (specialist_id=(select auth.uid())
       and exists (select 1 from public.profiles p where p.id=(select auth.uid()) and p.role='ESPECIALISTA'::public.scp_user_role)
       and status in ('DRAFT'::public.scp_listing_status,'PENDING_REVIEW'::public.scp_listing_status))`,
  `drop policy if exists orders_insert_none on public.service_orders`,
  // DNI nunca en texto plano: fuera columna editable y limpieza de valores antiguos.
  `update public.profiles set identity_number='' where identity_number<>'' and identity_number not like 'sha256:%'`,
  `update public.profiles set profile_data = profile_data - 'identityNumber' - 'cpDocumentoId' - 'documentoId'
     where profile_data ?| array['identityNumber','cpDocumentoId','documentoId']`,
  `create or replace function public.cp_strip_identity_profile_data() returns trigger language plpgsql as $$ begin
     new.profile_data := coalesce(new.profile_data,'{}'::jsonb) - 'identityNumber' - 'identity_number' - 'cpDocumentoId' - 'documentoId' - 'founderIdentity';
     if new.identity_number is not null and new.identity_number<>'' and new.identity_number not like 'sha256:%' then new.identity_number:=''; end if;
     return new; end $$`,
  `drop trigger if exists profiles_cp_strip_identity on public.profiles`,
  `create trigger profiles_cp_strip_identity before insert or update on public.profiles for each row execute function public.cp_strip_identity_profile_data()`,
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
  // Perfiles: solo propio o Administración (antes solo constaba en schema obsoleto).
  `alter table public.profiles enable row level security`,
  `drop policy if exists profiles_read_self_or_admin on public.profiles`,
  `create policy profiles_read_self_or_admin on public.profiles for select to authenticated
     using (id=(select auth.uid()) or (select public.is_scp_admin()))`,
  `drop policy if exists profiles_update_self on public.profiles`,
  `create policy profiles_update_self on public.profiles for update to authenticated
     using (id=(select auth.uid()) and role in ('TITULAR'::public.scp_user_role,'ESPECIALISTA'::public.scp_user_role))
     with check (id=(select auth.uid()) and role in ('TITULAR'::public.scp_user_role,'ESPECIALISTA'::public.scp_user_role))`,
  `revoke all on public.profiles from anon`,
  `revoke insert, update, delete on public.profiles from authenticated`,
  `grant select on public.profiles to authenticated`,
  `grant update (display_name,first_name,last_name,phone,contact_preference,identity_type,address,profession,college,college_number,registration_required,business_name,legal_name,tax_id,business_address,business_activity,sector,license_number,requires_license,profile_data) on public.profiles to authenticated`,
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
  `alter table public.service_requests add column if not exists paused_by text not null default ''`,
  `alter table public.specialist_offers add column if not exists paused_by text not null default ''`,
  `alter table public.specialist_offers add column if not exists admin_review_note text not null default ''`,
  `alter table public.profiles add column if not exists is_canary boolean not null default false`,
  `alter table public.service_orders add column if not exists is_test boolean not null default false`,
  `alter table public.service_orders add column if not exists test_expires_at timestamptz`,
  `update public.service_requests set paused_by='EXPIRY' where status='PAUSED' and expired_at is not null and paused_by=''`,
  `update public.specialist_offers set paused_by='EXPIRY' where status='PAUSED' and expired_at is not null and paused_by=''`,
  `update public.service_requests set paused_by='ADMIN' where status='PAUSED' and expired_at is null and paused_by=''`,
  `update public.specialist_offers set paused_by='ADMIN' where status='PAUSED' and expired_at is null and paused_by=''`,
  `update public.service_orders o set is_test=true from public.profiles t, public.profiles s where t.id=o.titular_id and s.id=o.specialist_id and t.is_canary and s.is_canary`,
  // Canario en producción: importe fijo de prueba 1,00 €, nunca el precio real.
  `update public.service_orders set total_cents=100,specialist_net_cents=100 where is_test and financial_status='UNPAID' and total_cents<>100`,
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
  `grant select on public.order_messages,public.order_appointments,public.order_documents to authenticated`,
  // Escritura solo por ruta segura con chat vigilado; nada de inserción directa saltándose el filtro.
  `revoke insert,update,delete on public.order_messages,public.order_appointments,public.order_documents from authenticated`,
  // Eventos sin actor_id para participantes: columnas explícitas.
  `revoke select on public.service_order_events from authenticated`,
  `grant select (id,order_id,event_type,from_status,to_status,to_financial_status,note,created_at) on public.service_order_events to authenticated`,
  `drop policy if exists order_messages_participants_paid on public.order_messages`,
  `create policy order_messages_participants_paid on public.order_messages for select to authenticated
     using ((select public.is_scp_admin()) or exists (select 1 from public.service_orders o where o.id=order_id
       and (o.titular_id=(select auth.uid()) or o.specialist_id=(select auth.uid()))
       and o.status<>'CANCELADO' and (o.financial_status in ('HELD_IN_ESCROW','RELEASED') or (o.test_paid_at is not null and o.test_expires_at>now()))))`,
  `drop policy if exists order_messages_insert_paid on public.order_messages`,
  `create policy order_messages_insert_paid on public.order_messages for insert to authenticated
     with check (author_id=(select auth.uid()) and exists (select 1 from public.service_orders o where o.id=order_id
       and (o.titular_id=(select auth.uid()) or o.specialist_id=(select auth.uid()))
       and o.status<>'CANCELADO' and (o.financial_status in ('HELD_IN_ESCROW','RELEASED') or (o.test_paid_at is not null and o.test_expires_at>now()))))`,
  `drop policy if exists order_appointments_participants_paid on public.order_appointments`,
  `create policy order_appointments_participants_paid on public.order_appointments for select to authenticated
     using ((select public.is_scp_admin()) or exists (select 1 from public.service_orders o where o.id=order_id
       and (o.titular_id=(select auth.uid()) or o.specialist_id=(select auth.uid()))
       and o.status<>'CANCELADO' and (o.financial_status in ('HELD_IN_ESCROW','RELEASED') or (o.test_paid_at is not null and o.test_expires_at>now()))))`,
  `drop policy if exists order_appointments_insert_paid on public.order_appointments`,
  `create policy order_appointments_insert_paid on public.order_appointments for insert to authenticated
     with check (created_by=(select auth.uid()) and exists (select 1 from public.service_orders o where o.id=order_id
       and (o.titular_id=(select auth.uid()) or o.specialist_id=(select auth.uid()))
       and o.status<>'CANCELADO' and (o.financial_status in ('HELD_IN_ESCROW','RELEASED') or (o.test_paid_at is not null and o.test_expires_at>now()))))`,
  `drop policy if exists order_documents_participants_paid on public.order_documents`,
  `create policy order_documents_participants_paid on public.order_documents for select to authenticated
     using ((select public.is_scp_admin()) or exists (select 1 from public.service_orders o where o.id=order_id
       and (o.titular_id=(select auth.uid()) or o.specialist_id=(select auth.uid()))
       and o.status<>'CANCELADO' and (o.financial_status in ('HELD_IN_ESCROW','RELEASED') or (o.test_paid_at is not null and o.test_expires_at>now()))))`,
  // Tablas del sistema antiguo: cerradas a anon/authenticated (PostgREST directo).
  // El servidor entra por conexión directa y no se ve afectado.
  `do $$ declare t text; begin
     foreach t in array array['portal_users','portal_collaborators','portal_cases','portal_events',
       'scp_marketplace_listings','scp_marketplace_cases','scp_specialist_internal_notes',
       'scp_marketplace_admin_notes','scp_payment_records','scp_payment_movements',
       'scp_publication_fee_rules','agenda_bookings','site_pageviews','portal_storage_aliases',
       'portal_admin_codes','portal_contracts','portal_documents','portal_applications',
       'portal_subscriptions','portal_rates','portal_signing','signing_documents',
       'portal_admin_attempts','scp_marketplace_interests','scp_marketplace_events',
       'scp_private_reviews','scp_module_migrations','scp_user_profiles','scp_listing_specs',
       'scp_service_matches','scp_service_workflows','scp_service_assignments',
       'scp_service_incidents','scp_provider_events','scp_publication_fee_charges']
     loop
       if to_regclass('public.' || t) is not null then
         execute 'alter table public.' || quote_ident(t) || ' enable row level security';
         execute 'revoke all on public.' || quote_ident(t) || ' from anon, authenticated';
       end if;
     end loop;
   end $$`,
  `drop policy if exists order_documents_insert_paid on public.order_documents`,
  `create policy order_documents_insert_paid on public.order_documents for insert to authenticated
     with check (uploaded_by=(select auth.uid()) and exists (select 1 from public.service_orders o where o.id=order_id
       and (o.titular_id=(select auth.uid()) or o.specialist_id=(select auth.uid()))
       and o.status<>'CANCELADO' and (o.financial_status in ('HELD_IN_ESCROW','RELEASED') or (o.test_paid_at is not null and o.test_expires_at>now()))))`,
  // Tramo reenvío + decisiones con código + documentos en servidor 2026-12-24.
  `alter table public.profiles add column if not exists identity_expiry date`,
  `alter table public.admin_decisions add column if not exists kind text not null default 'profile'`,
  `alter table public.admin_decisions add column if not exists target_id uuid`,
  `alter table public.admin_decisions alter column to_status drop not null`,
  // Reenvío sin duplicar: un documento por tipo y persona (se conserva el más reciente).
  `delete from public.identity_documents d using public.identity_documents e
     where d.profile_id=e.profile_id and d.document_kind=e.document_kind
       and (d.created_at<e.created_at or (d.created_at=e.created_at and d.id<e.id))`,
  `create unique index if not exists identity_documents_profile_kind_idx on public.identity_documents(profile_id,document_kind)`,
  `delete from public.specialist_documents d using public.specialist_documents e
     where d.specialist_id=e.specialist_id and d.document_kind=e.document_kind
       and (d.created_at<e.created_at or (d.created_at=e.created_at and d.id<e.id))`,
  `create unique index if not exists specialist_documents_owner_kind_idx on public.specialist_documents(specialist_id,document_kind)`,
  // Metadatos solo si el objeto existe en su carpeta y el tipo encaja.
  `drop policy if exists identity_documents_insert_own on public.identity_documents`,
  `create policy identity_documents_insert_own on public.identity_documents for insert to authenticated
     with check (profile_id=(select auth.uid()) and split_part(object_path,'/',1)=(select auth.uid())::text
       and mime_type in ('image/jpeg','image/png','image/webp','application/pdf')
       and exists (select 1 from storage.objects o where o.bucket_id='cp-identity-documents' and o.name=object_path))`,
  `drop policy if exists identity_documents_update_own on public.identity_documents`,
  `create policy identity_documents_update_own on public.identity_documents for update to authenticated
     using (profile_id=(select auth.uid()))
     with check (profile_id=(select auth.uid()) and split_part(object_path,'/',1)=(select auth.uid())::text
       and mime_type in ('image/jpeg','image/png','image/webp','application/pdf')
       and exists (select 1 from storage.objects o where o.bucket_id='cp-identity-documents' and o.name=object_path))`,
  `grant update on public.identity_documents to authenticated`,
  `drop policy if exists documents_insert_verified_identity on public.specialist_documents`,
  `create policy documents_insert_verified_identity on public.specialist_documents for insert to authenticated
     with check (specialist_id=(select auth.uid()) and split_part(object_path,'/',1)=(select auth.uid())::text
       and mime_type='application/pdf'
       and exists (select 1 from storage.objects o where o.bucket_id='scp-specialist-documents' and o.name=object_path))`,
  `drop policy if exists documents_update_own on public.specialist_documents`,
  `create policy documents_update_own on public.specialist_documents for update to authenticated
     using (specialist_id=(select auth.uid()))
     with check (specialist_id=(select auth.uid()) and split_part(object_path,'/',1)=(select auth.uid())::text
       and mime_type='application/pdf'
       and exists (select 1 from storage.objects o where o.bucket_id='scp-specialist-documents' and o.name=object_path))`,
  `grant update on public.specialist_documents to authenticated`,
  // Reemplazo del propio documento sin duplicar (upsert en Storage).
  `drop policy if exists cp_identity_docs_update_own on storage.objects`,
  `create policy cp_identity_docs_update_own on storage.objects for update to authenticated
     using (bucket_id='cp-identity-documents' and (storage.foldername(name))[1]=(select auth.uid())::text)
     with check (bucket_id='cp-identity-documents' and (storage.foldername(name))[1]=(select auth.uid())::text)`,
  `drop policy if exists cp_specialist_docs_update_own on storage.objects`,
  `create policy cp_specialist_docs_update_own on storage.objects for update to authenticated
     using (bucket_id='scp-specialist-documents' and (storage.foldername(name))[1]=(select auth.uid())::text)
     with check (bucket_id='scp-specialist-documents' and (storage.foldername(name))[1]=(select auth.uid())::text)`,
  // Incidencia antes del pago: la nota no la lee la otra parte (solo Administración).
  // Perfiles: solo propio o Administración (antes solo constaba en schema obsoleto).
  `alter table public.profiles enable row level security`,
  `drop policy if exists profiles_read_self_or_admin on public.profiles`,
  `create policy profiles_read_self_or_admin on public.profiles for select to authenticated
     using (id=(select auth.uid()) or (select public.is_scp_admin()))`,
  `drop policy if exists profiles_update_self on public.profiles`,
  `create policy profiles_update_self on public.profiles for update to authenticated
     using (id=(select auth.uid()) and role in ('TITULAR'::public.scp_user_role,'ESPECIALISTA'::public.scp_user_role))
     with check (id=(select auth.uid()) and role in ('TITULAR'::public.scp_user_role,'ESPECIALISTA'::public.scp_user_role))`,
  `revoke all on public.profiles from anon`,
  `revoke insert, update, delete on public.profiles from authenticated`,
  `grant select on public.profiles to authenticated`,
  `grant update (display_name,first_name,last_name,phone,contact_preference,identity_type,address,profession,college,college_number,registration_required,business_name,legal_name,tax_id,business_address,business_activity,sector,license_number,requires_license,profile_data) on public.profiles to authenticated`,
  `drop policy if exists events_read_participants_or_admin on public.service_order_events`,
  `create policy events_read_participants_or_admin on public.service_order_events for select to authenticated
     using ((select public.is_scp_admin()) or (event_type <> 'ADMIN_NOTE' and exists (
       select 1 from public.service_orders o where o.id = order_id and
       (o.titular_id = (select auth.uid()) or o.specialist_id = (select auth.uid()))
       and (o.financial_status in ('HELD_IN_ESCROW','RELEASED') or to_status is distinct from 'INCIDENCIA'::public.scp_order_status))))`,
  // Contador durable de escrituras (tramo límites espacio/paginación 2026-12-24):
  // misma tabla que recuperación y acceso de administración, garantizada aquí
  // para que el contador de las rutas seguras no dependa de migración manual.
  `create table if not exists public.portal_admin_attempts (
     actor_id text primary key not null,
     window_id integer not null,
     attempts integer not null default 0
   )`,
  `alter table public.portal_admin_attempts enable row level security`,
  `revoke all on public.portal_admin_attempts from anon, authenticated`,
  // Paginación estable del espacio compartido (creado_at + id como desempate).
  `create index if not exists order_messages_order_page_idx on public.order_messages(order_id, created_at desc, id desc)`,
  `create index if not exists order_documents_order_page_idx on public.order_documents(order_id, created_at desc, id desc)`,
  `create index if not exists order_appointments_order_page_idx on public.order_appointments(order_id, starts_at asc, id asc)`

];

const FUNCTIONS = [
  `create or replace function public.create_service_order(p_request_id uuid, p_offer_id uuid)
   returns uuid language plpgsql security definer set search_path = '' as $$
   declare v_req public.service_requests; v_offer public.specialist_offers; v_order public.service_orders; v_titular_canary boolean; v_specialist_canary boolean;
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
     select is_canary into v_titular_canary from public.profiles where id=v_req.titular_id;
     select is_canary into v_specialist_canary from public.profiles where id=v_offer.specialist_id;
     if coalesce(v_titular_canary,false) <> coalesce(v_specialist_canary,false) then raise exception 'Las cuentas canario de prueba no se mezclan con cuentas reales.'; end if;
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
       status, financial_status, payment_due_at, is_test
     ) values (
       v_req.id, v_offer.id, v_req.titular_id, v_offer.specialist_id, v_offer.service_title,
       '', '', case when coalesce(v_titular_canary,false) then 100 else v_offer.fixed_fee_cents end, 0, case when coalesce(v_titular_canary,false) then 100 else v_offer.fixed_fee_cents end,
       'VISTO'::public.scp_order_status, 'UNPAID'::public.scp_financial_status, now()+interval '24 hours',
       coalesce(v_titular_canary,false) and coalesce(v_specialist_canary,false)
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
     update public.service_requests set status='PAUSED',paused_by='EXPIRY',expired_at=now() where status='PUBLISHED' and expires_at<=now();
     get diagnostics v_n=row_count; v_count:=v_count+v_n;
     update public.specialist_offers set status='PAUSED',paused_by='EXPIRY',expired_at=now() where status='PUBLISHED' and expires_at<=now();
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
  `revoke execute on function public.expire_cp_listings_and_unpaid_orders() from authenticated`,
  `grant execute on function public.expire_cp_listings_and_unpaid_orders() to service_role`,
  `create or replace function public.cancel_unpaid_order(p_order_id uuid,p_note text default '')
   returns uuid language plpgsql security definer set search_path = '' as $$
   declare v_order public.service_orders;
   begin
     select * into v_order from public.service_orders where id=p_order_id for update;
     if not found then raise exception 'No se encuentra el expediente.'; end if;
     if (select auth.uid()) not in (v_order.titular_id,v_order.specialist_id) and not public.is_scp_admin() then raise exception 'No tienes acceso a este expediente.'; end if;
     if v_order.financial_status<>'UNPAID' or v_order.status='CANCELADO' then raise exception 'Solo se puede cancelar una solicitud sin pagar.'; end if;
     update public.service_orders set status='CANCELADO',cancelled_at=now() where id=p_order_id returning * into v_order;
     insert into public.service_order_events(order_id,actor_id,event_type,from_status,to_status,note)
       values(p_order_id,(select auth.uid()),'STATUS_CHANGED','VISTO','CANCELADO','Solicitud cancelada sin pagar. El anuncio queda libre.');
     return v_order.id;
   end; $$`,
  `revoke all on function public.cancel_unpaid_order(uuid,text) from public,anon`,
  `grant execute on function public.cancel_unpaid_order(uuid,text) to authenticated,service_role`,
  `create or replace function public.admin_review_offer(p_offer_id uuid,p_status public.scp_listing_status,p_note text default '')
   returns public.specialist_offers language plpgsql security definer set search_path='' as $$
   declare v_offer public.specialist_offers;
   begin
     if not public.is_scp_admin() then raise exception 'Solo Administración puede revisar ofertas.'; end if;
     if p_status not in ('PUBLISHED'::public.scp_listing_status,'REJECTED'::public.scp_listing_status,'PAUSED'::public.scp_listing_status) then raise exception 'Estado de oferta no permitido.'; end if;
     select * into v_offer from public.specialist_offers where id=p_offer_id for update;
     if not found then raise exception 'No existe la oferta.'; end if;
     if p_status='REJECTED'::public.scp_listing_status and coalesce(trim(p_note),'')='' then raise exception 'Escribe el motivo del rechazo.'; end if;
     if p_status='PUBLISHED'::public.scp_listing_status then
       if v_offer.status='PAUSED'::public.scp_listing_status and v_offer.paused_by='OWNER' then raise exception 'La pausó su dueño: solo el dueño puede reactivarla.'; end if;
       if v_offer.status not in ('PENDING_REVIEW'::public.scp_listing_status,'DRAFT'::public.scp_listing_status,'PAUSED'::public.scp_listing_status) then raise exception 'Ese cambio no toca desde el estado actual.'; end if;
       if not public.is_scp_active_user(v_offer.specialist_id,'ESPECIALISTA'::public.scp_user_role) then raise exception 'El especialista debe estar aceptado por Administración.'; end if;
     end if;
     if p_status='PAUSED'::public.scp_listing_status and v_offer.status<>'PUBLISHED'::public.scp_listing_status then raise exception 'Solo se puede dar de baja una oferta publicada.'; end if;
     update public.specialist_offers set status=p_status,
       paused_by=case when p_status='PAUSED'::public.scp_listing_status then 'ADMIN' when p_status='PUBLISHED'::public.scp_listing_status then '' else paused_by end,
       published_at=case when p_status='PUBLISHED'::public.scp_listing_status then now() else published_at end,
       expires_at=case when p_status='PUBLISHED'::public.scp_listing_status then now()+interval '24 hours' else expires_at end,
       expired_at=case when p_status='PUBLISHED'::public.scp_listing_status then null else expired_at end,
       admin_review_note=left(coalesce(p_note,''),1500)
       where id=p_offer_id returning * into v_offer;
     return v_offer;
   end; $$`,
  `revoke all on function public.admin_review_offer(uuid,public.scp_listing_status,text) from public,anon`,
  `revoke execute on function public.admin_review_offer(uuid,public.scp_listing_status,text) from authenticated`,
  `grant execute on function public.admin_review_offer(uuid,public.scp_listing_status,text) to service_role`,
  // Sin pago real retenido no hay avance fingido; en prueba, tampoco.
  `create or replace function public.admin_set_order_status(p_order_id uuid,p_new_status public.scp_order_status,p_note text default '')
   returns public.service_orders language plpgsql security definer set search_path='' as $$
   declare v_order public.service_orders; v_old public.scp_order_status;
   begin
     if not public.is_scp_admin() then raise exception 'Solo Administración puede modificar este expediente.'; end if;
     select * into v_order from public.service_orders where id=p_order_id for update;
     if not found then raise exception 'No se encuentra el expediente.'; end if;
     if v_order.financial_status='UNPAID'::public.scp_financial_status and p_new_status not in ('VISTO'::public.scp_order_status,'INCIDENCIA'::public.scp_order_status,'CANCELADO'::public.scp_order_status) then
       raise exception 'Sin pago real retenido no se marca aceptado, en curso, entregado ni conformidad. La prueba canario no es un pago.';
     end if;
     v_old:=v_order.status;
     update public.service_orders set status=p_new_status,cancelled_at=case when p_new_status='CANCELADO'::public.scp_order_status then now() else cancelled_at end where id=p_order_id returning * into v_order;
     insert into public.service_order_events(order_id,actor_id,event_type,from_status,to_status,note)
       values(p_order_id,(select auth.uid()),'STATUS_CHANGED',v_old,p_new_status,left(coalesce(p_note,''),2000));
     return v_order;
   end; $$`,
  `revoke all on function public.admin_set_order_status(uuid,public.scp_order_status,text) from public,anon`,
  `revoke execute on function public.admin_set_order_status(uuid,public.scp_order_status,text) from authenticated`,
  `grant execute on function public.admin_set_order_status(uuid,public.scp_order_status,text) to service_role`,
  // Identidad protegida en el texto del anuncio: sin teléfono/correo/redes antes del pago.
  `create or replace function public.cp_block_contact_in_listing()
   returns trigger language plpgsql set search_path='' as $$
   declare v_text text; v_compact text;
   begin
     if coalesce(new.sector,'') not in ('sanidad','administrativo','inmobiliario','academia','bienestar','comunica','otros')
     then raise exception 'Sector no válido: elige un sector de la lista Canal Puente.';
     end if;
     v_text := lower(coalesce(new.sector,'') || ' ' || coalesce(new.service_title,'') || ' ' || coalesce(new.description,'') || ' ' || coalesce(new.city,''));
     v_compact := regexp_replace(v_text, '[\s()._/-]+', '', 'g');
     if v_text ~ '(whatsapp|wasap|guasap|watsap|uatsap|wa\.me|t\.me/|instagram|telegram|tiktok|facebook|https?://|www\.|[^\s@]+@[^\s@]+\.[^\s@]+|@[a-z0-9_.]{3,})'
        or v_compact ~ '(whatsapp|wasap|guasap|watsap|uatsap|arroba|instagram|telegram|tiktok|\\(at\\)|\\(dot\\)|\\[at\\]|\\[dot\\])' or v_compact ~ '[0-9]{9,}'
        or (select count(*) from regexp_matches(v_compact,'(cero|uno|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|zero|one|two|three|four|five|six|seven|eight|nine|quatre|cinc|sis|set|vuit|nou|deux|trois|cinq|sept|huit|neuf|dix)','g')) >= 5
     then raise exception 'No pongas teléfono, correo, WhatsApp ni redes en el anuncio: identidad protegida hasta el pago.';
     end if;
     return new;
   end; $$`,
  `drop trigger if exists service_requests_cp_no_contact on public.service_requests`,
  `create trigger service_requests_cp_no_contact before insert or update of sector,service_title,description,city on public.service_requests for each row execute function public.cp_block_contact_in_listing()`,
  `do $$ begin
     if to_regprocedure('public.admin_review_profile(uuid,public.scp_profile_status,boolean,text)') is not null then
       execute 'revoke execute on function public.admin_review_profile(uuid,public.scp_profile_status,boolean,text) from authenticated';
       execute 'grant execute on function public.admin_review_profile(uuid,public.scp_profile_status,boolean,text) to service_role';
     end if;
     if to_regprocedure('public.update_service_order_status(uuid,public.scp_order_status,text)') is not null then
       execute 'revoke execute on function public.update_service_order_status(uuid,public.scp_order_status,text) from authenticated';
       execute 'grant execute on function public.update_service_order_status(uuid,public.scp_order_status,text) to service_role';
     end if;
   end $$`,
  `drop trigger if exists specialist_offers_cp_no_contact on public.specialist_offers`,
  `create trigger specialist_offers_cp_no_contact before insert or update of sector,service_title,description,city on public.specialist_offers for each row execute function public.cp_block_contact_in_listing()`,
  // Identidad semántica + anti-mutación tras aprobación (migración 202612240008).
  `-- Tramo 2026-12-24: identidad semántica antes del pago + anti-mutación tras aprobación.
create or replace function public.cp_normalize_text(p_text text)
returns text language sql immutable set search_path='' as $$
  select translate(lower(normalize(coalesce(p_text,''), NFKC)),
    'áéíóúüñàèìòùäëïöüç０１２３４５６７８９٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹๐๑๒๓๔๕๖๗๘๙०१२३४५६७८९',
    'aeiouunaeiouaeiouc01234567890123456789012345678901234567890123456789')
$$;
create or replace function public.cp_block_contact_in_listing()
returns trigger language plpgsql set search_path='' as $$
declare v jsonb := to_jsonb(new); v_text text; v_compact text; v_owner uuid; v_name text;
begin
  if coalesce(v->>'sector','') not in ('sanidad','administrativo','inmobiliario','academia','bienestar','comunica','otros')
  then raise exception 'Sector no válido: elige un sector de la lista Canal Puente.'; end if;
  v_text := public.cp_normalize_text(concat_ws(' ', v->>'sector', v->>'service_title', v->>'description',
    v->>'city', v->>'service_area', v->>'public_name', v->>'qualifications_summary', v->>'time_window',
    v->>'availability_slots'));
  v_text := regexp_replace(v_text, '[' || chr(8203) || chr(8204) || chr(8205) || chr(65279) || chr(173) || chr(8288) || chr(8289) || chr(8290) || chr(8291) || chr(8292) || chr(8293) || chr(8294) || chr(8295) || chr(8296) || chr(8297) || chr(6158) || chr(1564) || chr(65039) || ']', '', 'g');
  v_compact := regexp_replace(v_text, '[\s()._/-]+', '', 'g');
  if v_text ~ '(whatsapp|wasap|guasap|watsap|uatsap|wa\.me|t\.me/|instagram|telegram|tiktok|facebook|signal|discord|snapchat|linkedin|youtube|linktr|https?://|www\.|[^\s@]+@[^\s@]+\.[^\s@]+|\S+\s*@\s*\S+\s*\.\s*\S+|@[a-z0-9_.]{3,}|\m[\w-]+\.(es|com|cat|net|org|io|info)\M|gmail|hotmail|outlook|yahoo|\(at\)|\(dot\)|\[at\]|\[dot\]|\minsta\M|\mig\s*:)'
     or v_compact ~ '(whatsapp|wasap|guasap|watsap|uatsap|arroba|instagram|telegram|tiktok|facebook|signal|discord|snapchat|linkedin|youtube|linktr|gmail|hotmail|outlook|yahoo)'
     or v_compact ~ '[0-9]{9,}'
     or (select count(*) from regexp_matches(v_compact,'(cero|uno|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|zero|one|two|three|four|five|six|seven|eight|nine|quatre|cinc|sis|set|vuit|nou|deux|trois|cinq|sept|huit|neuf|dix)','g')) >= 5
     or v_text ~ '\m(soy|me llamo|mi nombre es|em dic)\s+[a-z]'
     or v_text ~ '\m(dr|dra|doctor|doctora)\.?\s+[a-z]{3,}'
     or v_text ~ '\m(clinica|despacho|bufete|consulta|centro|gabinete)\s+(de\s+)?[a-z]{3,}\s+[a-z]{3,}'
     or v_text ~ '\m(calle|carrer|avenida|avinguda|plaza|placa|paseo|passeig|rambla|travesera|travessera|carretera)\s+[^,]{0,40}[0-9]'
  then raise exception 'No pongas nombre, clínica, dirección, teléfono, correo, WhatsApp ni redes en el anuncio: identidad protegida hasta el pago.';
  end if;
  -- Comparación contra el propio perfil: caza el nombre y la clínica reales.
  v_owner := coalesce((v->>'titular_id')::uuid, (v->>'specialist_id')::uuid);
  if v_owner is not null then
    for v_name in
      select public.cp_normalize_text(x) from public.profiles p,
        unnest(array[p.display_name, p.business_name, p.legal_name,
                     trim(p.first_name || ' ' || p.last_name)]) as x
      where p.id = v_owner
    loop
      if length(trim(v_name)) >= 6 and position(trim(v_name) in v_text) > 0 then
        raise exception 'No pongas tu nombre ni tu negocio en el anuncio: identidad protegida hasta el pago.';
      end if;
    end loop;
  end if;
  return new;
end; $$;
drop trigger if exists service_requests_cp_no_contact on public.service_requests;
create trigger service_requests_cp_no_contact before insert or update of sector,service_title,description,city,service_area,time_window on public.service_requests for each row execute function public.cp_block_contact_in_listing();
drop trigger if exists specialist_offers_cp_no_contact on public.specialist_offers;
create trigger specialist_offers_cp_no_contact before insert or update of sector,service_title,description,city,service_area,public_name,qualifications_summary,availability_slots on public.specialist_offers for each row execute function public.cp_block_contact_in_listing();
-- Anti-mutación tras aprobación: editar lo publicado vuelve a revisión;
-- nadie se autopublica saltándose Administración.
create or replace function public.cp_listing_anti_mutation()
returns trigger language plpgsql set search_path='' as $$
declare v_old jsonb := to_jsonb(old); v_new jsonb := to_jsonb(new); k text; v_changed boolean := false;
begin
  if (select auth.uid()) is null or public.is_scp_admin() then return new; end if;
  if new.status='PUBLISHED'::public.scp_listing_status and old.status<>'PUBLISHED'::public.scp_listing_status
     and not (old.status='PAUSED'::public.scp_listing_status and coalesce(v_old->>'paused_by','') in ('OWNER','EXPIRY'))
  then raise exception 'Solo Administración puede publicar tu anuncio tras revisarlo.'; end if;
  if old.status='PUBLISHED'::public.scp_listing_status and new.status='PUBLISHED'::public.scp_listing_status then
    foreach k in array array['sector','service_title','description','city','service_area','budget_cents','fixed_fee_cents','urgency','time_window','scheduled_for','share_with_verified','public_name','qualifications_summary','availability_slots','available_from','available_until','coverage_km','currency']
    loop
      if (v_old->k) is distinct from (v_new->k) then v_changed := true; end if;
    end loop;
    if v_changed then
      new.status := 'PENDING_REVIEW'::public.scp_listing_status;
      new.paused_by := ''; new.expires_at := null; new.expired_at := null;
    end if;
  end if;
  return new;
end; $$;
drop trigger if exists service_requests_cp_anti_mutation on public.service_requests;
create trigger service_requests_cp_anti_mutation before update on public.service_requests for each row execute function public.cp_listing_anti_mutation();
drop trigger if exists specialist_offers_cp_anti_mutation on public.specialist_offers;
create trigger specialist_offers_cp_anti_mutation before update on public.specialist_offers for each row execute function public.cp_listing_anti_mutation();
-- Perfil aprobado: cambiar identidad/negocio/titulación vuelve a revisión.
create or replace function public.cp_profile_anti_mutation()
returns trigger language plpgsql set search_path='' as $$
begin
  if old.approval_status='APPROVED'::public.scp_profile_status
     and old.role<>'ADMIN'::public.scp_user_role
     and (select auth.uid()) = old.id
     and (new.display_name,new.first_name,new.last_name,new.business_name,new.legal_name,
          new.profession,new.college,new.college_number,new.license_number,new.sector,
          new.tax_id,new.business_address)
         is distinct from
         (old.display_name,old.first_name,old.last_name,old.business_name,old.legal_name,
          old.profession,old.college,old.college_number,old.license_number,old.sector,
          old.tax_id,old.business_address)
  then
    new.approval_status := 'PENDING'::public.scp_profile_status;
    new.is_verified := false;
    new.review_note := 'Cambios tras aprobación pendientes de revisión de Administración.';
  end if;
  return new;
end; $$;
drop trigger if exists profiles_cp_anti_mutation on public.profiles;
create trigger profiles_cp_anti_mutation before update on public.profiles for each row execute function public.cp_profile_anti_mutation();
`,
  // Documentos/perfil tras aprobación (migración 202612240009).
  `-- Tramo 2026-12-24 (2): documentos/perfil tras aprobación vuelven a revisión.
revoke update, delete on public.service_requests, public.specialist_offers from anon, authenticated;
create or replace function public.cp_profile_anti_mutation()
returns trigger language plpgsql set search_path='' as $$
begin
  if old.approval_status='APPROVED'::public.scp_profile_status
     and old.role<>'ADMIN'::public.scp_user_role
     and (select auth.uid()) = old.id
     and (new.display_name,new.first_name,new.last_name,new.address,new.identity_type,
          new.business_name,new.legal_name,new.business_activity,new.profession,new.college,
          new.college_number,new.registration_required,new.license_number,new.requires_license,
          new.sector,new.tax_id,new.business_address,new.profile_data)
         is distinct from
         (old.display_name,old.first_name,old.last_name,old.address,old.identity_type,
          old.business_name,old.legal_name,old.business_activity,old.profession,old.college,
          old.college_number,old.registration_required,old.license_number,old.requires_license,
          old.sector,old.tax_id,old.business_address,old.profile_data)
  then
    new.approval_status := 'PENDING'::public.scp_profile_status;
    new.is_verified := false;
    new.review_note := 'Cambios tras aprobación pendientes de revisión de Administración.';
  end if;
  return new;
end; $$;
drop trigger if exists profiles_cp_anti_mutation on public.profiles;
create trigger profiles_cp_anti_mutation before update on public.profiles for each row execute function public.cp_profile_anti_mutation();
-- Al caer un perfil aprobado a pendiente, sus anuncios publicados salen de Publicaciones.
create or replace function public.cp_profile_drop_listings()
returns trigger language plpgsql set search_path='' as $$
begin
  if old.approval_status='APPROVED'::public.scp_profile_status
     and new.approval_status<>'APPROVED'::public.scp_profile_status then
    update public.specialist_offers set status='PENDING_REVIEW',paused_by='',expires_at=null,expired_at=null
      where specialist_id=new.id and status in ('PUBLISHED','PAUSED');
    update public.service_requests set status='PENDING_REVIEW',paused_by='',expires_at=null,expired_at=null
      where titular_id=new.id and status in ('PUBLISHED','PAUSED');
  end if;
  return new;
end; $$;
drop trigger if exists profiles_cp_drop_listings on public.profiles;
create trigger profiles_cp_drop_listings after update of approval_status on public.profiles for each row execute function public.cp_profile_drop_listings();
-- Sustituir documentos aprobados devuelve el perfil a revisión.
create or replace function public.cp_documents_anti_mutation()
returns trigger language plpgsql set search_path='' as $$
declare v_owner uuid; v jsonb := to_jsonb(new);
begin
  v_owner := coalesce((v->>'profile_id')::uuid,(v->>'specialist_id')::uuid);
  if v_owner is not null and (select auth.uid()) = v_owner then
    update public.profiles set approval_status='PENDING',is_verified=false,
      review_note='Documentos cambiados tras la aprobación: pendiente de revisión de Administración.'
      where id=v_owner and approval_status='APPROVED' and role<>'ADMIN';
  end if;
  return new;
end; $$;
drop trigger if exists identity_documents_cp_anti_mutation on public.identity_documents;
create trigger identity_documents_cp_anti_mutation after insert or update on public.identity_documents for each row execute function public.cp_documents_anti_mutation();
drop trigger if exists specialist_documents_cp_anti_mutation on public.specialist_documents;
create trigger specialist_documents_cp_anti_mutation after insert or update on public.specialist_documents for each row execute function public.cp_documents_anti_mutation();
create or replace function public.cp_storage_anti_mutation()
returns trigger language plpgsql set search_path='' as $$
declare v_owner text := (storage.foldername(new.name))[1];
begin
  if new.bucket_id in ('cp-identity-documents','scp-specialist-documents')
     and v_owner ~ '^[0-9a-f-]{36}$' and (select auth.uid())::text = v_owner then
    update public.profiles set approval_status='PENDING',is_verified=false,
      review_note='Documentos cambiados tras la aprobación: pendiente de revisión de Administración.'
      where id=v_owner::uuid and approval_status='APPROVED' and role<>'ADMIN';
  end if;
  return new;
end; $$;
drop trigger if exists storage_cp_anti_mutation on storage.objects;
create trigger storage_cp_anti_mutation after insert or update on storage.objects for each row execute function public.cp_storage_anti_mutation();
`
];

export async function applyCpSecurity(db) {
  if (!globalThis.__cpSecurityReady) {
    globalThis.__cpSecurityReady = (async () => {
      for (const sql of [...DDL, ...FUNCTIONS]) await db.prepare(sql).run();
    })().catch(error => { globalThis.__cpSecurityReady = null; throw error; });
  }
  return globalThis.__cpSecurityReady;
}

const json = (status, body, headers = {}) => new Response(JSON.stringify(body), {
  status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow', ...headers }
});

// Contador durable de escrituras (ventana fija de 10 minutos): reutiliza
// portal_admin_attempts, la misma tabla de recuperación y del acceso de
// administración. Upsert atómico con RETURNING, como adminAttempt.
// Devuelve true si se supera el tope. Si el contador falla, lanza el error:
// en escrituras se falla cerrado (503), nunca se escribe sin contar.
export async function cpConsumeLimit(db, actor, cap, now = Date.now()) {
  const windowId = Math.floor(now / 600000);
  const row = await db.prepare(`INSERT INTO portal_admin_attempts AS r(actor_id,window_id,attempts)
    VALUES (?,?,1) ON CONFLICT(actor_id) DO UPDATE SET
      attempts=CASE WHEN r.window_id=excluded.window_id THEN r.attempts+1 ELSE 1 END,
      window_id=excluded.window_id RETURNING r.attempts`).bind(actor, windowId).first();
  return Number(row?.attempts || 0) > cap;
}
export const cpLimitError = () => json(429,
  { error: 'Demasiadas escrituras seguidas. Espera unos minutos y vuelve a intentarlo.' },
  { 'Retry-After': '600' });
// Cursores opacos de paginación del espacio: base64url de JSON {c,i} o {s,i}.
const cpCursorEncode = obj => Buffer.from(JSON.stringify(obj), 'utf8').toString('base64url');
const cpCursorDecode = raw => {
  if (raw === undefined || raw === null || raw === '') return null;
  try {
    const obj = JSON.parse(Buffer.from(String(raw), 'base64url').toString('utf8'));
    if (!obj || typeof obj !== 'object') throw new Error('cursor');
    const ts = obj.c ?? obj.s;
    if (typeof ts !== 'string' || Number.isNaN(new Date(ts).getTime())) throw new Error('cursor');
    if (!/^[0-9a-f-]{36}$/i.test(String(obj.i || ''))) throw new Error('cursor');
    return obj;
  } catch { return undefined; }
};


// Filtro único de identidad/contacto antes del pago (servidor). Espejo en el
// trigger cp_block_contact_in_listing: si cambia uno, cambia el otro.
const CP_DIGIT_BLOCKS = [0xFF10,0x0660,0x06F0,0x07C0,0x0890,0x0900,0x09E6,0x0A66,0x0AE6,0x0B66,0x0BE6,0x0C66,0x0CE6,0x0D66,0x0DE6,0x0E50,0x0ED0,0x0F20,0x1040,0x1090,0x17E0,0x1810,0x1946,0x19D0,0x1A80,0x1A90,0x1B50,0x1BB0,0x1C40,0xA620,0xA8D0,0xA900,0xA9D0,0xA9F0,0xAA50,0xABF0];
const CP_CONFUSABLES = {'а':'a','à':'a','е':'e','о':'o','ο':'o','р':'p','с':'c','х':'x','у':'y','і':'i','ј':'j','ѕ':'s','һ':'h','α':'a','ν':'v','τ':'t','κ':'k','μ':'u','π':'n','ω':'w','ß':'ss'};
export function cpNormalizeDigits(text) {
  return String(text || '').replace(/\p{Nd}/gu, c => {
    const cp = c.codePointAt(0);
    for (const base of CP_DIGIT_BLOCKS) if (cp >= base && cp <= base + 9) return String(cp - base);
    return c;
  });
}
export function cpContactLeak(text) {
  let raw = cpNormalizeDigits(String(text || '').normalize('NFKC')).replace(/\p{Cf}/gu, '');
  const plain0 = raw.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const plain = [...plain0].map(c => CP_CONFUSABLES[c] || c).join('');
  const compact = plain.replace(/[\s()._/-]+/g, '');
  const digitWords = (compact.match(/(cero|uno|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|zero|one|two|three|four|five|six|seven|eight|nine|quatre|cinc|sis|set|vuit|nou|deux|trois|quatre|cinq|sept|huit|neuf|dix)/g) || []).length;
  const digits = (compact.match(/\d/g) || []).length;
  return /(\+?\d{9,}|[^\s@]+@[^\s@]+\.[^\s@]+|\S+\s*@\s*\S+\s*\.\s*\S+|whatsapp|wasap|guasap|watsap|uatsap|wa\.me|t\.me\/|instagram|telegram|tiktok|facebook|signal|discord|snapchat|linkedin|youtube|linktr|arroba|insta\b|ig\s*:|buscame en ig|https?:\/\/|www\.|@[a-z0-9_.]{3,}|\b[\w-]+\.(es|com|cat|net|org|io|info|eu|online|me|co|app|site|xyz|pro|tv|link|gg)\b|gmail|hotmail|outlook|yahoo|\(at\)|\(dot\)|\[at\]|\[dot\])/i.test(plain)
    || /(whatsapp|wasap|guasap|watsap|uatsap|arroba|instagram|telegram|tiktok|facebook|signal|discord|snapchat|linkedin|youtube|linktr|gmail|hotmail|outlook|yahoo)/.test(compact)
    || /\d{9,}/.test(compact) || digitWords >= 5 || (digitWords >= 2 && digits >= 4) || /(\d\D{0,2}){8}\d/.test(raw)
    // Identidad semántica: nombre propio, clínica/despacho con nombre, dirección.
    || /\b(soy|me llamo|mi nombre es|em dic)\s+[a-z]/.test(plain)
    || /\b(dr|dra|doctor|doctora)\.?\s+[a-z]{3,}/.test(plain)
    || /\b(clinica|despacho|bufete|consulta|centro|gabinete)\s+(de\s+)?[a-z]{3,}\s+[a-z]{3,}/.test(plain)
    || /\b(calle|carrer|avenida|avinguda|plaza|placa|paseo|passeig|rambla|travesera|travessera|carretera)\s+[^,]{0,40}\d/.test(plain);
}

export async function cpSafeRoute(context, marketPath, adminUnlocked) {
  const db = context.env.DB;
  if (marketPath === 'security/apply') {
    const admin = await db.prepare('SELECT role FROM profiles WHERE id=?').bind(context.user.id).first().catch(() => null);
    if (!admin || admin.role !== 'ADMIN') return json(403, { error: 'Solo Administración puede aplicar los cierres de seguridad.' });
    // Segundo factor de la casa, como en admin/decision: código de fundadora.
    if (typeof adminUnlocked === 'function' && !await adminUnlocked(context.request, context.env))
      return json(423, { error: 'Introduce tu código de fundadora en tu puerta de acceso. Nunca lo pongas por chat.' });
    await applyCpSecurity(db);
    return json(200, { ok: true });
  }
  await applyCpSecurity(db);
  const me = await db.prepare('SELECT id,role,approval_status,is_verified,is_canary,review_note,profile_data,sector FROM profiles WHERE id=?')
    .bind(context.user.id).first();
  if (!me) return json(403, { error: 'No se encontró tu perfil Canal Puente.' });
  const approved = me.approval_status === 'APPROVED';
  // Caducidad real al leer: anuncios 24 h y solicitudes sin pagar.
  await db.prepare(`UPDATE service_requests SET status='PAUSED',paused_by='EXPIRY',expired_at=now() WHERE status='PUBLISHED' AND expires_at<=now()`).run();
  await db.prepare(`UPDATE specialist_offers SET status='PAUSED',paused_by='EXPIRY',expired_at=now() WHERE status='PUBLISHED' AND expires_at<=now()`).run();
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
    (['HELD_IN_ESCROW','RELEASED'].includes(o.financial_status) || (!!o.test_paid_at && o.test_expires_at && new Date(o.test_expires_at)>new Date()));
  const contactLeak = cpContactLeak;

  if (marketPath === 'safe-offers') {
    if (!approved || me.role !== 'TITULAR') return json(403, { error: 'Solo un Titular aceptado por Administración puede ver perfiles sugeridos.' });
    const rows = (await db.prepare(
      `SELECT o.id,o.sector,o.service_title,o.city,o.fixed_fee_cents,o.availability_slots,o.status,o.created_at
         FROM specialist_offers o JOIN profiles p ON p.id=o.specialist_id
        WHERE o.status='PUBLISHED' AND o.expires_at>now() AND p.role='ESPECIALISTA' AND p.approval_status='APPROVED' AND p.is_verified AND p.is_canary=?
        ORDER BY o.created_at DESC LIMIT 200`).bind(!!me.is_canary).all()).results;
    return json(200, { items: rows.filter(o => !contactLeak([o.sector,o.service_title,o.city,JSON.stringify(o.availability_slots||[])].join(' '))) });
  }
  if (marketPath === 'safe-requests') {
    if (!approved || me.role !== 'ESPECIALISTA' || !me.is_verified) return json(403, { error: 'Solo un Especialista aceptado por Administración puede ver demandas compartidas.' });
    const rows = (await db.prepare(
      `SELECT r.id,r.sector,r.service_title,r.city,r.urgency,r.time_window,r.budget_cents,r.status,r.created_at,r.expires_at
         FROM service_requests r JOIN profiles p ON p.id=r.titular_id
        WHERE r.status='PUBLISHED' AND r.expires_at>now() AND r.share_with_verified AND p.role='TITULAR' AND p.approval_status='APPROVED' AND p.is_canary=?
        ORDER BY r.created_at DESC LIMIT 200`).bind(!!me.is_canary).all()).results;
    const mySectors=new Set([me.sector, me.profile_data?.sector, me.profile_data?.area].filter(Boolean).map(x=>String(x).toLowerCase()));
    try{const offs=(await db.prepare("SELECT DISTINCT sector FROM specialist_offers WHERE specialist_id=? AND status='PUBLISHED'").bind(me.id).all()).results;for(const o of offs)if(o.sector)mySectors.add(String(o.sector).toLowerCase())}catch{}
    return json(200, { items: rows.filter(r => mySectors.has(String(r.sector || '').toLowerCase()) && !contactLeak([r.sector,r.service_title,r.city,r.time_window].join(' '))).map(r => ({ ...r,
      description: 'Resumen antes del pago: la descripción completa del Titular solo se libera dentro del expediente, tras crear la solicitud de match y confirmarse el pago. Identidad protegida hasta el pago.' })) });
  }
  if (marketPath === 'my-orders') {
    const rows = (await db.prepare(
      `SELECT o.id,o.request_id,o.offer_id,CASE WHEN o.titular_id=? THEN 'TITULAR' ELSE 'ESPECIALISTA' END AS viewer_role,o.service_title,o.total_cents,
              o.status,o.financial_status,o.created_at,o.payment_due_at,o.cancelled_at,o.test_paid_at,o.test_expires_at,o.is_test,
              (o.status<>'CANCELADO' AND (o.financial_status IN ('HELD_IN_ESCROW','RELEASED') OR (o.test_paid_at IS NOT NULL AND o.test_expires_at>now()))) AS space_open,
              CASE WHEN o.financial_status IN ('HELD_IN_ESCROW','RELEASED')
                   THEN coalesce(nullif(t.display_name,''), trim(t.first_name || ' ' || t.last_name)) ELSE '' END AS titular_display_name,
              CASE WHEN o.financial_status IN ('HELD_IN_ESCROW','RELEASED')
                   THEN coalesce(nullif(s.business_name,''), nullif(s.display_name,''), trim(s.first_name || ' ' || s.last_name)) ELSE '' END AS specialist_display_name
         FROM service_orders o
         JOIN profiles t ON t.id=o.titular_id
         JOIN profiles s ON s.id=o.specialist_id
        WHERE o.titular_id=? OR o.specialist_id=?
        ORDER BY o.created_at DESC LIMIT 200`).bind(context.user.id, context.user.id, context.user.id).all()).results;
    return json(200, { items: rows });
  }

  if (marketPath === 'order-cancel') {
    const order = await orderForMe(input.orderId);
    if (!order) return json(404, { error: 'No se encuentra ese expediente.' });
    if (order.financial_status !== 'UNPAID' || order.status === 'CANCELADO')
      return json(409, { error: 'Solo se puede cancelar una solicitud sin pagar.' });
    try { if (await cpConsumeLimit(db, `order-cancel:${context.user.id}`, 30)) return cpLimitError(); }
    catch { return json(503, { error: 'No se pudo comprobar el límite. Inténtalo en unos minutos.' }); }
    const cancelled = await db.prepare(`UPDATE service_orders SET status='CANCELADO',cancelled_at=now() WHERE id=? AND financial_status='UNPAID' AND status<>'CANCELADO'`).bind(order.id).run();
    if (!cancelled.meta?.changes) return json(409, { error: 'El expediente cambió mientras lo cancelabas. Vuelve a mirarlo.' });
    await db.prepare(`INSERT INTO service_order_events(order_id,actor_id,event_type,from_status,to_status,note)
      VALUES(?,?,'STATUS_CHANGED','VISTO','CANCELADO','Solicitud cancelada sin pagar. El anuncio queda libre.')`)
      .bind(order.id, context.user.id).run();
    return json(200, { ok: true, message: 'Solicitud cancelada sin pagar. El anuncio queda libre.' });
  }
  if (marketPath === 'order-action') {
    const order = await orderForMe(input.orderId);
    if (!order) return json(404, { error: 'No se encuentra ese expediente.' });
    if (['SUSPENDED','REJECTED'].includes(me.approval_status)) return json(403, { error: 'Tu cuenta está bloqueada por Administración: no puedes avanzar expedientes. Solo cancelar solicitudes sin pagar.' });
    const to = String(input.status || '');
    const note = String(input.note || '').trim().slice(0, 1500);
    const paid = ['HELD_IN_ESCROW','RELEASED'].includes(order.financial_status);
    const soyTitular = order.titular_id === context.user.id;
    const soyEspecialista = order.specialist_id === context.user.id;
    const reglas = {
      ACEPTADO: { desde: ['VISTO'], quien: soyEspecialista, pago: true },
      EN_CURSO: { desde: ['ACEPTADO'], quien: soyEspecialista, pago: true },
      ENTREGADO: { desde: ['EN_CURSO'], quien: soyEspecialista, pago: true },
      CONFORMIDAD_OK: { desde: ['ENTREGADO'], quien: soyTitular, pago: true },
      INCIDENCIA: { desde: ['VISTO','ACEPTADO','EN_CURSO','ENTREGADO'], quien: soyTitular || soyEspecialista, pago: false }
    };
    const regla = reglas[to];
    if (!regla) return json(400, { error: 'Acción no válida.' });
    if (!regla.quien) return json(403, { error: 'Esa acción no te corresponde en este expediente.' });
    if (!regla.desde.includes(order.status)) return json(409, { error: 'El expediente no está en el paso anterior. Vuelve a mirarlo.' });
    if (regla.pago && !paid) return json(409, { error: 'Sin pago retenido en custodia no se puede avanzar. La custodia real todavía no está conectada.' });
    if (to === 'INCIDENCIA' && !note) return json(400, { error: 'Escribe qué ha pasado para comunicar la incidencia.' });
    if (note && contactLeak(note)) return json(400, { error: 'No pongas teléfono, correo, WhatsApp ni redes en la nota. Todo queda dentro de Canal Puente.' });
    try { if (await cpConsumeLimit(db, `order-action:${context.user.id}`, 30)) return cpLimitError(); }
    catch { return json(503, { error: 'No se pudo comprobar el límite. Inténtalo en unos minutos.' }); }
    const done = await db.prepare(`UPDATE service_orders SET status=? WHERE id=? AND status=?`).bind(to, order.id, order.status).run();
    if (!done.meta?.changes) return json(409, { error: 'El expediente cambió mientras lo guardabas. Vuelve a mirarlo.' });
    await db.prepare(`INSERT INTO service_order_events(order_id,actor_id,event_type,from_status,to_status,note) VALUES(?,?,'STATUS_CHANGED',?,?,?)`)
      .bind(order.id, context.user.id, order.status, to, note || null).run();
    return json(200, { ok: true, message: to === 'INCIDENCIA' ? 'Incidencia enviada a Canal Puente. El dinero no se libera mientras se revisa.' : 'Paso guardado en tu expediente.' });
  }

  if (marketPath === 'order-test-pay') {
    const order = await orderForMe(input.orderId);
    if (!order || order.titular_id !== context.user.id) return json(404, { error: 'No se encuentra ese expediente.' });
    if (order.financial_status !== 'UNPAID' || order.status === 'CANCELADO')
      return json(409, { error: 'Esta solicitud ya no admite pago de prueba.' });
    if (order.payment_due_at && new Date(order.payment_due_at) <= new Date())
      return json(409, { error: 'La solicitud caducó sin pagar. El anuncio quedó libre.' });
    if (input.confirmTest !== 'PRUEBA SIN DINERO REAL')
      return json(400, { error: 'Confirma en llano: PRUEBA SIN DINERO REAL.' });
    if (context.env.CP_TEST_PAYMENTS !== 'on')
      return json(403, { error: 'La prueba canario está apagada en el servidor: solo se enciende expresamente.' });
    try { if (await cpConsumeLimit(db, `order-test-pay:${context.user.id}`, 10)) return cpLimitError(); }
    catch { return json(503, { error: 'No se pudo comprobar el límite de la prueba. Inténtalo en unos minutos.' }); }
    if (!approved) return json(403, { error: 'Tu cuenta debe estar aceptada por Administración.' });
    const parties = await db.prepare(`SELECT
        (SELECT is_canary AND approval_status='APPROVED' FROM profiles WHERE id=?) AS titular_ok,
        (SELECT is_canary AND approval_status='APPROVED' AND is_verified FROM profiles WHERE id=?) AS specialist_ok`)
      .bind(order.titular_id, order.specialist_id).first();
    if (!order.is_test || !parties?.titular_ok || !parties?.specialist_ok)
      return json(403, { error: 'Pago de prueba solo entre cuentas canario marcadas PRUEBA y aceptadas. Con cuentas reales no se usa: la custodia real todavía no está conectada.' });
    if (Number(order.total_cents) > 100)
      return json(409, { error: 'La prueba canario es de 1,00 € fijo y no cobrado. Este expediente no vale como prueba.' });
    if (order.test_paid_at) return json(409, { error: 'Este expediente canario ya usó su pago de prueba.' });
    const opened = await db.prepare(`UPDATE service_orders SET test_paid_at=now(),test_expires_at=now()+interval '24 hours',
      test_payment_reference='CANARIO-SIN-DINERO-REAL' WHERE id=? AND titular_id=? AND is_test AND total_cents<=100
      AND financial_status='UNPAID' AND status<>'CANCELADO' AND test_paid_at IS NULL AND payment_due_at>now()`)
      .bind(order.id, context.user.id).run();
    if (!opened.meta?.changes) return json(409, { error: 'Este expediente canario ya usó su prueba o cambió mientras lo abrías.' });
    await db.prepare(`INSERT INTO service_order_events(order_id,actor_id,event_type,from_status,to_status,note)
      VALUES(?,?,'ADMIN_NOTE',NULL,NULL,'PRUEBA CANARIO · NO ES UN PAGO · 1,00 € no cobrado. Sin dinero real; identidad protegida; espacio de prueba 24 horas solo en este expediente.')`)
      .bind(order.id, context.user.id).run();
    return json(200, { ok: true, message: 'PRUEBA CANARIO · NO ES UN PAGO · 1,00 € no cobrado. Sin dinero real, sin revelar identidad y espacio de prueba abierto 24 horas solo en este expediente.' });
  }
  if (marketPath === 'order-space') {
    const order = await orderForMe(input.orderId);
    if (!order) return json(404, { error: 'No se encuentra ese expediente.' });
    if (['SUSPENDED','REJECTED'].includes(me.approval_status)) return json(403, { error: 'Tu cuenta está bloqueada por Administración: el espacio compartido queda cortado. Solo puedes leer tus expedientes y cancelar solicitudes sin pagar.' });
    if (!spaceOpen(order)) return json(403, { error: 'Espacio compartido cerrado: sin pago retenido o de prueba no hay chat, citas ni documentos.' });
    // Paginación estable (tramo 2026-12-24): pageSize por defecto 100 (máx. 200)
    // y cursores opacos por colección. Sin cursores, misma forma de respuesta
    // de siempre más el bloque page: el cliente actual no se rompe.
    let pageSize = input.pageSize === undefined ? 100 : Number(input.pageSize);
    if (!Number.isFinite(pageSize)) return json(400, { error: 'Paginación no válida.' });
    pageSize = Math.min(200, Math.max(1, Math.floor(pageSize)));
    const cursorsIn = (input.cursors && typeof input.cursors === 'object') ? input.cursors : {};
    const curMsg = cpCursorDecode(cursorsIn.messages);
    const curDoc = cpCursorDecode(cursorsIn.documents);
    const curAppt = cpCursorDecode(cursorsIn.appointments);
    if (curMsg === undefined || curDoc === undefined || curAppt === undefined)
      return json(400, { error: 'Paginación no válida.' });
    const fetchPage = async (sqlAll, sqlCursor, cursor, binds) => {
      const rows = cursor
        ? (await db.prepare(sqlCursor).bind(order.id, ...binds(cursor), pageSize + 1).all()).results
        : (await db.prepare(sqlAll).bind(order.id, pageSize + 1).all()).results;
      return { rows: rows.slice(0, pageSize), hasMore: rows.length > pageSize };
    };
    const msgPage = await fetchPage(
      'SELECT id,author_role,body,is_test,created_at FROM order_messages WHERE order_id=? ORDER BY created_at DESC, id DESC LIMIT ?',
      'SELECT id,author_role,body,is_test,created_at FROM order_messages WHERE order_id=? AND (created_at, id) < (?, ?) ORDER BY created_at DESC, id DESC LIMIT ?',
      curMsg, c => [c.c, c.i]);
    const docPage = await fetchPage(
      'SELECT id,title,note,is_test,created_at FROM order_documents WHERE order_id=? ORDER BY created_at DESC, id DESC LIMIT ?',
      'SELECT id,title,note,is_test,created_at FROM order_documents WHERE order_id=? AND (created_at, id) < (?, ?) ORDER BY created_at DESC, id DESC LIMIT ?',
      curDoc, c => [c.c, c.i]);
    const apptPage = await fetchPage(
      'SELECT id,title,starts_at,place,is_test,created_at FROM order_appointments WHERE order_id=? ORDER BY starts_at ASC, id ASC LIMIT ?',
      'SELECT id,title,starts_at,place,is_test,created_at FROM order_appointments WHERE order_id=? AND (starts_at, id) > (?, ?) ORDER BY starts_at ASC, id ASC LIMIT ?',
      curAppt, c => [c.s, c.i]);
    // Mensajes y documentos vuelven en orden cronológico, como siempre.
    const msgRows = [...msgPage.rows].reverse();
    const docRows = [...docPage.rows].reverse();
    const safeMessages = msgRows.map(m => contactLeak(m.body) ? { ...m, body: 'Mensaje oculto por el chat vigilado: contenía datos de contacto o identidad.' } : m);
    // Citas y documentos también se re-filtran al leer (tramo 2026-12-24):
    // una fila insertada saltándose el servidor no puede colar contacto.
    const safeAppointments = apptPage.rows.map(a => ({ ...a,
      title: contactLeak(a.title) ? 'Cita oculta por el chat vigilado: contenía datos de contacto o identidad.' : a.title,
      place: contactLeak(a.place) ? 'Lugar oculto por el chat vigilado.' : a.place }));
    const safeDocuments = docRows.map(d => ({ ...d,
      title: contactLeak(d.title) ? 'Documento oculto por el chat vigilado: contenía datos de contacto o identidad.' : d.title,
      note: contactLeak(d.note) ? 'Nota oculta por el chat vigilado.' : d.note }));
    const lastOf = rows => rows[rows.length - 1];
    return json(200, { ok: true, isTest: !['HELD_IN_ESCROW','RELEASED'].includes(order.financial_status),
      messages: safeMessages, appointments: safeAppointments, documents: safeDocuments,
      page: { pageSize,
        hasMore: { messages: msgPage.hasMore, appointments: apptPage.hasMore, documents: docPage.hasMore },
        next: {
          messages: msgPage.hasMore && msgPage.rows.length ? cpCursorEncode({ c: lastOf(msgPage.rows).created_at, i: lastOf(msgPage.rows).id }) : null,
          documents: docPage.hasMore && docPage.rows.length ? cpCursorEncode({ c: lastOf(docPage.rows).created_at, i: lastOf(docPage.rows).id }) : null,
          appointments: apptPage.hasMore && apptPage.rows.length ? cpCursorEncode({ s: lastOf(apptPage.rows).starts_at, i: lastOf(apptPage.rows).id }) : null
        } } });
  }
  if (['order-message','order-appointment','order-document'].includes(marketPath)) {
    const order = await orderForMe(input.orderId);
    if (!order) return json(404, { error: 'No se encuentra ese expediente.' });
    if (['SUSPENDED','REJECTED'].includes(me.approval_status)) return json(403, { error: 'Tu cuenta está bloqueada por Administración: no puedes escribir en el espacio compartido.' });
    if (!spaceOpen(order)) return json(403, { error: 'Espacio compartido cerrado: sin pago retenido o de prueba no se puede escribir.' });
    const isTest = !['HELD_IN_ESCROW','RELEASED'].includes(order.financial_status);
    // Contador durable tras validar y antes de insertar (tramo 2026-12-24):
    // un mensaje rechazado por el chat vigilado no quema cuota; el válido sí.
    // Doble clave (por expediente y global por usuario) y techo absoluto por
    // expediente. Si el contador falla, no se escribe (503).
    const consumeWrite = async (perOrderKey, perOrderCap, globalKey, globalCap) => {
      try {
        if (await cpConsumeLimit(db, perOrderKey, perOrderCap)) return cpLimitError();
        if (await cpConsumeLimit(db, globalKey, globalCap)) return cpLimitError();
        return null;
      } catch { return json(503, { error: 'No se pudo comprobar el límite de escritura. Inténtalo en unos minutos.' }); }
    };
    const countOf = async table => Number((await db.prepare(`SELECT count(*) AS n FROM ${table} WHERE order_id=?`).bind(order.id).first())?.n || 0);
    // Fragmentación acumulada: el corpus del expediente (mensajes, citas y
    // documentos) se comprueba junto con la pieza nueva, sin separadores,
    // para que un teléfono partido en trozos no pase pieza a pieza.
    const corpusExpediente = async () => {
      const piezas = [];
      try {
        for (const r of (await db.prepare('SELECT body FROM order_messages WHERE order_id=? ORDER BY created_at DESC LIMIT 50').bind(order.id).all()).results) piezas.push(r.body);
        for (const r of (await db.prepare('SELECT title,place FROM order_appointments WHERE order_id=? ORDER BY created_at DESC LIMIT 50').bind(order.id).all()).results) piezas.push((r.title || '') + (r.place || ''));
        for (const r of (await db.prepare('SELECT title,note FROM order_documents WHERE order_id=? ORDER BY created_at DESC LIMIT 50').bind(order.id).all()).results) piezas.push((r.title || '') + (r.note || ''));
      } catch {}
      return piezas.join('');
    };
    const fugaAcumulada = async nuevo => contactLeak((await corpusExpediente()) + String(nuevo || ''));
    if (marketPath === 'order-message') {
      const body = String(input.body || '').trim().slice(0, 2000);
      if (!body) return json(400, { error: 'Escribe un mensaje.' });
      if (contactLeak(body) || await fugaAcumulada(body)) return json(400, { error: 'Chat vigilado: no compartas teléfono, correo, WhatsApp ni redes, ni partido en trozos. Todo queda dentro de Canal Puente.' });
      const limited = await consumeWrite(`order-msg:${context.user.id}:${order.id}`, 30, `order-msg-user:${context.user.id}`, 60);
      if (limited) return limited;
      if (await countOf('order_messages') >= 2000) return json(409, { error: 'Este expediente ya tiene el máximo de mensajes guardados.' });
      await db.prepare('INSERT INTO order_messages(order_id,author_id,author_role,body,is_test) VALUES(?,?,?,?,?)')
        .bind(order.id, context.user.id, me.role, body, isTest).run();
      return json(201, { ok: true, message: 'Mensaje guardado en este expediente.' });
    }
    if (marketPath === 'order-appointment') {
      const title = String(input.title || '').trim().slice(0, 160);
      const startsAt = new Date(input.startsAt || '');
      const place = String(input.place || '').trim().slice(0, 200);
      if (!title || Number.isNaN(startsAt.getTime())) return json(400, { error: 'Escribe título y fecha de la cita.' });
      if (contactLeak(title + ' ' + place) || await fugaAcumulada(title + place)) return json(400, { error: 'No pongas teléfono, correo ni redes en la cita, ni partido en trozos con otros mensajes del expediente.' });
      const limited = await consumeWrite(`order-appt:${context.user.id}:${order.id}`, 20, `order-write-user:${context.user.id}`, 40);
      if (limited) return limited;
      if (await countOf('order_appointments') >= 200) return json(409, { error: 'Este expediente ya tiene el máximo de citas guardadas.' });
      await db.prepare('INSERT INTO order_appointments(order_id,created_by,title,starts_at,place,is_test) VALUES(?,?,?,?,?,?)')
        .bind(order.id, context.user.id, title, startsAt.toISOString(), place, isTest).run();
      return json(201, { ok: true, message: 'Cita guardada en este expediente. Avisos al móvil todavía no están conectados.' });
    }
    const title = String(input.title || '').trim().slice(0, 160);
    const note = String(input.note || '').trim().slice(0, 1000);
    if (!title) return json(400, { error: 'Escribe el nombre del documento.' });
    if (contactLeak(title + ' ' + note) || await fugaAcumulada(title + note)) return json(400, { error: 'No pongas teléfono, correo ni redes en el documento, ni partido en trozos con otros mensajes del expediente.' });
    const limited = await consumeWrite(`order-doc:${context.user.id}:${order.id}`, 20, `order-write-user:${context.user.id}`, 40);
    if (limited) return limited;
    if (await countOf('order_documents') >= 200) return json(409, { error: 'Este expediente ya tiene el máximo de documentos guardados.' });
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
    if (input.action === 'pause' || input.action === 'reactivate') {
      try { if (await cpConsumeLimit(db, `listing-toggle:${context.user.id}`, 20)) return cpLimitError(); }
      catch { return json(503, { error: 'No se pudo comprobar el límite. Inténtalo en unos minutos.' }); }
    }
    if (input.action === 'pause') {
      if (item.status !== 'PUBLISHED') return json(409, { error: 'Solo se puede pausar un anuncio publicado.' });
      const done = await db.prepare(`UPDATE ${table} SET status='PAUSED',paused_by='OWNER',expired_at=NULL WHERE id=? AND ${ownerCol}=? AND status='PUBLISHED'`).bind(id, context.user.id).run();
      if (!done.meta?.changes) return json(409, { error: 'El anuncio cambió mientras lo pausabas. Vuelve a mirarlo.' });
      return json(200, { ok: true, message: 'Anuncio pausado por ti. Ya no sale ni recibe match. Solo tú puedes reactivarlo.' });
    }
    if (input.action === 'reactivate') {
      if (item.status !== 'PAUSED') return json(409, { error: 'Solo se puede reactivar un anuncio pausado o caducado.' });
      if (!approved || (kind === 'offer' && !me.is_verified)) return json(403, { error: 'Tu cuenta debe estar aceptada por Administración para reactivar.' });
      if (item.paused_by === 'ADMIN') return json(409, { error: 'Lo dio de baja Administración: solo Administración puede reactivarlo.' });
      if (!['OWNER','EXPIRY'].includes(item.paused_by || '') && !item.expired_at)
        return json(409, { error: 'No consta quién lo pausó. Debe revisarlo Administración antes de reactivar.' });
      if (contactLeak([item.sector,item.service_title,item.description,item.city,item.time_window,JSON.stringify(item.availability_slots||[])].join(' '))) { await db.prepare(`UPDATE ${table} SET status='PENDING_REVIEW',paused_by='',expires_at=NULL WHERE id=? AND ${ownerCol}=? AND status='PAUSED'`).bind(id, context.user.id).run(); return json(409, { error: 'Tu anuncio llevaba datos de contacto: ha vuelto a revisión de Administración y no sale hasta que lo acepte.' }); }
      if (kind === 'request' && !item.share_with_verified)
        return json(409, { error: 'No consta tu autorización expresa para compartir esta demanda con especialistas aceptados. Edítala y marca la autorización al enviarla a revisión: nunca la activamos por ti.' });
      const done = await db.prepare(`UPDATE ${table} SET status='PUBLISHED',paused_by='',published_at=now(),expires_at=now()+interval '24 hours',expired_at=NULL WHERE id=? AND ${ownerCol}=? AND status='PAUSED' AND paused_by IN ('OWNER','EXPIRY')`).bind(id, context.user.id).run();
      if (!done.meta?.changes) return json(409, { error: 'El anuncio cambió o lo dio de baja Administración. Edítalo para enviarlo a revisión.' });
      return json(200, { ok: true, message: 'Anuncio reactivado sin reescribirlo. Caduca en 24 horas.' });
    }
    if (input.action === 'edit') {
      if (['MATCHED','CANCELLED'].includes(item.status)) return json(409, { error: 'Un anuncio con match no se edita desde aquí.' });
      const title = String(input.title || '').trim().slice(0, 120);
      const description = String(input.description || '').trim().slice(0, 1600);
      const city = String(input.city || '').trim().slice(0, 120);
      const price = Math.round(Number(input.price) * 100);
      if (title.length < 8 || !description || !city || !(price > 0)) return json(400, { error: 'Completa título, descripción, ciudad y precio cerrado.' });
      if (contactLeak(title + ' ' + description + ' ' + city)) return json(400, { error: 'No pongas teléfono, correo, WhatsApp ni redes en el anuncio.' });
      try { if (await cpConsumeLimit(db, `listing-edit:${context.user.id}:${id}`, 20)) return cpLimitError(); }
      catch { return json(503, { error: 'No se pudo comprobar el límite de escritura. Inténtalo en unos minutos.' }); }
      const done = await db.prepare(`UPDATE ${table} SET service_title=?,description=?,city=?,${priceCol}=?,
        status='PENDING_REVIEW',paused_by='',expires_at=NULL,expired_at=NULL WHERE id=? AND ${ownerCol}=? AND status=?`)
        .bind(title, description, city, price, id, context.user.id, item.status).run();
      if (!done.meta?.changes) return json(409, { error: 'El anuncio cambió mientras lo editabas. Vuelve a mirarlo antes de enviarlo a revisión.' });
      return json(200, { ok: true, message: 'Anuncio editado y enviado otra vez a revisión de Administración.' });
    }
    return json(400, { error: 'Acción no válida.' });
  }

  if (marketPath === 'application-resubmit') {
    // Reenvío tras denegación: REJECTED -> PENDING con aviso en Solicitudes, sin duplicar.
    if (me.role === 'ADMIN') return json(403, { error: 'La cuenta de Administración no se reenvía.' });
    if (me.approval_status === 'SUSPENDED') return json(409, { error: 'Tu cuenta está bloqueada por Administración. No se puede reenviar sola: espera su decisión.' });
    if (me.approval_status === 'APPROVED') return json(409, { error: 'Tu cuenta ya está aceptada. No hace falta reenviar.' });
    const wasRejected = me.approval_status === 'REJECTED';
    const prevReason = String(me.review_note || '').slice(0, 1500);
    const expiry = String(input.identityExpiry || '').trim();
    if (expiry && !/^\d{4}-\d{2}-\d{2}$/.test(expiry)) return json(400, { error: 'La caducidad del documento no es una fecha válida.' });
    if (expiry && new Date(expiry + 'T23:59:59') <= new Date()) return json(400, { error: 'Tu documento está caducado: renueva el documento antes de reenviar.' });
    try { if (await cpConsumeLimit(db, `resubmit:${context.user.id}`, 10)) return cpLimitError(); }
    catch { return json(503, { error: 'No se pudo comprobar el límite de escritura. Inténtalo en unos minutos.' }); }
    const statements = [
      db.prepare(`UPDATE profiles SET approval_status='PENDING', is_verified=false,
        identity_expiry=COALESCE(?::date, identity_expiry),
        profile_data = profile_data || jsonb_build_object('reenvioTrasDenegacion', ?::boolean,
          'reenviadoEl', to_char(now(),'YYYY-MM-DD"T"HH24:MI:SS"Z"'), 'motivoDenegacionAnterior', ?::text),
        updated_at=CURRENT_TIMESTAMP WHERE id=? AND approval_status IN ('REJECTED','PENDING')`)
        .bind(expiry || null, wasRejected, prevReason, context.user.id)
    ];
    // Anuncio inicial del Titular: reutilizar el mismo, nunca duplicar.
    if (me.role === 'TITULAR' && input.request && typeof input.request === 'object') {
      const rq = input.request;
      const sector = String(rq.sector || '').trim().slice(0, 60);
      const title = String(rq.title || '').trim().slice(0, 120);
      const description = String(rq.description || '').trim().slice(0, 1600);
      const city = String(rq.city || '').trim().slice(0, 120) || 'Pendiente de concretar';
      const budget = Math.round(Number(rq.budgetCents) || 0);
      const urgency = rq.urgency === 'SCHEDULED' ? 'SCHEDULED' : 'UNDER_24H';
      const scheduled = urgency === 'SCHEDULED' && rq.scheduledFor ? new Date(rq.scheduledFor) : null;
      if (!sector || !description) return json(400, { error: 'Completa el servicio que buscas para reenviar.' });
      if (!(budget >= 100)) return json(400, { error: 'Escribe tu presupuesto máximo cerrado para que Administración pueda revisar tu anuncio.' });
      if (rq.share !== true) return json(400, { error: 'Autoriza compartir tu descripción, sin tu identidad, con especialistas aceptados por Administración.' });
      if (urgency === 'SCHEDULED' && (!scheduled || Number.isNaN(scheduled.getTime()) || scheduled <= new Date()))
        return json(400, { error: 'Elige una fecha y hora futura para tu servicio programado.' });
      if (contactLeak(title + ' ' + description + ' ' + city))
        return json(400, { error: 'No pongas teléfono, correo, WhatsApp ni redes en el anuncio.' });
      const existing = await db.prepare(`SELECT id FROM service_requests WHERE titular_id=?
        AND status IN ('DRAFT','PENDING_REVIEW','REJECTED') ORDER BY updated_at DESC LIMIT 1`).bind(context.user.id).first();
      if (existing) statements.push(db.prepare(`UPDATE service_requests SET sector=?,service_title=?,description=?,urgency=?,
        scheduled_for=?,city=?,budget_cents=?,share_with_verified=true,status='PENDING_REVIEW',paused_by='',
        expires_at=NULL,expired_at=NULL,admin_review_note='',updated_at=CURRENT_TIMESTAMP WHERE id=? AND titular_id=?`)
        .bind(sector, title || sector, description, urgency, scheduled ? scheduled.toISOString() : null, city, budget, existing.id, context.user.id));
      else statements.push(db.prepare(`INSERT INTO service_requests(titular_id,sector,service_title,description,urgency,scheduled_for,
        time_window,city,budget_cents,share_with_verified,status) VALUES(?,?,?,?,?,?,'flexible',?,?,true,'PENDING_REVIEW')`)
        .bind(context.user.id, sector, title || sector, description, urgency, scheduled ? scheduled.toISOString() : null, city, budget));
    }
    if (wasRejected) statements.push(db.prepare(`INSERT INTO admin_decisions(profile_id,actor_id,from_status,to_status,reason,kind,target_id)
      VALUES(?,?,'REJECTED','PENDING',?,'resubmit',?)`).bind(context.user.id, context.user.id, prevReason, context.user.id));
    await db.batch(statements);
    return json(200, { ok: true, resubmitted: wasRejected,
      message: wasRejected ? 'Solicitud reenviada. Vuelve a estar pendiente en Administración, con aviso. No se ha duplicado tu anuncio ni tus documentos.'
                           : 'Solicitud enviada a Administración: pendiente de revisión.' });
  }
  if (marketPath === 'admin/decision' || marketPath === 'admin/doc-url') {
    // Decisiones sensibles: sesión de administradora Y código de fundadora en servidor.
    if (!context.admin) return json(403, { error: 'Solo la administradora puede decidir.' });
    if (!await adminUnlocked(context.request, context.env)) return json(423, { error: 'Introduce tu código de fundadora en tu puerta de acceso. Nunca lo pongas por chat.' });
    if (marketPath === 'admin/doc-url') {
      try { if (await cpConsumeLimit(db, `admin-doc-url:${context.user.id}`, 30)) return cpLimitError(); }
      catch { return json(503, { error: 'No se pudo comprobar el límite. Inténtalo en unos minutos.' }); }
      const bucket = String(input.bucket || ''), path = String(input.path || '');
      if (!['cp-identity-documents','scp-specialist-documents'].includes(bucket) || !/^[0-9a-f-]{36}\/[A-Za-z0-9._-]+$/i.test(path))
        return json(400, { error: 'Documento no válido.' });
      const base = String(context.env.SUPABASE_URL || '').replace(/\/$/, '');
      const service = String(context.env.SUPABASE_SERVICE_ROLE_KEY || '');
      if (!base || !service) return json(503, { error: 'Almacén privado no disponible ahora.' });
      const headers = { apikey: service, 'Content-Type': 'application/json' };
      if (!service.startsWith('sb_secret_')) headers.Authorization = 'Bearer ' + service;
      const r = await fetch(base + '/storage/v1/object/sign/' + bucket + '/' + path.split('/').map(encodeURIComponent).join('/'),
        { method: 'POST', headers, body: JSON.stringify({ expiresIn: 120 }), cache: 'no-store' });
      const d = await r.json().catch(() => ({}));
      if (!r.ok || !d.signedURL) return json(502, { error: 'No se pudo abrir el archivo privado.' });
      return json(200, { ok: true, url: base + '/storage/v1' + d.signedURL });
    }
    const kind = String(input.kind || ''), id = String(input.id || '');
    const status = String(input.status || ''), reason = String(input.reason || '').trim().slice(0, 1500);
    if (!/^[0-9a-f-]{36}$/i.test(id)) return json(400, { error: 'Decisión no válida.' });
    const audit = (profileId, fromStatus, toStatus) => db.prepare(
      `INSERT INTO admin_decisions(profile_id,actor_id,from_status,to_status,reason,kind,target_id) VALUES(?,?,?,?,?,?,?)`)
      .bind(profileId, context.user.id, fromStatus, toStatus, reason, kind, id);
    if (kind === 'profile') {
      if (!['APPROVED','REJECTED','SUSPENDED'].includes(status)) return json(400, { error: 'Estado no permitido.' });
      if (['REJECTED','SUSPENDED'].includes(status) && !reason) return json(400, { error: 'Escribe el motivo: queda registrado y llega a la persona.' });
      const target = await db.prepare('SELECT * FROM profiles WHERE id=?').bind(id).first();
      if (!target) return json(404, { error: 'Esa persona no existe.' });
      if (target.role === 'ADMIN') return json(409, { error: 'La cuenta de Administración no se decide desde aquí.' });
      if (status === 'APPROVED') {
        // Documentos exigidos también en servidor, con objeto real en el almacén privado.
        const idDocs = (await db.prepare(`SELECT d.document_kind FROM identity_documents d
          JOIN storage.objects o ON o.bucket_id='cp-identity-documents' AND o.name=d.object_path
          WHERE d.profile_id=?`).bind(id).all()).results.map(r => r.document_kind);
        const falta = { identity_front: 'el anverso del documento', identity_back: 'el reverso del documento', selfie: 'el selfie en directo' };
        for (const k of Object.keys(falta)) if (!idDocs.includes(k))
          return json(409, { error: 'Falta ' + falta[k] + ': no se puede dar de alta todavía. Pídeselo a la persona y espera su reenvío.' });
        if (target.identity_expiry && new Date(target.identity_expiry) <= new Date())
          return json(409, { error: 'El documento consta caducado: no se puede dar de alta hasta renovarlo.' });
        if (target.role === 'ESPECIALISTA') {
          const docs = (await db.prepare(`SELECT d.document_kind FROM specialist_documents d
            JOIN storage.objects o ON o.bucket_id='scp-specialist-documents' AND o.name=d.object_path
            WHERE d.specialist_id=?`).bind(id).all()).results.map(r => r.document_kind);
          const faltaEsp = { qualification: 'la titulación', authorization: 'la autorización o justificante', insurance: 'el seguro profesional' };
          for (const k of Object.keys(faltaEsp)) if (!docs.includes(k))
            return json(409, { error: 'Falta ' + faltaEsp[k] + ': no se puede dar de alta todavía.' });
          if (target.requires_license && !docs.includes('license'))
            return json(409, { error: 'Falta la licencia exigida: no se puede dar de alta todavía.' });
          if ((target.registration_required || target.sector === 'sanidad') &&
              (String(target.college || '').trim().length < 3 || !/^[A-Za-z0-9/-]{3,30}$/.test(String(target.college_number || '').trim())))
            return json(409, { error: 'Falta la colegiación completa (colegio y número): no se puede dar de alta todavía.' });
        }
      }
      const verified = status === 'APPROVED' && target.role === 'ESPECIALISTA';
      const done = await db.prepare(`UPDATE profiles SET approval_status=?,is_verified=?,
        review_note=CASE WHEN ?='APPROVED' THEN '' ELSE ? END,updated_at=CURRENT_TIMESTAMP
        WHERE id=? AND approval_status=?`)
        .bind(status, verified, status, reason, id, target.approval_status).run();
      if (!done.meta?.changes) return json(409, { error: 'La persona cambió mientras decidías. Vuelve a mirarla.' });
      await audit(id, target.approval_status, status).run();
      return json(200, { ok: true, status, message: status === 'APPROVED' ? 'Alta aprobada con documentos comprobados en servidor.' :
        status === 'SUSPENDED' ? 'Cuenta bloqueada con motivo registrado.' : 'Denegada con motivo registrado. Puede corregir y reenviar.' });
    }
    if (kind === 'offer') {
      if (!['PUBLISHED','REJECTED','PAUSED'].includes(status)) return json(400, { error: 'Estado de oferta no permitido.' });
      if (status === 'REJECTED' && !reason) return json(400, { error: 'Escribe el motivo del rechazo.' });
      const offer = await db.prepare('SELECT * FROM specialist_offers WHERE id=?').bind(id).first();
      if (!offer) return json(404, { error: 'Esa oferta no existe.' });
      if (status === 'PUBLISHED') {
        if (offer.status === 'PAUSED' && offer.paused_by === 'OWNER') return json(409, { error: 'La pausó su dueño: solo el dueño puede reactivarla.' });
        if (!['PENDING_REVIEW','DRAFT','PAUSED'].includes(offer.status)) return json(409, { error: 'Ese cambio no toca desde el estado actual.' });
        const owner = await db.prepare("SELECT approval_status,is_verified FROM profiles WHERE id=?").bind(offer.specialist_id).first();
        if (!owner || owner.approval_status !== 'APPROVED' || !owner.is_verified)
          return json(409, { error: 'El especialista debe estar aceptado por Administración.' });
        if (contactLeak([offer.sector,offer.service_title,offer.description,offer.city,offer.service_area,offer.public_name,offer.qualifications_summary,offer.time_window,JSON.stringify(offer.availability_slots||[])].join(' ')))
          return json(409, { error: 'La oferta lleva teléfono, correo o redes: identidad protegida hasta el pago.' });
      }
      if (status === 'PAUSED' && offer.status !== 'PUBLISHED') return json(409, { error: 'Solo se puede dar de baja una oferta publicada.' });
      const done = await db.prepare(`UPDATE specialist_offers SET status=?,
        paused_by=CASE WHEN ?='PAUSED' THEN 'ADMIN' WHEN ?='PUBLISHED' THEN '' ELSE paused_by END,
        published_at=CASE WHEN ?='PUBLISHED' THEN now() ELSE published_at END,
        expires_at=CASE WHEN ?='PUBLISHED' THEN now()+interval '24 hours' ELSE expires_at END,
        expired_at=CASE WHEN ?='PUBLISHED' THEN NULL ELSE expired_at END,
        admin_review_note=?,updated_at=CURRENT_TIMESTAMP WHERE id=? AND status=?`)
        .bind(status, status, status, status, status, status, reason, id, offer.status).run();
      if (!done.meta?.changes) return json(409, { error: 'La oferta cambió mientras decidías. Vuelve a mirarla.' });
      await audit(offer.specialist_id, null, null).run();
      return json(200, { ok: true, status, message: 'Decisión de oferta guardada.' });
    }
    if (kind === 'order') {
      const order = await db.prepare('SELECT * FROM service_orders WHERE id=?').bind(id).first();
      if (!order) return json(404, { error: 'Ese expediente no existe.' });
      if (!/^[A-Z_]{3,20}$/.test(status)) return json(400, { error: 'Estado no válido.' });
      try { if (await cpConsumeLimit(db, `admin-order:${context.user.id}`, 30)) return cpLimitError(); }
      catch { return json(503, { error: 'No se pudo comprobar el límite de decisiones. Inténtalo en unos minutos.' }); }
      const transicionesAdmin = { VISTO:['INCIDENCIA','CANCELADO'], ACEPTADO:['EN_CURSO','INCIDENCIA','CANCELADO'],
        EN_CURSO:['ENTREGADO','INCIDENCIA','CANCELADO'], ENTREGADO:['CONFORMIDAD_OK','INCIDENCIA'],
        CONFORMIDAD_OK:['INCIDENCIA'], INCIDENCIA:['VISTO','ACEPTADO','EN_CURSO','ENTREGADO','CANCELADO'], CANCELADO:[] };
      if (!(transicionesAdmin[order.status] || []).includes(status))
        return json(409, { error: 'Ese cambio no toca desde el estado actual del expediente (de un expediente cancelado no se sale).' });
      if (order.financial_status === 'UNPAID' && !['VISTO','INCIDENCIA','CANCELADO'].includes(status))
        return json(409, { error: 'Sin pago real retenido no se marca aceptado, en curso, entregado ni conformidad. La prueba canario no es un pago.' });
      if (contactLeak(reason))
        return json(400, { error: 'No pongas teléfono, correo ni redes en la incidencia: identidad protegida hasta el pago.' });
      const done = await db.prepare(`UPDATE service_orders SET status=?,
        cancelled_at=CASE WHEN ?='CANCELADO' THEN now() ELSE cancelled_at END,updated_at=CURRENT_TIMESTAMP
        WHERE id=? AND status=?`).bind(status, status, id, order.status).run();
      if (!done.meta?.changes) return json(409, { error: 'El expediente cambió mientras decidías. Vuelve a mirarlo.' });
      await db.prepare(`INSERT INTO service_order_events(order_id,actor_id,event_type,from_status,to_status,note)
        VALUES(?,?,'STATUS_CHANGED',?,?,?)`).bind(id, context.user.id, order.status, status, reason).run();
      await audit(order.titular_id, null, null).run();
      return json(200, { ok: true, status, message: 'Estado del expediente guardado.' });
    }
    return json(400, { error: 'Tipo de decisión no válido.' });
  }
  if (marketPath === 'admin/data') {
    if (!context.admin) return json(403, { error: 'Solo la administradora puede ver estos datos.' });
    if (!await adminUnlocked(context.request, context.env)) return json(423, { error: 'Introduce tu código de fundadora en tu puerta de acceso.' });
    // Lectura pesada: contador durable por administradora (la pantalla refresca
    // sola cada 30 s; el tope deja margen de sobra y frena un bucle sin fin).
    try { if (await cpConsumeLimit(db, `admin-data:${context.user.id}`, 120)) return cpLimitError(); }
    catch { return json(503, { error: 'No se pudo comprobar el límite de lecturas. Inténtalo en unos minutos.' }); }
    const page = Math.min(20, Math.max(0, parseInt(new URL(context.request.url).searchParams.get('page') || '0', 10) || 0));
    const offset = page * 500;
    const all = async sql => (await db.prepare(sql).bind(offset).all()).results;
    const count = async table => Number((await db.prepare(`SELECT count(*)::int AS n FROM ${table}`).first())?.n || 0);
    const [profiles, offers, requests, orders, specialistDocs, identityDocs, reviews, events] = await Promise.all([
      // Solo las columnas que la pantalla de Administración pinta de verdad
      // (fuera número de documento, referencias de pago, notas internas de
      // revisión y demás campos que la pantalla no usa).
      all('SELECT id,email,role,approval_status,is_canary,display_name,phone,profession,business_name,legal_name,tax_id,sector,profile_data,review_note,created_at,updated_at FROM profiles ORDER BY (approval_status=\'PENDING\') DESC, coalesce(updated_at,created_at) DESC, id DESC LIMIT 501 OFFSET ?'),
      all("SELECT o.id,o.sector,o.service_title,o.public_name,o.qualifications_summary,o.city,o.fixed_fee_cents,o.description,o.status,o.paused_by,p.is_canary AS owner_canary FROM specialist_offers o JOIN profiles p ON p.id=o.specialist_id ORDER BY (o.status='PENDING_REVIEW') DESC, o.created_at DESC, o.id DESC LIMIT 501 OFFSET ?"),
      all("SELECT r.id,r.sector,r.service_title,r.description,r.city,r.budget_cents,r.status,r.paused_by,p.is_canary AS owner_canary FROM service_requests r JOIN profiles p ON p.id=r.titular_id ORDER BY (r.status IN ('DRAFT','PENDING_REVIEW')) DESC, r.created_at DESC, r.id DESC LIMIT 501 OFFSET ?"),
      all(`SELECT o.id,o.service_title,o.status,o.financial_status,o.total_cents,o.is_test,
             coalesce(nullif(t.display_name,''), trim(t.first_name || ' ' || t.last_name)) AS titular_display_name,
             coalesce(nullif(s.business_name,''), nullif(s.display_name,''), trim(s.first_name || ' ' || s.last_name)) AS specialist_display_name
           FROM service_orders o JOIN profiles t ON t.id=o.titular_id JOIN profiles s ON s.id=o.specialist_id
           ORDER BY (o.status='INCIDENCIA') DESC, (o.financial_status='UNPAID' AND o.status<>'CANCELADO') DESC, o.created_at DESC, o.id DESC LIMIT 501 OFFSET ?`),
      all('SELECT specialist_id,document_kind,file_name,object_path FROM specialist_documents ORDER BY created_at DESC, id DESC LIMIT 501 OFFSET ?'),
      all('SELECT profile_id AS specialist_id,document_kind,file_name,object_path FROM identity_documents ORDER BY created_at DESC, id DESC LIMIT 501 OFFSET ?'),
      all('SELECT rating,private_note,created_at FROM specialist_reviews ORDER BY created_at DESC, id DESC LIMIT 501 OFFSET ?'),
      all('SELECT order_id,event_type,note,created_at FROM service_order_events ORDER BY created_at DESC, id DESC LIMIT 1001 OFFSET ?')
    ]);
    const truncated = { profiles: profiles.length > 500, offers: offers.length > 500, requests: requests.length > 500,
      orders: orders.length > 500, specialistDocs: specialistDocs.length > 500, identityDocs: identityDocs.length > 500,
      reviews: reviews.length > 500, events: events.length > 1000 };
    const totals = page === 0 ? { profiles: await count('profiles'), offers: await count('specialist_offers'),
      requests: await count('service_requests'), orders: await count('service_orders') } : null;
    const docs = [
      ...specialistDocs.slice(0,500).map(d => ({ ...d, bucket: 'scp-specialist-documents' })),
      ...identityDocs.slice(0,500).map(d => ({ ...d, bucket: 'cp-identity-documents' }))
    ];
    // La ficha viaja sin la identidad en crudo: fuera número de documento,
    // huella y claves internas (la pantalla tampoco las pinta).
    const perfilesSeguros = profiles.slice(0,500).map(p => {
      if (!p.profile_data || typeof p.profile_data !== 'object') return p;
      const limpio = {};
      for (const [k, v] of Object.entries(p.profile_data)) {
        if (k.startsWith('cp') || ['identityNumber','identity_number','cpDocumentoId','documentoId','identidadHuella','reenviadoEl'].includes(k)) continue;
        if (typeof v === 'string' && v.startsWith('sha256:')) continue;
        limpio[k] = v;
      }
      return { ...p, profile_data: limpio };
    });
    return json(200, { page, truncated, totals, profiles: perfilesSeguros, offers: offers.slice(0,500),
      requests: requests.slice(0,500), orders: orders.slice(0,500), docs, reviews: reviews.slice(0,500), events: events.slice(0,1000) });
  }
  return json(404, { error: 'Ruta no disponible.' });
}
