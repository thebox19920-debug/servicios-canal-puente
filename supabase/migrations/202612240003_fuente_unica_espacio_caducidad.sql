-- Canal Puente · 2026-12-24 · una sola fuente de verdad, espacio por expediente,
-- match cancelable/caducable sin consumir anuncio y caducidad 24 h.
-- La misma migración idempotente se aplica en vivo desde api/_cp-security.js.

alter type public.scp_order_status add value if not exists 'CANCELADO';
alter table public.service_requests add column if not exists published_at timestamptz;
alter table public.service_requests add column if not exists expires_at timestamptz;
alter table public.service_requests add column if not exists expired_at timestamptz;
alter table public.specialist_offers add column if not exists published_at timestamptz;
alter table public.specialist_offers add column if not exists expires_at timestamptz;
alter table public.specialist_offers add column if not exists expired_at timestamptz;
alter table public.service_orders add column if not exists payment_due_at timestamptz;
alter table public.service_orders add column if not exists cancelled_at timestamptz;
alter table public.service_orders add column if not exists test_paid_at timestamptz;
alter table public.service_orders add column if not exists test_payment_reference text not null default '';
update public.service_requests set published_at=coalesce(published_at,updated_at,created_at),
  expires_at=coalesce(expires_at,now()+interval '24 hours') where status='PUBLISHED';
update public.specialist_offers set published_at=coalesce(published_at,updated_at,created_at),
  expires_at=coalesce(expires_at,now()+interval '24 hours') where status='PUBLISHED';
update public.service_orders set payment_due_at=coalesce(payment_due_at,created_at+interval '24 hours')
  where financial_status='UNPAID' and status<>'CANCELADO';
alter table public.service_orders drop constraint if exists service_orders_request_id_key;
create unique index if not exists service_orders_one_live_request_idx
  on public.service_orders(request_id) where status<>'CANCELADO';

create table if not exists public.order_messages (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.service_orders(id) on delete cascade,
  author_id uuid not null references public.profiles(id) on delete restrict,
  author_role public.scp_user_role not null,
  body text not null check (char_length(trim(body)) between 1 and 2000),
  is_test boolean not null default false,
  created_at timestamptz not null default now());
create table if not exists public.order_appointments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.service_orders(id) on delete cascade,
  created_by uuid not null references public.profiles(id) on delete restrict,
  title text not null check (char_length(trim(title)) between 1 and 160),
  starts_at timestamptz not null,
  place text not null default '',
  is_test boolean not null default false,
  created_at timestamptz not null default now());
create table if not exists public.order_documents (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.service_orders(id) on delete cascade,
  uploaded_by uuid not null references public.profiles(id) on delete restrict,
  title text not null check (char_length(trim(title)) between 1 and 160),
  note text not null default '',
  is_test boolean not null default false,
  created_at timestamptz not null default now());
create table if not exists public.admin_decisions (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles(id) on delete cascade,
  actor_id uuid references public.profiles(id) on delete set null,
  from_status public.scp_profile_status,
  to_status public.scp_profile_status not null,
  reason text not null default '',
  created_at timestamptz not null default now());

-- Espacio solo tras pago retenido o pago de prueba; identidad real solo tras retenido.
alter table public.order_messages enable row level security;
alter table public.order_appointments enable row level security;
alter table public.order_documents enable row level security;
alter table public.admin_decisions enable row level security;
revoke all on public.order_messages,public.order_appointments,public.order_documents,public.admin_decisions from anon,authenticated;
grant select,insert on public.order_messages,public.order_appointments,public.order_documents to authenticated;

-- Solicitar no consume el anuncio; solo HELD_IN_ESCROW lo pasa a MATCHED.
-- Cancelar/caducar sin pagar devuelve el anuncio libre. Ver funciones en
-- api/_cp-security.js: create_service_order, cancel_unpaid_order,
-- expire_cp_listings_and_unpaid_orders, set_cp_listing_expiry.
