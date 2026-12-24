-- Canal Puente · identidad protegida hasta el pago (2026-12-24)
-- Aplicar en Supabase SQL Editor con la cuenta administradora.
-- 1) Solicitar match devuelve solo el identificador: nunca nombres.
-- 2) El Especialista solo puede aceptar tras pago en custodia confirmado.
drop function if exists public.create_service_order(uuid, uuid);
create or replace function public.create_service_order(p_request_id uuid, p_offer_id uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_req public.service_requests; v_offer public.specialist_offers; v_titular public.profiles; v_specialist public.profiles; v_order public.service_orders;
begin
  if (select auth.uid()) is null then raise exception 'Inicia sesión para conectar el servicio.'; end if;
  select * into v_req from public.service_requests where id = p_request_id for update;
  select * into v_offer from public.specialist_offers where id = p_offer_id;
  if not found or v_req.id is null then raise exception 'No se encuentra la demanda o la oferta.'; end if;
  if v_req.titular_id <> (select auth.uid()) then raise exception 'Solo el Usuario Titular propietario de la demanda puede conectar una oferta.'; end if;
  if not public.is_scp_active_user(v_req.titular_id, 'TITULAR'::public.scp_user_role) then raise exception 'El perfil Titular debe estar aprobado.'; end if;
  if v_req.status <> 'PUBLISHED'::public.scp_listing_status or not v_req.share_with_verified then raise exception 'La demanda no está publicada para especialistas.'; end if;
  if v_offer.status <> 'PUBLISHED'::public.scp_listing_status or not public.is_scp_active_user(v_offer.specialist_id, 'ESPECIALISTA'::public.scp_user_role) then
    raise exception 'La oferta no está publicada por un especialista verificado.';
  end if;
  if v_offer.sector <> v_req.sector or lower(trim(v_offer.city)) <> lower(trim(v_req.city)) then raise exception 'No coincide el sector y la ciudad.'; end if;
  if v_req.budget_cents is null or v_offer.fixed_fee_cents > v_req.budget_cents then raise exception 'La tarifa supera el presupuesto cerrado.'; end if;
  if not ('flexible' = any(v_offer.availability_slots) or v_req.time_window = any(v_offer.availability_slots)) then raise exception 'No coincide la disponibilidad horaria.'; end if;
  if v_req.urgency = 'SCHEDULED'::public.scp_request_urgency and v_offer.available_from is not null and v_req.scheduled_for < v_offer.available_from then
    raise exception 'La fecha solicitada es anterior a la disponibilidad de la oferta.';
  end if;
  if v_req.urgency = 'SCHEDULED'::public.scp_request_urgency and v_offer.available_until is not null and v_req.scheduled_for > v_offer.available_until then
    raise exception 'La fecha solicitada queda fuera de la disponibilidad de la oferta.';
  end if;
  select * into v_titular from public.profiles where id = v_req.titular_id;
  select * into v_specialist from public.profiles where id = v_offer.specialist_id;
  insert into public.service_orders (
    request_id, offer_id, titular_id, specialist_id, service_title,
    titular_display_name, specialist_display_name, total_cents, status, financial_status
  ) values (
    v_req.id, v_offer.id, v_req.titular_id, v_offer.specialist_id, v_offer.service_title,
    coalesce(nullif(v_titular.display_name, ''), v_titular.first_name || ' ' || v_titular.last_name),
    coalesce(nullif(v_offer.public_name, ''), nullif(v_specialist.business_name, ''), v_specialist.display_name),
    v_offer.fixed_fee_cents, 'VISTO'::public.scp_order_status, 'UNPAID'::public.scp_financial_status
  ) returning * into v_order;
  update public.service_requests set status = 'MATCHED'::public.scp_listing_status where id = v_req.id;
  insert into public.service_order_events (order_id, actor_id, event_type, to_status, note)
    values (v_order.id, (select auth.uid()), 'STATUS_CHANGED', 'VISTO'::public.scp_order_status, 'Match solicitado. Pago pendiente; identidad protegida y espacio compartido cerrado.');
  return v_order.id;
exception when unique_violation then
  raise exception 'Esta demanda ya tiene un expediente de conexión.';
end;
$$;

create or replace function public.update_service_order_status(
  p_order_id uuid,
  p_new_status public.scp_order_status,
  p_note text default ''
)
returns public.service_orders language plpgsql security definer set search_path = '' as $$
declare v_order public.service_orders; v_role public.scp_user_role; v_uid uuid := (select auth.uid()); v_old public.scp_order_status; v_allowed boolean := false;
begin
  if v_uid is null then raise exception 'Inicia sesión para actualizar el expediente.'; end if;
  select * into v_order from public.service_orders where id = p_order_id for update;
  if not found then raise exception 'No se encuentra el expediente.'; end if;
  v_old := v_order.status;
  select role into v_role from public.profiles where id = v_uid;
  if v_uid not in (v_order.titular_id, v_order.specialist_id) then raise exception 'No tienes acceso a este expediente.'; end if;
  if p_new_status = 'INCIDENCIA'::public.scp_order_status then
    v_allowed := v_order.status not in ('CONFORMIDAD_OK'::public.scp_order_status, 'INCIDENCIA'::public.scp_order_status)
      and length(trim(coalesce(p_note, ''))) >= 5;
  elsif v_role = 'ESPECIALISTA'::public.scp_user_role and p_new_status = 'ACEPTADO'::public.scp_order_status then
    v_allowed := v_order.specialist_id = v_uid and v_order.status = 'VISTO'::public.scp_order_status
      and v_order.financial_status = 'HELD_IN_ESCROW'::public.scp_financial_status;
  elsif v_role = 'ESPECIALISTA'::public.scp_user_role and p_new_status = 'EN_CURSO'::public.scp_order_status then
    v_allowed := v_order.specialist_id = v_uid and v_order.status = 'ACEPTADO'::public.scp_order_status
      and v_order.financial_status = 'HELD_IN_ESCROW'::public.scp_financial_status;
  elsif v_role = 'ESPECIALISTA'::public.scp_user_role and p_new_status = 'ENTREGADO'::public.scp_order_status then
    v_allowed := v_order.specialist_id = v_uid and v_order.status = 'EN_CURSO'::public.scp_order_status;
  elsif v_role = 'TITULAR'::public.scp_user_role and p_new_status = 'CONFORMIDAD_OK'::public.scp_order_status then
    v_allowed := v_order.titular_id = v_uid and v_order.status = 'ENTREGADO'::public.scp_order_status;
  end if;
  if not v_allowed then raise exception 'Este cambio no está permitido en el estado actual. Para iniciar, el pago debe constar como retenido por un proveedor conectado.'; end if;
  update public.service_orders set status = p_new_status where id = p_order_id returning * into v_order;
  insert into public.service_order_events (order_id, actor_id, event_type, from_status, to_status, note)
    values (p_order_id, v_uid, 'STATUS_CHANGED', v_old, p_new_status, left(coalesce(p_note,''), 2000));
  return v_order;
end;
$$;


revoke all on function public.create_service_order(uuid, uuid) from public, anon;
revoke all on function public.update_service_order_status(uuid, public.scp_order_status, text) from public, anon;
grant execute on function public.create_service_order(uuid, uuid) to authenticated, service_role;
grant execute on function public.update_service_order_status(uuid, public.scp_order_status, text) to authenticated, service_role;
