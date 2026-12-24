-- Canal Puente · tramo canario/límites/perfiles 2026-12-24.
-- Espejo de los cierres idempotentes de api/_cp-security.js.
-- Perfiles: solo propio o Administración. Antes esta política solo constaba
-- en supabase/schema.sql (obsoleto, no reaplicar).
alter table public.profiles enable row level security;
drop policy if exists profiles_read_self_or_admin on public.profiles;
create policy profiles_read_self_or_admin on public.profiles for select to authenticated
  using (id = (select auth.uid()) or (select public.is_scp_admin()));
drop policy if exists profiles_update_self on public.profiles;
create policy profiles_update_self on public.profiles for update to authenticated
  using (id = (select auth.uid()) and role in ('TITULAR'::public.scp_user_role, 'ESPECIALISTA'::public.scp_user_role))
  with check (id = (select auth.uid()) and role in ('TITULAR'::public.scp_user_role, 'ESPECIALISTA'::public.scp_user_role));
revoke all on public.profiles from anon;
revoke insert, update, delete on public.profiles from authenticated;
grant select on public.profiles to authenticated;
grant update (display_name, first_name, last_name, phone, contact_preference,
  identity_type, address, profession, college, college_number,
  registration_required, business_name, legal_name, tax_id, business_address,
  business_activity, sector, license_number, requires_license, profile_data)
  on public.profiles to authenticated;
-- Límite durable de recuperación: reutiliza portal_admin_attempts
-- (actor_id = huella correo+IP, window_id = ventana de 10 minutos).
create table if not exists public.portal_admin_attempts (
  actor_id text primary key not null,
  window_id integer not null,
  attempts integer not null default 0
);
alter table public.portal_admin_attempts enable row level security;
revoke all on public.portal_admin_attempts from anon, authenticated;
