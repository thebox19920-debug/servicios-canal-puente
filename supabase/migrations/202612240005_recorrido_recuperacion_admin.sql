-- Canal Puente · tramo recorrido/recuperación/Administración · 2026-12-24
-- Espejo de los cierres que api/_cp-security.js aplica en vivo de forma
-- idempotente. No reaplicar supabase/schema.sql: está desincronizado.

-- 1) Tablas del sistema antiguo: RLS + revoke a anon/authenticated.
do $$ declare t text; begin
  foreach t in array array['portal_users','portal_collaborators','portal_cases','portal_events',
    'scp_marketplace_listings','scp_marketplace_cases','scp_specialist_internal_notes',
    'scp_marketplace_admin_notes','scp_payment_records','scp_payment_movements',
    'scp_publication_fee_rules','agenda_bookings','site_pageviews','portal_storage_aliases',
    'portal_admin_codes','portal_contracts','portal_documents','portal_applications',
    'portal_subscriptions','portal_rates','portal_signing','signing_documents']
  loop
    if to_regclass('public.' || t) is not null then
      execute 'alter table public.' || quote_ident(t) || ' enable row level security';
      execute 'revoke all on public.' || quote_ident(t) || ' from anon, authenticated';
    end if;
  end loop;
end $$;

-- 2) Sin teléfono/correo/redes en el texto del anuncio (identidad hasta el pago).
create or replace function public.cp_block_contact_in_listing()
returns trigger language plpgsql set search_path='' as $$
declare v_text text; v_compact text;
begin
  v_text := lower(coalesce(new.service_title,'') || ' ' || coalesce(new.description,'') || ' ' || coalesce(new.city,''));
  v_compact := regexp_replace(v_text, '[\s()._/-]+', '', 'g');
  if v_text ~ '(whatsapp|wa\.me|t\.me/|instagram|telegram|tiktok|facebook|https?://|www\.|[^\s@]+@[^\s@]+\.[^\s@]+|@[a-z0-9_.]{3,})'
     or v_compact ~ '(whatsapp|arroba|instagram|telegram|tiktok)' or v_compact ~ '[0-9]{9,}'
  then raise exception 'No pongas teléfono, correo, WhatsApp ni redes en el anuncio: identidad protegida hasta el pago.';
  end if;
  return new;
end; $$;
drop trigger if exists service_requests_cp_no_contact on public.service_requests;
create trigger service_requests_cp_no_contact before insert or update of service_title,description,city
  on public.service_requests for each row execute function public.cp_block_contact_in_listing();
drop trigger if exists specialist_offers_cp_no_contact on public.specialist_offers;
create trigger specialist_offers_cp_no_contact before insert or update of service_title,description,city
  on public.specialist_offers for each row execute function public.cp_block_contact_in_listing();
