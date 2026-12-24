-- Tramo 2026-12-24: auditoria del circuito (espejo del DDL de api/_cp-security.js).
-- 1) Nadie inserta ofertas ni expedientes saltandose Administracion/rutas seguras.
revoke insert on public.specialist_offers, public.service_orders from anon, authenticated;
drop policy if exists offers_insert_own_pending on public.specialist_offers;
create policy offers_insert_own_pending on public.specialist_offers for insert to authenticated
  with check (specialist_id=(select auth.uid())
    and exists (select 1 from public.profiles p where p.id=(select auth.uid()) and p.role='ESPECIALISTA'::public.scp_user_role)
    and status in ('DRAFT'::public.scp_listing_status,'PENDING_REVIEW'::public.scp_listing_status));
-- 2) La caducidad automatica solo la invoca el servicio interno.
revoke execute on function public.expire_cp_listings_and_unpaid_orders() from authenticated;
grant execute on function public.expire_cp_listings_and_unpaid_orders() to service_role;
-- 3) Normalizacion SQL a la par del filtro JS: NFKC, digitos Unicode extendidos.
create or replace function public.cp_normalize_text(p_text text)
returns text language sql immutable set search_path='' as $$
  select translate(lower(normalize(coalesce(p_text,''), NFKC)),
    'áéíóúüñàèìòùäëïöüç０１２３４５６７８９٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹๐๑๒๓๔๕๖๗๘๙०१२३४५६७८९',
    'aeiouunaeiouaeiouc01234567890123456789012345678901234567890123456789')
$$;
