-- Canal Puente · tramo límites del espacio y paginación 2026-12-24.
-- Espejo de los cierres idempotentes de api/_cp-security.js (array DDL).
-- Contador durable de escrituras de las rutas seguras: reutiliza
-- portal_admin_attempts (actor_id = clave de ruta/usuario/expediente,
-- window_id = ventana de 10 minutos), la misma tabla de recuperación
-- y del acceso de administración.
create table if not exists public.portal_admin_attempts (
  actor_id text primary key not null,
  window_id integer not null,
  attempts integer not null default 0
);
alter table public.portal_admin_attempts enable row level security;
revoke all on public.portal_admin_attempts from anon, authenticated;
-- Paginación estable del espacio compartido (order-space):
-- mensajes y documentos por (created_at, id) descendente;
-- citas por (starts_at, id) ascendente.
create index if not exists order_messages_order_page_idx
  on public.order_messages(order_id, created_at desc, id desc);
create index if not exists order_documents_order_page_idx
  on public.order_documents(order_id, created_at desc, id desc);
create index if not exists order_appointments_order_page_idx
  on public.order_appointments(order_id, starts_at asc, id asc);
