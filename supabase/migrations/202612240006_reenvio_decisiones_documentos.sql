-- Canal Puente 2026-12-24 · reenvío tras denegación, decisiones con código de
-- fundadora y documentos exigidos en servidor. Espejo del DDL idempotente de
-- api/_cp-security.js (que se aplica en vivo en la primera ruta segura).

alter table public.profiles add column if not exists identity_expiry date;
alter table public.admin_decisions add column if not exists kind text not null default 'profile';
alter table public.admin_decisions add column if not exists target_id uuid;
alter table public.admin_decisions alter column to_status drop not null;

-- Reenvío sin duplicar: un documento por tipo y persona (se conserva el más reciente).
delete from public.identity_documents d using public.identity_documents e
 where d.profile_id=e.profile_id and d.document_kind=e.document_kind
   and (d.created_at<e.created_at or (d.created_at=e.created_at and d.id<e.id));
create unique index if not exists identity_documents_profile_kind_idx
  on public.identity_documents(profile_id,document_kind);
delete from public.specialist_documents d using public.specialist_documents e
 where d.specialist_id=e.specialist_id and d.document_kind=e.document_kind
   and (d.created_at<e.created_at or (d.created_at=e.created_at and d.id<e.id));
create unique index if not exists specialist_documents_owner_kind_idx
  on public.specialist_documents(specialist_id,document_kind);

-- Metadatos solo si el objeto existe en su carpeta y el tipo encaja.
drop policy if exists identity_documents_insert_own on public.identity_documents;
create policy identity_documents_insert_own on public.identity_documents for insert to authenticated
 with check (profile_id=(select auth.uid()) and split_part(object_path,'/',1)=(select auth.uid())::text
   and mime_type in ('image/jpeg','image/png','image/webp','application/pdf')
   and exists (select 1 from storage.objects o where o.bucket_id='cp-identity-documents' and o.name=object_path));
drop policy if exists identity_documents_update_own on public.identity_documents;
create policy identity_documents_update_own on public.identity_documents for update to authenticated
 using (profile_id=(select auth.uid()))
 with check (profile_id=(select auth.uid()) and split_part(object_path,'/',1)=(select auth.uid())::text
   and mime_type in ('image/jpeg','image/png','image/webp','application/pdf')
   and exists (select 1 from storage.objects o where o.bucket_id='cp-identity-documents' and o.name=object_path));
grant update on public.identity_documents to authenticated;

drop policy if exists documents_insert_verified_identity on public.specialist_documents;
create policy documents_insert_verified_identity on public.specialist_documents for insert to authenticated
 with check (specialist_id=(select auth.uid()) and split_part(object_path,'/',1)=(select auth.uid())::text
   and mime_type='application/pdf'
   and exists (select 1 from storage.objects o where o.bucket_id='scp-specialist-documents' and o.name=object_path));
drop policy if exists documents_update_own on public.specialist_documents;
create policy documents_update_own on public.specialist_documents for update to authenticated
 using (specialist_id=(select auth.uid()))
 with check (specialist_id=(select auth.uid()) and split_part(object_path,'/',1)=(select auth.uid())::text
   and mime_type='application/pdf'
   and exists (select 1 from storage.objects o where o.bucket_id='scp-specialist-documents' and o.name=object_path));
grant update on public.specialist_documents to authenticated;

-- Reemplazo del propio documento sin duplicar (upsert en Storage).
drop policy if exists cp_identity_docs_update_own on storage.objects;
create policy cp_identity_docs_update_own on storage.objects for update to authenticated
 using (bucket_id='cp-identity-documents' and (storage.foldername(name))[1]=(select auth.uid())::text)
 with check (bucket_id='cp-identity-documents' and (storage.foldername(name))[1]=(select auth.uid())::text);
drop policy if exists cp_specialist_docs_update_own on storage.objects;
create policy cp_specialist_docs_update_own on storage.objects for update to authenticated
 using (bucket_id='scp-specialist-documents' and (storage.foldername(name))[1]=(select auth.uid())::text)
 with check (bucket_id='scp-specialist-documents' and (storage.foldername(name))[1]=(select auth.uid())::text);

-- Incidencia antes del pago: la nota no la lee la otra parte.
drop policy if exists events_read_participants_or_admin on public.service_order_events;
create policy events_read_participants_or_admin on public.service_order_events for select to authenticated
 using ((select public.is_scp_admin()) or (event_type <> 'ADMIN_NOTE' and exists (
   select 1 from public.service_orders o where o.id = order_id and
   (o.titular_id = (select auth.uid()) or o.specialist_id = (select auth.uid()))
   and (o.financial_status in ('HELD_IN_ESCROW','RELEASED')
        or to_status is distinct from 'INCIDENCIA'::public.scp_order_status))));

-- Decisiones sensibles solo por ruta segura con código de fundadora:
-- las RPC de administración dejan de ser ejecutables desde el navegador.
do $$ begin
  if to_regprocedure('public.admin_review_profile(uuid,public.scp_profile_status,boolean,text)') is not null then
    execute 'revoke execute on function public.admin_review_profile(uuid,public.scp_profile_status,boolean,text) from authenticated';
    execute 'grant execute on function public.admin_review_profile(uuid,public.scp_profile_status,boolean,text) to service_role';
  end if;
  if to_regprocedure('public.admin_review_offer(uuid,public.scp_listing_status,text)') is not null then
    execute 'revoke execute on function public.admin_review_offer(uuid,public.scp_listing_status,text) from authenticated';
    execute 'grant execute on function public.admin_review_offer(uuid,public.scp_listing_status,text) to service_role';
  end if;
  if to_regprocedure('public.admin_set_order_status(uuid,public.scp_order_status,text)') is not null then
    execute 'revoke execute on function public.admin_set_order_status(uuid,public.scp_order_status,text) from authenticated';
    execute 'grant execute on function public.admin_set_order_status(uuid,public.scp_order_status,text) to service_role';
  end if;
  if to_regprocedure('public.update_service_order_status(uuid,public.scp_order_status,text)') is not null then
    execute 'revoke execute on function public.update_service_order_status(uuid,public.scp_order_status,text) from authenticated';
    execute 'grant execute on function public.update_service_order_status(uuid,public.scp_order_status,text) to service_role';
  end if;
end $$;
