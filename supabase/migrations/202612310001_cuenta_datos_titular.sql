-- Canal Puente · Datos reales de la Cuenta Cliente (primer apartado de la
-- activación por etapas, orden de Aina 2026-12-31).
--
-- CÓMO SE APLICA: Supabase → SQL Editor → New query → pegar todo → Run.
-- Es idempotente: se puede ejecutar más de una vez sin romper nada.
-- Hasta que no se aplique, la web sigue como está (la cuenta de ejemplo no
-- cambia); el script de la página degrada en silencio a lo que RLS sí deja
-- leer (perfil y solicitudes) y no muestra ningún número inventado.
--
-- POR QUÉ UNA FUNCIÓN Y NO LECTURA DIRECTA: desde la auditoría de seguridad
-- 202612240002, la tabla service_orders solo la puede leer ADMIN por RLS
-- (la identidad del especialista va protegida hasta el pago). Esta función
-- es SECURITY DEFINER y devuelve SOLO los agregados de la propia cuenta
-- (auth.uid()): ninguna fila, ningún dato de otra persona, ningún dato del
-- especialista. No se abre ninguna política de tabla.
--
-- REGLAS DE NEGOCIO APLICADAS (las vigentes de Aina; cambiar aquí = cambiar
-- la cuenta para todo el mundo):
--   · Antigüedad: desde profiles.created_at de la propia cuenta.
--   · Mis anuncios: solicitudes propias (service_requests) sin contar los
--     borradores (status <> 'DRAFT').
--   · Servicios contratados: encargos propios (service_orders) aceptados o
--     más allá: ACEPTADO, EN_CURSO, ENTREGADO, CONFORMIDAD_OK, INCIDENCIA.
--     Un match todavía en VISTO (solicitado, esperando pago) NO cuenta:
--     sin pago no hay servicio contratado.
--   · Puntos y nivel NO se guardan: la página los calcula (puntos =
--     servicios × 100; Bronce 10–19, Plata 20–29, Oro 30–39, Diamante 40+).

create or replace function public.cp_mis_datos()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id uuid := auth.uid();
  v_created timestamptz;
  v_nombre text;
  v_anuncios bigint;
  v_servicios bigint;
begin
  if v_id is null then
    return jsonb_build_object('ok', false, 'motivo', 'sin_sesion');
  end if;

  select created_at,
         coalesce(nullif(trim(coalesce(display_name, '')), ''),
                  nullif(trim(concat_ws(' ', first_name, last_name)), ''))
    into v_created, v_nombre
    from public.profiles
   where id = v_id;

  if v_created is null then
    return jsonb_build_object('ok', false, 'motivo', 'sin_perfil');
  end if;

  select count(*) into v_anuncios
    from public.service_requests
   where titular_id = v_id
     and status <> 'DRAFT';

  select count(*) into v_servicios
    from public.service_orders
   where titular_id = v_id
     and status in ('ACEPTADO', 'EN_CURSO', 'ENTREGADO', 'CONFORMIDAD_OK', 'INCIDENCIA');

  return jsonb_build_object(
    'ok', true,
    'registrado_el', v_created,
    'nombre', v_nombre,
    'anuncios', v_anuncios,
    'servicios', v_servicios
  );
end;
$$;

revoke all on function public.cp_mis_datos() from public;
revoke all on function public.cp_mis_datos() from anon;
grant execute on function public.cp_mis_datos() to authenticated;

comment on function public.cp_mis_datos() is
  'Agregados de la propia cuenta cliente para la cabecera y las tarjetas: antigüedad, anuncios y servicios. SECURITY DEFINER porque service_orders es de lectura ADMIN por RLS; solo devuelve conteos de auth.uid().';
