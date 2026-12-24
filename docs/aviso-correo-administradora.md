# Aviso por correo a la administradora (Resend, plan gratuito)

Cuando una solicitud de registro (Cliente o Especialista) queda PENDIENTE, la
plataforma puede enviar un correo automático a la administradora:

- Asunto: «Nueva solicitud pendiente de revisión en Canal Puente»
- Cuerpo mínimo: tipo de solicitud (Cliente/Especialista) y hora. Sin datos
  personales del solicitante.
- Anti-duplicados: una sola vez por solicitud (marca en el propio perfil; si
  el envío falla, la marca se retira para permitir un reintento).

## Variables de entorno del servidor (Vercel → proyecto → Settings → Environment Variables)

Ningún valor va escrito en el código ni en este documento.

| Variable | Qué es |
|---|---|
| `RESEND_API_KEY` | Clave de la cuenta de Resend (plan gratuito). |
| `CP_ADMIN_NOTIFY_EMAIL` | Correo destino de los avisos (el que elija Aina; fácil de cambiar aquí sin tocar código). |
| `CP_NOTIFY_FROM` | Remitente. Opcional: hasta verificar un dominio propio en Resend se usa el remitente de pruebas de Resend, que solo entrega al correo con el que se creó la cuenta de Resend. Con dominio verificado se pone el remitente del dominio. |

Sin `RESEND_API_KEY` o sin `CP_ADMIN_NOTIFY_EMAIL`, la ruta responde 503 con
un mensaje honesto («aún no está activado») y la solicitud queda guardada
igual: el aviso nunca bloquea un registro.

## El único paso de Aina (una sola vez)

1. Crear la cuenta gratuita en https://resend.com (con el correo que será el
   destino de los avisos, para que el remitente de pruebas de Resend pueda
   entregar ahí desde el primer día).
2. En Resend → API Keys → crear una clave.
3. Pegar esa clave en Vercel (proyecto `servicios-canal-puente` → Settings →
   Environment Variables) como `RESEND_API_KEY`, y el correo destino como
   `CP_ADMIN_NOTIFY_EMAIL`. La clave nunca se pega en un chat.
4. Redesplegar (o esperar al siguiente despliegue) y hacer una solicitud de
   prueba: el primer correo real confirma que la vía funciona.
