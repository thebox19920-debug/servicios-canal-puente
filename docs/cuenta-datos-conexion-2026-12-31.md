# Cuenta Cliente · Primer apartado de la base de datos (2026-12-31)

Trabajo de la noche del 2026-12-31, con la orden de Aina: «haz la base de
datos a esta cuenta». Alcance: SOLO el primer apartado del planning de
activación (los datos de la cuenta). Nada de pagos, nada de otros apartados.

## Qué quedó construido

1. **Función de base de datos** `public.cp_mis_datos()`
   (`supabase/migrations/202612310001_cuenta_datos_titular.sql`).
   Devuelve, solo para la propia cuenta (auth.uid()): fecha de registro,
   nombre, número de anuncios (solicitudes sin borradores) y número de
   servicios contratados (encargos ACEPTADO o más allá; un match en VISTO,
   esperando pago, no cuenta). Es SECURITY DEFINER porque `service_orders`
   es de lectura solo ADMIN por RLS desde la auditoría 202612240002: la
   función no abre ninguna política ni devuelve filas, solo conteos de la
   propia cuenta.

2. **Script de la página** `web/assets/cp-cuenta-datos.js`, cargado al final
   de `web/cuenta-titular.html` con el mismo patrón que `mi-cuenta.html`
   (`/api/supabase-config` + supabase-js + el script, todos `defer`).
   Con sesión real calcula y pinta: antigüedad desde el registro, anuncios,
   servicios, puntos = servicios × 100, nivel de tarjeta por las bandas
   vigentes (Bronce 10–19, Plata 20–29, Oro 30–39, Diamante 40+) usando
   `CP_TARJETA.setNivel` de la propia página. La tarjeta comprada se
   mantiene (manda el nivel mayor entre ganada y comprada) y si la tarjeta
   está bloqueada por pérdida no se toca su estado.
   **Sin sesión no cambia absolutamente nada**: la cuenta de ejemplo que
   revisa Aina se ve y se comporta igual que antes de esta noche.

3. **Respaldo silencioso**: si la función `cp_mis_datos` aún no está
   aplicada en Supabase, el script lee solo el perfil y las solicitudes
   (lo que RLS sí permite) y actualiza nombre, antigüedad y anuncios.
   Los servicios NO se leen por conteo directo a propósito: darían cero
   por RLS y sería un número falso en pantalla.

## Qué falta y solo puede hacerlo Aina (en este orden)

1. **Aplicar la migración**: entrar en el panel de Supabase del proyecto
   `kgdlierbyzxthwyindqf` → SQL Editor → New query → pegar el contenido de
   `supabase/migrations/202612310001_cuenta_datos_titular.sql` → Run.
   (Sin este paso funcionan nombre, antigüedad y anuncios; los servicios,
   los puntos y el nivel automático esperan a la función.)
2. **Comprobar las variables de Vercel** `SUPABASE_URL` y
   `SUPABASE_ANON_KEY`: son las que sirve `/api/supabase-config`. Si no
   están puestas, ninguna página tiene claves y todo sigue en modo ejemplo.
   Noor no puede tocar Vercel.
3. Nada más: el registro y el inicio de sesión ya existían
   (`scp-supabase-app.js`); una cuenta real que entre con su sesión verá
   sus datos calculados en la Cuenta Cliente.

## Notas para los siguientes apartados

- La tarjeta comprada hoy se guarda en el navegador (localStorage, como
  dejó la página). Cuando se active el apartado de pagos (etapa 3), la
  compra deberá guardarse en el servidor: la función de esta noche no la
  toca.
- Si Aina cambia la regla de qué cuenta como «servicio contratado», se
  cambia en un solo sitio: la lista de estados de la migración.
