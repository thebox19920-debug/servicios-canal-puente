-- Canal Puente P0: panel antiguo cerrado, pausa con dueño y pago prueba canario.
alter table public.service_requests add column if not exists paused_by text not null default '';
alter table public.specialist_offers add column if not exists paused_by text not null default '';
alter table public.specialist_offers add column if not exists admin_review_note text not null default '';
alter table public.profiles add column if not exists is_canary boolean not null default false;
alter table public.service_orders add column if not exists is_test boolean not null default false;
alter table public.service_orders add column if not exists test_expires_at timestamptz;
update public.service_requests set paused_by='EXPIRY' where status='PAUSED' and expired_at is not null and paused_by='';
update public.specialist_offers set paused_by='EXPIRY' where status='PAUSED' and expired_at is not null and paused_by='';
-- La función admin_review_offer y las políticas de espacio con caducidad de prueba
-- se aplican también en vivo desde api/_cp-security.js (idempotente).
update public.service_requests set paused_by='ADMIN' where status='PAUSED' and expired_at is null and paused_by='';
update public.specialist_offers set paused_by='ADMIN' where status='PAUSED' and expired_at is null and paused_by='';
update public.service_orders o set is_test=true
  from public.profiles t, public.profiles s
 where t.id=o.titular_id and s.id=o.specialist_id and t.is_canary and s.is_canary;
-- Prueba canario: 1,00 € fijo, no cobrado, nunca el precio real.
update public.service_orders set total_cents=100, specialist_net_cents=100
 where is_test and financial_status='UNPAID' and total_cents<>100;
-- Escritura del espacio solo por ruta segura con chat vigilado.
revoke insert, update, delete on public.order_messages, public.order_appointments, public.order_documents from authenticated;
-- Eventos sin actor_id para participantes.
revoke select on public.service_order_events from authenticated;
grant select (id,order_id,event_type,from_status,to_status,to_financial_status,note,created_at)
  on public.service_order_events to authenticated;
