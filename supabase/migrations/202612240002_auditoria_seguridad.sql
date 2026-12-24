-- Canal Puente · auditoría 2026-12-24: identidad protegida también por detrás,
-- documentos del registro a Administración, cero comisiones y sin publicar sin Aina.
-- La API segura aplica esto en vivo de forma idempotente (api/_cp-security.js);
-- este archivo es el registro permanente de la misma migración.

alter table public.service_requests add column if not exists admin_review_note text not null default '';

create table if not exists public.identity_documents (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles(id) on delete cascade,
  document_kind text not null check (document_kind in ('identity_front','identity_back','selfie')),
  object_path text not null unique,
  file_name text not null default '',
  mime_type text not null default '',
  size_bytes bigint not null check (size_bytes between 1 and 8388608),
  created_at timestamptz not null default now()
);
alter table public.identity_documents enable row level security;
drop policy if exists identity_documents_insert_own on public.identity_documents;
create policy identity_documents_insert_own on public.identity_documents for insert to authenticated
  with check (profile_id = (select auth.uid()));
drop policy if exists identity_documents_read_own_or_admin on public.identity_documents;
create policy identity_documents_read_own_or_admin on public.identity_documents for select to authenticated
  using (profile_id = (select auth.uid()) or (select public.is_scp_admin()));
revoke all on public.identity_documents from anon, authenticated;
grant select, insert on public.identity_documents to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('cp-identity-documents','cp-identity-documents',false,8388608,
        array['image/jpeg','image/png','image/webp','application/pdf'])
on conflict (id) do update set public=false, file_size_limit=8388608,
  allowed_mime_types=array['image/jpeg','image/png','image/webp','application/pdf'];
drop policy if exists cp_identity_docs_insert_own on storage.objects;
create policy cp_identity_docs_insert_own on storage.objects for insert to authenticated
  with check (bucket_id='cp-identity-documents' and (storage.foldername(name))[1]=(select auth.uid())::text);
drop policy if exists cp_identity_docs_read_own_or_admin on storage.objects;
create policy cp_identity_docs_read_own_or_admin on storage.objects for select to authenticated
  using (bucket_id='cp-identity-documents'
    and ((storage.foldername(name))[1]=(select auth.uid())::text or (select public.is_scp_admin())));

-- Ofertas y demandas: solo dueño o Administración. Perfiles sugeridos y
-- demandas compartidas salen por rutas seguras sin identidad.
drop policy if exists offers_read_public_verified_owner_or_admin on public.specialist_offers;
drop policy if exists offers_read_owner_or_admin on public.specialist_offers;
create policy offers_read_owner_or_admin on public.specialist_offers for select to authenticated
  using (specialist_id=(select auth.uid()) or (select public.is_scp_admin()));
drop policy if exists requests_read_own_shared_or_admin on public.service_requests;
drop policy if exists requests_read_own_or_admin on public.service_requests;
create policy requests_read_own_or_admin on public.service_requests for select to authenticated
  using (titular_id=(select auth.uid()) or (select public.is_scp_admin()));
drop policy if exists orders_read_participants_or_admin on public.service_orders;
drop policy if exists orders_read_admin on public.service_orders;
create policy orders_read_admin on public.service_orders for select to authenticated
  using ((select public.is_scp_admin()));

-- Nadie publica saltándose Administración.
drop policy if exists requests_insert_titular on public.service_requests;
create policy requests_insert_titular on public.service_requests for insert to authenticated
  with check (titular_id=(select auth.uid())
    and exists (select 1 from public.profiles p where p.id=(select auth.uid()) and p.role='TITULAR'::public.scp_user_role)
    and status in ('DRAFT'::public.scp_listing_status,'PENDING_REVIEW'::public.scp_listing_status));

-- DNI nunca en texto plano.
update public.profiles set identity_number=''
  where identity_number<>'' and identity_number not like 'sha256:%';
update public.profiles set profile_data = profile_data - 'identityNumber' - 'cpDocumentoId' - 'documentoId'
  where profile_data ?| array['identityNumber','cpDocumentoId','documentoId'];
revoke update on public.profiles from authenticated;
grant update (display_name, first_name, last_name, phone, contact_preference, identity_type,
  address, profession, college, college_number, registration_required,
  business_name, legal_name, tax_id, business_address, business_activity, sector,
  license_number, requires_license, profile_data) on public.profiles to authenticated;

-- Nombres fuera del expediente hasta pago retenido; cero comisiones.
update public.service_orders set titular_display_name='', specialist_display_name=''
  where financial_status='UNPAID'::public.scp_financial_status
    and (titular_display_name<>'' or specialist_display_name<>'');
update public.scp_publication_fee_rules set amount_cents=0, active=0 where amount_cents<>0 or active<>0;
do $$ declare c record; begin
  for c in select conname from pg_constraint
    where conrelid='public.scp_marketplace_cases'::regclass and contype='c'
      and pg_get_constraintdef(oid) ilike '%scp_fee_cents > 0%'
  loop execute 'alter table public.scp_marketplace_cases drop constraint ' || quote_ident(c.conname); end loop;
  if not exists (select 1 from pg_constraint where conrelid='public.scp_marketplace_cases'::regclass
    and conname='scp_marketplace_cases_fee_zero_check') then
    alter table public.scp_marketplace_cases
      add constraint scp_marketplace_cases_fee_zero_check check (scp_fee_cents = 0);
  end if;
end $$;
update public.scp_marketplace_cases set scp_fee_cents=0, specialist_price_cents=total_price_cents
  where scp_fee_cents<>0;
