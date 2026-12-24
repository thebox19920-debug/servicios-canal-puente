# Correos de Supabase en español · Canal Puente

Las plantillas de correo **no se pueden cambiar desde el código ni con las claves
del servidor**: se pegan una sola vez en el panel de Supabase, entrando Aina con
su cuenta (Authentication → Email Templates). No crear tokens personales ni
pegarlos en ningún chat. Si el panel pide SMTP propio para editar, es decisión
y coste de Aina: no se contrata sin su sí.

Mantener `{{ .ConfirmationURL }}` tal cual en los tres textos.

## 1. Reset password (recuperar contraseña)

Asunto: `Canal Puente · Pon tu contraseña nueva`

```html
<h2>Pon tu contraseña nueva</h2>
<p>Hola:</p>
<p>Has pedido cambiar tu contraseña de Canal Puente, plataforma integral de servicios.</p>
<p><a href="{{ .ConfirmationURL }}">Pulsa aquí para poner tu contraseña nueva</a></p>
<p>Si no has pedido este cambio, ignora este correo: tu contraseña seguirá siendo la de siempre.</p>
<p>Canal Puente</p>
```

## 2. Invite user (alta directa e invitación de fundadora)

Asunto: `Canal Puente · Tu cuenta está creada: pon tu contraseña`

```html
<h2>Tu cuenta Canal Puente está creada</h2>
<p>Hola:</p>
<p>Administración Canal Puente te ha dado de alta. Solo falta que pongas tu contraseña para entrar.</p>
<p><a href="{{ .ConfirmationURL }}">Pulsa aquí para poner tu contraseña y entrar</a></p>
<p>Si no esperabas este correo, ignóralo y avisa a Canal Puente.</p>
<p>Canal Puente, plataforma integral de servicios</p>
```

## 3. Confirm sign up (confirmar registro)

Asunto: `Canal Puente · Confirma tu correo`

```html
<h2>Confirma tu correo</h2>
<p>Hola:</p>
<p>Gracias por registrarte en Canal Puente, plataforma integral de servicios.</p>
<p><a href="{{ .ConfirmationURL }}">Pulsa aquí para confirmar tu correo</a></p>
<p>Tu cuenta quedará pendiente de revisión en Administración. No podrás publicar hasta que se revise tu solicitud.</p>
<p>Canal Puente</p>
```

## Después de pegarlas

1. Pedir un correo de recuperación de prueba y comprobar que llega en español.
2. Comprobar que el enlace abre `/recuperar.html` (Titular/Especialista) o la
   puerta de administradora, según el caso.
3. Anotar aquí la fecha en que quedaron pegadas.
