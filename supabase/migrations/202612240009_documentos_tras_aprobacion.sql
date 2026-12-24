-- Tramo 2026-12-24 (2): documentos/perfil tras aprobación vuelven a revisión.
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
