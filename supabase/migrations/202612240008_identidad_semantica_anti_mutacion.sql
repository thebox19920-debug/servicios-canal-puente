-- Tramo 2026-12-24: identidad semántica antes del pago + anti-mutación tras aprobación.
create or replace function public.cp_normalize_text(p_text text)
returns text language sql immutable set search_path='' as $$
  select translate(lower(coalesce(p_text,'')),
    'áéíóúüñàèìòùäëïöüç０１２３４５６７８９٠١٢٣٤٥٦٧٨٩',
    'aeiouunaeiouaeiouc01234567890123456789')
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
  v_text := regexp_replace(v_text, '[' || chr(8203) || chr(8204) || chr(8205) || chr(65279) || ']', '', 'g');
  v_compact := regexp_replace(v_text, '[\s()._/-]+', '', 'g');
  if v_text ~ '(whatsapp|wa\.me|t\.me/|instagram|telegram|tiktok|facebook|signal|discord|snapchat|linkedin|youtube|linktr|https?://|www\.|[^\s@]+@[^\s@]+\.[^\s@]+|\S+\s*@\s*\S+\s*\.\s*\S+|@[a-z0-9_.]{3,}|\m[\w-]+\.(es|com|cat|net|org|io|info)\M|gmail|hotmail|outlook|yahoo|\(at\)|\(dot\)|\[at\]|\[dot\]|\minsta\M|\mig\s*:)'
     or v_compact ~ '(whatsapp|arroba|instagram|telegram|tiktok|facebook|signal|discord|snapchat|linkedin|youtube|linktr|gmail|hotmail|outlook|yahoo)'
     or v_compact ~ '[0-9]{9,}'
     or (select count(*) from regexp_matches(v_compact,'(cero|uno|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|zero|one|two|three|four|five|six|seven|eight|nine|quatre|cinc|sis|set|vuit|nou)','g')) >= 7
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
