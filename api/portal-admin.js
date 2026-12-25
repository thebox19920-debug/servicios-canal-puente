import { portalApi } from '../worker/portal.mjs';
import { adminUnlocked } from '../worker/admin-access.mjs';
import { portalContext, sendWebResponse, syncAdminProfile, configResponse } from './_portal-runtime.js';
import { createHash } from 'node:crypto';
import { cpSafeRoute, cpContactLeak, cpConsumeLimit, applyCpSecurity } from './_cp-security.js';

// Fuga de contacto antes del pago: mismo filtro único que el servidor seguro.
const contactoEnTexto = cpContactLeak;

export default async function handler(req, res) {
  try {
    const host = req.headers['x-forwarded-host'] || req.headers.host || 'localhost';
    const proto = String(req.headers['x-forwarded-proto'] || 'https').split(',')[0].trim();
    const url = new URL(req.url || '/', proto + '://' + host);
    const marketPath = url.searchParams.get('__scp_market');
    const publicFeed = marketPath === 'feed' && req.method === 'GET';
    const context = await portalContext(req, { allowNoSession: publicFeed });
    if (context.response) return sendWebResponse(context.response, res);

    if (marketPath !== null) {
      if (!/^[a-z0-9-]+(?:\/[a-z0-9-]+)*$/i.test(marketPath)) {
        return sendWebResponse(new Response(JSON.stringify({ error: 'Ruta no disponible.' }), {
          status: 404,
          headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow' }
        }), res);
      }
      if (marketPath === 'notify-pending') {
        // Aviso por correo a la administradora cuando una solicitud de registro
        // queda PENDIENTE. Destino y clave SOLO por variables de entorno del
        // servidor (CP_ADMIN_NOTIFY_EMAIL y RESEND_API_KEY): ningún valor en el
        // código. Cuerpo mínimo: rol y hora, sin datos personales. Anti-duplicados:
        // la marca en el propio perfil solo se reclama una vez (PATCH con filtro).
        const deny = (status, error) => sendWebResponse(new Response(JSON.stringify({ error }), {
          status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow' }
        }), res);
        if (req.method !== 'POST') return deny(405, 'Ruta no disponible.');
        if (!context.user?.id) return deny(401, 'Inicia sesión para continuar.');
        const resendKey = String(context.env.RESEND_API_KEY || '');
        const destino = String(context.env.CP_ADMIN_NOTIFY_EMAIL || '').trim();
        if (!resendKey || !destino) return deny(503, 'El aviso por correo a la administradora aún no está activado. Tu solicitud sí ha quedado guardada y pendiente en Administración.');
        const serviceHeaders = { apikey: context.config.service, 'Content-Type': 'application/json' };
        if (!context.config.service.startsWith('sb_secret_')) serviceHeaders.Authorization = 'Bearer ' + context.config.service;
        try { await applyCpSecurity(context.env.DB); if (await cpConsumeLimit(context.env.DB, 'notify-pending:' + context.user.id, 5)) return deny(429, 'Demasiados avisos seguidos. Tu solicitud está guardada; el aviso se enviará una sola vez.'); } catch { return deny(503, 'No se pudo preparar el aviso. Tu solicitud está guardada.'); }
        const profRes = await fetch(context.config.url + '/rest/v1/profiles?id=eq.' + context.user.id + '&select=id,role,approval_status,profile_data', { headers: serviceHeaders, cache: 'no-store' });
        const prof = profRes.ok ? (await profRes.json().catch(() => []))[0] : null;
        if (!prof || !['TITULAR', 'ESPECIALISTA'].includes(prof.role)) return deny(409, 'Este aviso solo acompaña a solicitudes de Cliente o Especialista.');
        if (prof.approval_status !== 'PENDING') return deny(409, 'Tu solicitud no está pendiente: no se envía aviso.');
        if (prof.profile_data?.avisoCorreoEnviadoEl) return sendWebResponse(new Response(JSON.stringify({ ok: true, already: true }), { status: 200, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' } }), res);
        const ahora = new Date();
        const claimUrl = new URL(context.config.url + '/rest/v1/profiles');
        claimUrl.searchParams.set('id', 'eq.' + context.user.id);
        claimUrl.searchParams.set('approval_status', 'eq.PENDING');
        claimUrl.searchParams.set('profile_data->>avisoCorreoEnviadoEl', 'is.null');
        const claim = await fetch(claimUrl, { method: 'PATCH', headers: { ...serviceHeaders, Prefer: 'return=representation' }, cache: 'no-store',
          body: JSON.stringify({ profile_data: { ...(prof.profile_data || {}), avisoCorreoEnviadoEl: ahora.toISOString(), avisoCorreoRol: prof.role } }) });
        const claimed = claim.ok ? await claim.json().catch(() => []) : [];
        if (!claimed.length) return sendWebResponse(new Response(JSON.stringify({ ok: true, already: true }), { status: 200, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' } }), res);
        const rolTexto = prof.role === 'ESPECIALISTA' ? 'Especialista' : 'Cliente';
        const horaTexto = ahora.toLocaleString('es-ES', { timeZone: 'Europe/Madrid', dateStyle: 'full', timeStyle: 'short' });
        const send = await fetch('https://api.resend.com/emails', { method: 'POST', cache: 'no-store',
          headers: { Authorization: 'Bearer ' + resendKey, 'Content-Type': 'application/json' },
          body: JSON.stringify({ from: String(context.env.CP_NOTIFY_FROM || 'Canal Puente <onboarding@resend.dev>'), to: [destino],
            subject: 'Nueva solicitud pendiente de revisión en Canal Puente',
            text: 'Hay una nueva solicitud pendiente de revisión en Canal Puente.\n\nTipo de solicitud: ' + rolTexto + '\nHora: ' + horaTexto + '\n\nEntra en tu panel de Administradora Canal Puente para revisarla.' }) });
        if (!send.ok) {
          // El envío falló: se retira la marca para que el aviso pueda salir en un reintento.
          const backUrl = new URL(context.config.url + '/rest/v1/profiles');
          backUrl.searchParams.set('id', 'eq.' + context.user.id);
          const revertData = { ...(prof.profile_data || {}) }; delete revertData.avisoCorreoEnviadoEl; delete revertData.avisoCorreoRol;
          await fetch(backUrl, { method: 'PATCH', headers: serviceHeaders, cache: 'no-store', body: JSON.stringify({ profile_data: revertData }) }).catch(() => {});
          return deny(502, 'No se pudo enviar el aviso por correo. Tu solicitud está guardada y pendiente en Administración.');
        }
        return sendWebResponse(new Response(JSON.stringify({ ok: true, sent: true }), { status: 200, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' } }), res);
      }
      if (['security/apply','safe-offers','safe-requests','my-orders','admin/data','order-cancel','order-action','order-test-pay','order-space','order-message','order-appointment','order-document','listing-action','application-resubmit','admin/decision','admin/doc-url'].includes(marketPath)) {
        const postRoutes=['order-cancel','order-action','order-test-pay','order-space','order-message','order-appointment','order-document','listing-action','application-resubmit','admin/decision','admin/doc-url'];
        if (postRoutes.includes(marketPath) ? req.method !== 'POST' : req.method !== 'GET') return sendWebResponse(new Response(JSON.stringify({ error: 'Ruta no disponible.' }), { status: 405, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' } }), res);
        return sendWebResponse(await cpSafeRoute(context, marketPath, adminUnlocked), res);
      }
      if (marketPath.startsWith('admin/')) {
        // Panel antiguo cerrado: no devuelve especialistas ni decide fuera de la fuente única.
        return sendWebResponse(new Response(JSON.stringify({ error: 'Panel antiguo cerrado. Decide en Administración Canal Puente: una sola fuente de verdad.' }), {
          status: 409,
          headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow' }
        }), res);
      }
      if (publicFeed) {
        const db = context.env.DB, items = [];
        // Lectura pura: sin escrituras de caducidad al leer el feed.
        try {
          let offs;
          const feedSql = extra => "SELECT o.id,o.sector,o.service_title,o.city,o.fixed_fee_cents,o.created_at,o.expires_at FROM specialist_offers o JOIN profiles p ON p.id=o.specialist_id WHERE o.status='PUBLISHED' AND p.role='ESPECIALISTA' AND p.approval_status='APPROVED' AND p.is_verified " + extra + " ORDER BY o.created_at DESC LIMIT 100";
          try { offs = (await db.prepare(feedSql("AND o.expires_at>now() AND NOT p.is_canary")).all()).results; }
          catch { try { offs = (await db.prepare(feedSql("AND o.expires_at>now()")).all()).results; }
          catch { // Ultima reserva: sin columnas nuevas (canario/caducidad); la
            // caducidad se filtra aqui en memoria. El feed no se cae por un 502
            // solo porque el cierre de BD aun no se aplico en produccion.
            const todas = (await db.prepare("SELECT o.id,o.sector,o.service_title,o.city,o.fixed_fee_cents,o.created_at FROM specialist_offers o JOIN profiles p ON p.id=o.specialist_id WHERE o.status='PUBLISHED' AND p.role='ESPECIALISTA' AND p.approval_status='APPROVED' AND p.is_verified ORDER BY o.created_at DESC LIMIT 100").all()).results;
            offs = todas; } }
          for (const o of offs) { if (contactoEnTexto(o.sector + ' ' + o.service_title + ' ' + o.city)) continue; items.push({ id: o.id, kind: 'offer', title: o.service_title, sector: o.sector, city: o.city, details: 'Descripción completa dentro de tu cuenta, con identidad protegida hasta el pago.', priceCents: o.fixed_fee_cents, createdAt: o.created_at, expiresAt: o.expires_at }); }
          // Solicitudes reales aceptadas: las que Administración publicó, con la
          // autorización expresa del Titular para compartirlas (share_with_verified),
          // su alta aprobada y sin caducar. Sin identidad ni descripción: la
          // descripción completa solo se libera dentro de la cuenta, tras el pago.
          let reqs;
          const reqSql = extra => "SELECT r.id,r.sector,r.service_title,r.city,r.budget_cents,r.created_at,r.expires_at FROM service_requests r JOIN profiles p ON p.id=r.titular_id WHERE r.status='PUBLISHED' AND r.share_with_verified AND p.role='TITULAR' AND p.approval_status='APPROVED' " + extra + " ORDER BY r.created_at DESC LIMIT 100";
          try { reqs = (await db.prepare(reqSql("AND r.expires_at>now() AND NOT p.is_canary")).all()).results; }
          catch { try { reqs = (await db.prepare(reqSql("AND r.expires_at>now()")).all()).results; }
          catch { // Igual que en ofertas: sin columnas nuevas (canario/caducidad);
            // la caducidad se filtra en memoria si la columna existe.
            const todasR = (await db.prepare("SELECT r.id,r.sector,r.service_title,r.city,r.budget_cents,r.created_at FROM service_requests r JOIN profiles p ON p.id=r.titular_id WHERE r.status='PUBLISHED' AND r.share_with_verified AND p.role='TITULAR' AND p.approval_status='APPROVED' ORDER BY r.created_at DESC LIMIT 100").all()).results;
            reqs = todasR.filter(r => !r.expires_at || new Date(r.expires_at) > new Date()); } }
          for (const r of reqs) { if (contactoEnTexto(r.sector + ' ' + r.service_title + ' ' + r.city)) continue; items.push({ id: r.id, kind: 'demand', title: r.service_title, sector: r.sector, city: r.city, details: 'Descripción completa dentro de tu cuenta, con identidad protegida hasta el pago.', priceCents: r.budget_cents, createdAt: r.created_at, expiresAt: r.expires_at }); }
          items.sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
        } catch {
          // Reserva final por la API de Supabase (probada en invitaciones y
          // recuperacion): si el camino directo a la base de datos falla en
          // produccion, el feed sirve igual, con los mismos filtros.
          try {
            const base = context.config.url, svc = { apikey: context.config.service, Authorization: 'Bearer ' + context.config.service, Accept: 'application/json' };
            const ou = new URL(base + '/rest/v1/specialist_offers');
            ou.searchParams.set('select', 'id,sector,service_title,city,fixed_fee_cents,created_at,specialist_id');
            ou.searchParams.set('status', 'eq.PUBLISHED');
            ou.searchParams.set('order', 'created_at.desc'); ou.searchParams.set('limit', '100');
            const ores = await fetch(ou, { headers: svc, cache: 'no-store' });
            if (!ores.ok) throw new Error('rest offers');
            const ofertas = (await ores.json()).filter(o => !o.expires_at || new Date(o.expires_at) > new Date());
            const ids = [...new Set(ofertas.map(o => o.specialist_id).filter(Boolean))];
            const buenos = new Set();
            if (ids.length) {
              const pu = new URL(base + '/rest/v1/profiles');
              pu.searchParams.set('select', 'id'); pu.searchParams.set('role', 'eq.ESPECIALISTA');
              pu.searchParams.set('approval_status', 'eq.APPROVED'); pu.searchParams.set('is_verified', 'eq.true');
              pu.searchParams.set('id', 'in.(' + ids.join(',') + ')');
              const pres = await fetch(pu, { headers: svc, cache: 'no-store' });
              if (pres.ok) for (const p of await pres.json()) buenos.add(p.id);
            }
            for (const o of ofertas) { if (!buenos.has(o.specialist_id)) continue; if (contactoEnTexto(o.sector + ' ' + o.service_title + ' ' + o.city)) continue; items.push({ id: o.id, kind: 'offer', title: o.service_title, sector: o.sector, city: o.city, details: 'Descripción completa dentro de tu cuenta, con identidad protegida hasta el pago.', priceCents: o.fixed_fee_cents, createdAt: o.created_at, expiresAt: o.expires_at }); }
            // Misma reserva para las solicitudes aceptadas, con los mismos filtros.
            const ru = new URL(base + '/rest/v1/service_requests');
            ru.searchParams.set('select', 'id,sector,service_title,city,budget_cents,created_at,titular_id');
            ru.searchParams.set('status', 'eq.PUBLISHED'); ru.searchParams.set('share_with_verified', 'eq.true');
            ru.searchParams.set('order', 'created_at.desc'); ru.searchParams.set('limit', '100');
            const rres = await fetch(ru, { headers: svc, cache: 'no-store' });
            if (!rres.ok) throw new Error('rest requests');
            const demandas = (await rres.json()).filter(r => !r.expires_at || new Date(r.expires_at) > new Date());
            const tids = [...new Set(demandas.map(r => r.titular_id).filter(Boolean))];
            const buenosT = new Set();
            if (tids.length) {
              const tu = new URL(base + '/rest/v1/profiles');
              tu.searchParams.set('select', 'id'); tu.searchParams.set('role', 'eq.TITULAR');
              tu.searchParams.set('approval_status', 'eq.APPROVED');
              tu.searchParams.set('id', 'in.(' + tids.join(',') + ')');
              const tres = await fetch(tu, { headers: svc, cache: 'no-store' });
              if (tres.ok) for (const p of await tres.json()) buenosT.add(p.id);
            }
            for (const r of demandas) { if (!buenosT.has(r.titular_id)) continue; if (contactoEnTexto(r.sector + ' ' + r.service_title + ' ' + r.city)) continue; items.push({ id: r.id, kind: 'demand', title: r.service_title, sector: r.sector, city: r.city, details: 'Descripción completa dentro de tu cuenta, con identidad protegida hasta el pago.', priceCents: r.budget_cents, createdAt: r.created_at, expiresAt: r.expires_at }); }
            items.sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
          } catch { return sendWebResponse(new Response(JSON.stringify({ error: 'Publicaciones no está disponible ahora. Vuelve a intentarlo en unos minutos.' }), { status: 502, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' } }), res); }
        }
        // Una sola fuente de verdad: Supabase. La tabla antigua no sale en Publicaciones.
        return sendWebResponse(new Response(JSON.stringify({ items, visibility: 'Solo anuncios aceptados en Administración Canal Puente.' }), {
          status: 200, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }
        }), res);
      }
      // Sistema antiguo cerrado: mine/listings/case-action y demás no son fuente única.
      return sendWebResponse(new Response(JSON.stringify({ error: 'Sistema antiguo cerrado. Usa tu cuenta Canal Puente: una sola fuente de verdad.' }), {
        status: 409,
        headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow' }
      }), res);
    }
    const path = url.searchParams.get('__scp_path') || '';
    if (!/^admin\/[a-z0-9-]+(?:\/[a-z0-9-]+)*$/i.test(path)) {
      return sendWebResponse(new Response(JSON.stringify({ error: 'Ruta de administración no disponible.' }), {
        status: 404,
        headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow' }
      }), res);
    }

    const input = req.method === 'POST' && req.body && typeof req.body === 'object' && !Buffer.isBuffer(req.body) ? req.body : null;
    // Contador durable por administradora en las rutas directas de este panel
    // (antes no tenían ninguno): misma tabla y patrón que las rutas seguras.
    // Devuelve la Response de error si toca parar, o null si se puede seguir.
    // Falla cerrado: sin contador comprobado no hay efecto.
    const adminLimit = async (actor, cap) => {
      const fail = (status, error, extra = {}) => sendWebResponse(new Response(JSON.stringify({ error }), {
        status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow', ...extra }
      }), res);
      try {
        await applyCpSecurity(context.env.DB);
        if (await cpConsumeLimit(context.env.DB, actor, cap))
          return fail(429, 'Demasiadas acciones seguidas. Espera unos minutos y vuelve a intentarlo.', { 'Retry-After': '600' });
      } catch { return fail(503, 'No se pudo comprobar el límite. Inténtalo en unos minutos.'); }
      return null;
    };
    const emailLimitKey = email => 'direct-invite-email:' + createHash('sha256').update(String(email || '').trim().toLowerCase()).digest('hex');
    if (path === 'admin/request-review' && req.method === 'POST') {
      const deny = (status, error) => sendWebResponse(new Response(JSON.stringify({ error }), {
        status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow' }
      }), res);
      if (!context.admin) return deny(403, 'Solo la administradora puede revisar anuncios.');
      if (!await adminUnlocked(context.request, context.env)) return deny(423, 'Introduce tu código de fundadora en tu puerta de acceso.');
      const id = String(input?.id || ''), status = String(input?.status || ''), reason = String(input?.reason || '').trim().slice(0, 1500);
      if (!/^[0-9a-f-]{36}$/i.test(id) || !['PUBLISHED', 'REJECTED', 'PAUSED'].includes(status)) return deny(400, 'Anuncio o decisión no válidos.');
      if (status === 'REJECTED' && !reason) return deny(400, 'Escribe el motivo del rechazo: queda registrado y el anuncio no sale.');
      { const limited = await adminLimit(`request-review:${context.user.id}`, 30); if (limited) return limited; }
      const db = context.env.DB;
      const found = await db.prepare('SELECT r.id,r.sector,r.status,r.budget_cents,r.paused_by,r.service_title,r.description,r.city,r.service_area,r.time_window,r.postal_code,r.share_with_verified,p.approval_status AS owner_status,p.is_canary AS owner_canary FROM service_requests r JOIN profiles p ON p.id=r.titular_id WHERE r.id=?').bind(id).first();
      if (!found) return deny(404, 'Ese anuncio no existe.');
      if (status === 'PUBLISHED' && !found.budget_cents) return deny(409, 'Falta el presupuesto cerrado: no puede salir en inicio sin precio.');
      if (status === 'PUBLISHED' && found.owner_status !== 'APPROVED') return deny(409, 'El Titular de este anuncio no está aprobado: no puede salir en inicio hasta decidir su alta en Solicitudes.');
      if (status === 'PUBLISHED' && !found.share_with_verified) return deny(409, 'No consta la autorización expresa del Titular para compartir su demanda con especialistas aceptados: no la activamos por él. Que la marque al editar su anuncio.');
      if (status === 'PUBLISHED' && contactoEnTexto([found.sector,found.service_title,found.description,found.city,found.service_area,found.time_window,found.postal_code].join(' '))) return deny(409, 'El anuncio lleva teléfono, correo o redes en el texto: identidad protegida hasta el pago. Recházalo con ese motivo.');
      const allowed = { DRAFT:['PUBLISHED','REJECTED'], PENDING_REVIEW:['PUBLISHED','REJECTED'], PUBLISHED:['PAUSED','REJECTED'], PAUSED:['PUBLISHED','REJECTED'] };
      if (!(allowed[found.status] || []).includes(status)) return deny(409, 'Ese cambio no toca desde el estado actual del anuncio.');
      if (status === 'PUBLISHED' && found.status === 'PAUSED' && found.paused_by === 'OWNER') return deny(409, 'Lo pausó su dueño: solo el dueño puede reactivarlo.');
      const doneReview = await db.prepare("UPDATE service_requests SET status=?,paused_by=CASE WHEN ?='PAUSED' THEN 'ADMIN' WHEN ?='PUBLISHED' THEN '' ELSE paused_by END,admin_review_note=?,share_with_verified=share_with_verified,published_at=CASE WHEN ?='PUBLISHED' THEN now() ELSE published_at END,expires_at=CASE WHEN ?='PUBLISHED' THEN now()+interval '24 hours' ELSE expires_at END,expired_at=CASE WHEN ?='PUBLISHED' THEN NULL ELSE expired_at END,updated_at=CURRENT_TIMESTAMP WHERE id=? AND status=?")
        .bind(status, status, status, status === 'REJECTED' ? reason : '', status, status, status, status, id, found.status).run();
      if (!doneReview.meta?.changes) return deny(409, 'El anuncio cambió mientras lo revisabas. Vuelve a mirarlo.');
      return sendWebResponse(new Response(JSON.stringify({ ok: true, status, message: status === 'PUBLISHED' ? 'Anuncio aceptado: ya sale en inicio.' : status === 'PAUSED' ? 'Anuncio dado de baja: ya no sale en inicio.' : 'Anuncio rechazado con motivo registrado. No sale.' }), {
        status: 200, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow' }
      }), res);
    }
    if (path === 'admin/direct-titular' && req.method === 'POST') {
      const deny = (status, error) => sendWebResponse(new Response(JSON.stringify({ error }), {
        status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow' }
      }), res);
      if (!context.admin) return deny(403, 'Solo la administradora puede dar de alta.');
      if (!await adminUnlocked(context.request, context.env)) return deny(423, 'Introduce tu código de fundadora en tu puerta de acceso.');
      const name = String(input?.name || '').trim().slice(0, 120);
      const email = String(input?.email || '').trim().toLowerCase();
      const phone = String(input?.phone || '').trim().slice(0, 40);
      const city = String(input?.city || '').trim().slice(0, 100);
      const extra = {};
      for (const [key, max] of [['firstName',80],['lastName',120],['address',300],['contactPreference',40],['interestArea',80],['serviceLocation',120],['requestSummary',1000]])
        extra[key] = String(input?.[key] || '').trim().slice(0, max);
      extra.rulesAccepted = input?.rulesAccepted === true;
      extra.identidadEstado = 'pendiente_revision';
      extra.identityType = String(input?.identityType || '').trim().slice(0, 40);
      extra.identityExpiry = String(input?.identityExpiry || '').trim().slice(0, 20);
      if (!name || !phone || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) return deny(400, 'Escribe nombre, correo y teléfono del Titular.');
      if (input?.rulesAccepted !== true) return deny(400, 'La persona debe aceptar las normas de Canal Puente y la privacidad antes del alta.');
      const serviceHeaders = { apikey: context.config.service, 'Content-Type': 'application/json' };
      const existingUrl = new URL(context.config.url + '/rest/v1/profiles');
      existingUrl.searchParams.set('select', 'role,approval_status');
      existingUrl.searchParams.set('email', 'eq.' + email);
      existingUrl.searchParams.set('limit', '1');
      const existingRes = await fetch(existingUrl, { headers: serviceHeaders, cache: 'no-store' });
      if (!existingRes.ok) return deny(502, 'No pude comprobar si ese correo ya existe. No he dado de alta a nadie.');
      const existingRows = await existingRes.json().catch(() => []);
      const existingRole = existingRows[0]?.role || '';
      if (existingRole === 'TITULAR' && existingRows[0]?.approval_status && existingRows[0].approval_status !== 'APPROVED') {
        return deny(409, 'Ese Titular ya existe y no está aprobado (puede estar suspendido o pendiente). No lo reactivo sin que lo decidas en Solicitudes.');
      }
      if (existingRole && existingRole !== 'TITULAR') {
        return deny(409, 'Ese correo ya es de un ' + (existingRole === 'ESPECIALISTA' ? 'Especialista' : 'perfil de Administración') + '. No lo convierto en Titular para no pisar su cuenta. Usa otro correo o decide primero su baja.');
      }
      if (!context.config.service.startsWith('sb_secret_')) serviceHeaders.Authorization = 'Bearer ' + context.config.service;
      { const limited = await adminLimit(`direct-titular:${context.user.id}`, 30) || await adminLimit(emailLimitKey(email), 3); if (limited) return limited; }
      // Alta directa sin registro previo: invitacion por correo para poner su contrasena.
      let invited = false;
      const invite = await fetch(context.config.url + '/auth/v1/invite', {
        method: 'POST', headers: serviceHeaders, cache: 'no-store',
        body: JSON.stringify({ email, data: { scp_role: 'TITULAR', display_name: name }, redirect_to: 'https://servicios-canal-puente-pi.vercel.app/recuperar.html' })
      });
      if (invite.ok) invited = true;
      else {
        const detail = await invite.json().catch(() => ({}));
        const msg = String(detail.msg || detail.message || detail.error_description || '');
        if (!/already|exists|registered/i.test(msg)) return deny(502, 'No se pudo enviar la invitación. Revisa el correo y vuelve a intentarlo.');
      }
      // Su cuenta nace PENDIENTE de revisión: el alta directa no salta la comprobación de documentos en Solicitudes.
      const patchUrl = new URL(context.config.url + '/rest/v1/profiles');
      patchUrl.searchParams.set('email', 'eq.' + email);
      patchUrl.searchParams.set('role', 'eq.TITULAR');
      const patch = await fetch(patchUrl, {
        method: 'PATCH', headers: { ...serviceHeaders, Prefer: 'return=representation' }, cache: 'no-store',
        body: JSON.stringify({ role: 'TITULAR', approval_status: 'PENDING', display_name: name, first_name: extra.firstName, last_name: extra.lastName, phone, contact_preference: extra.contactPreference, address: extra.address, profile_data: { ciudad: city, altaDirecta: true, ...extra } })
      });
      const rows = patch.ok ? await patch.json().catch(() => []) : [];
      if (!patch.ok || !rows.length) return deny(502, 'La invitación salió, pero no se pudo dejar la cuenta pendiente en Solicitudes. Revisa Solicitudes.');
      return sendWebResponse(new Response(JSON.stringify({
        ok: true, invited,
        message: invited
          ? name + ' queda dado de alta como Titular PENDIENTE de tu revisión en Solicitudes. Le ha llegado un correo para poner su contraseña.'
          : name + ' ya tenía cuenta: queda como Titular PENDIENTE de tu revisión en Solicitudes.'
      }), { status: 201, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow' } }), res);
    }
    if (path === 'admin/direct-especialista' && req.method === 'POST') {
      const deny = (status, error) => sendWebResponse(new Response(JSON.stringify({ error }), {
        status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow' }
      }), res);
      if (!context.admin) return deny(403, 'Solo la administradora puede dar de alta.');
      if (!await adminUnlocked(context.request, context.env)) return deny(423, 'Introduce tu código de fundadora en tu puerta de acceso.');
      const s = (k, max) => String(input?.[k] || '').trim().slice(0, max);
      const name = s('name', 120), email = s('email', 254).toLowerCase(), phone = s('phone', 40);
      if (!name || !phone || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return deny(400, 'Escribe nombre, correo y teléfono del Especialista.');
      if (!s('businessName', 160) || !s('sector', 60)) return deny(400, 'Escribe el negocio y el área de actividad del Especialista.');
      if (input?.identityNumber || input?.founderIdentity || input?.documentoId || input?.dni) return deny(400, 'No envíes el número de identidad completo: solo tipo y terminación.');
      if (input?.documentsConfirmed !== true) return deny(400, 'Confirma que has revisado identidad, acreditaciones, seguro y contrato antes del alta.');
      // Documentos y colegiación también en servidor, no solo en el navegador.
      const docKinds = Array.isArray(input?.documentKinds) ? input.documentKinds.map(x => String(x)) : [];
      const docPermitidos = ['identity','qualification','authorization','insurance','license','business','contract','catalogue'];
      if (docKinds.some(k => !docPermitidos.includes(k))) return deny(400, 'Tipo de documento no válido en el alta directa.');
      for (const [k, etiqueta] of [['identity','la identidad'],['qualification','la titulación'],['authorization','la autorización o justificante'],['insurance','el seguro profesional']])
        if (!docKinds.includes(k)) return deny(409, 'Falta ' + etiqueta + ' en la ficha: no se da de alta hasta adjuntarla y revisarla.');
      if (input?.requiresLicense === true && !docKinds.includes('license')) return deny(409, 'Falta la licencia exigida: no se da de alta hasta adjuntarla.');
      if ((input?.registrationRequired === true || s('sector', 60) === 'sanidad') &&
          (s('college', 120).length < 3 || !/^[A-Za-z0-9/-]{3,30}$/.test(s('collegeNumber', 60))))
        return deny(409, 'Falta la colegiación completa (colegio y número): no se da de alta todavía.');
      const serviceHeaders = { apikey: context.config.service, 'Content-Type': 'application/json' };
      if (!context.config.service.startsWith('sb_secret_')) serviceHeaders.Authorization = 'Bearer ' + context.config.service;
      const existingUrl = new URL(context.config.url + '/rest/v1/profiles');
      existingUrl.searchParams.set('select', 'role,approval_status');
      existingUrl.searchParams.set('email', 'eq.' + email);
      existingUrl.searchParams.set('limit', '1');
      const existingRes = await fetch(existingUrl, { headers: serviceHeaders, cache: 'no-store' });
      if (!existingRes.ok) return deny(502, 'No pude comprobar si ese correo ya existe. No he dado de alta a nadie.');
      const existingRows = await existingRes.json().catch(() => []);
      const existingRole = existingRows[0]?.role || '';
      if (existingRole === 'ESPECIALISTA' && existingRows[0]?.approval_status && existingRows[0].approval_status !== 'APPROVED')
        return deny(409, 'Ese Especialista ya existe y no está aprobado (puede estar suspendido o pendiente). No lo reactivo sin que lo decidas en Solicitudes o Personas.');
      if (existingRole && existingRole !== 'ESPECIALISTA')
        return deny(409, 'Ese correo ya es de un ' + (existingRole === 'TITULAR' ? 'Titular' : 'perfil de Administración') + '. No lo convierto en Especialista para no pisar su cuenta.');
      { const limited = await adminLimit(`direct-especialista:${context.user.id}`, 30) || await adminLimit(emailLimitKey(email), 3); if (limited) return limited; }
      let invited = false;
      const invite = await fetch(context.config.url + '/auth/v1/invite', {
        method: 'POST', headers: serviceHeaders, cache: 'no-store',
        body: JSON.stringify({ email, data: { scp_role: 'ESPECIALISTA', display_name: name }, redirect_to: 'https://servicios-canal-puente-pi.vercel.app/recuperar.html' })
      });
      if (invite.ok) invited = true;
      else {
        const detail = await invite.json().catch(() => ({}));
        const msg = String(detail.msg || detail.message || detail.error_description || '');
        if (!/already|exists|registered/i.test(msg)) return deny(502, 'No se pudo enviar la invitación. Revisa el correo y vuelve a intentarlo.');
      }
      // Fuente única: profiles. Número de identidad nunca en texto plano: solo tipo y terminación.
      const profileData = { altaDirecta: true, identidadEstado: 'pendiente_comprobar_archivos_en_servidor', atestacionFundadora: 'Alta directa pendiente: no se marca comprobado hasta verificar los archivos en el servidor. Proveedor profesional de identidad todavía no conectado.',
        identityType: s('identityType', 40), identityLast4: s('identityLast4', 4),
        businessName: s('businessName', 160), businessLegalName: s('businessLegalName', 160),
        businessActivity: s('businessActivity', 160), sector: s('sector', 60),
        college: s('college', 120), collegeNumber: s('collegeNumber', 60),
        documentosAltaDirecta: docKinds };
      const patchUrl = new URL(context.config.url + '/rest/v1/profiles');
      patchUrl.searchParams.set('email', 'eq.' + email);
      patchUrl.searchParams.set('role', 'eq.ESPECIALISTA');
      const patch = await fetch(patchUrl, {
        method: 'PATCH', headers: { ...serviceHeaders, Prefer: 'return=representation' }, cache: 'no-store',
        body: JSON.stringify({ role: 'ESPECIALISTA', approval_status: 'PENDING', is_verified: false,
          display_name: name, phone, address: s('address', 300), profession: s('profession', 120),
          college: s('college', 120), college_number: s('collegeNumber', 60),
          registration_required: input?.registrationRequired === true,
          business_name: s('businessName', 160), legal_name: s('businessLegalName', 160),
          tax_id: s('businessTaxId', 40), business_address: s('businessAddress', 300),
          business_activity: s('businessActivity', 160), sector: s('sector', 60),
          license_number: s('registrationNumber', 120), requires_license: input?.requiresLicense === true,
          profile_data: profileData })
      });
      const rows = patch.ok ? await patch.json().catch(() => []) : [];
      if (!patch.ok || !rows.length) return deny(502, 'La invitación salió, pero no se pudo dejar la ficha pendiente de comprobar archivos. Revisa Solicitudes.');
      return sendWebResponse(new Response(JSON.stringify({
        ok: true, invited, profileId: rows[0].id, pendingDocuments: true,
        message: name + ' queda pendiente en Solicitudes: no está aprobado ni comprobado hasta verificar sus archivos en el servidor.'
      }), { status: 201, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow' } }), res);
    }


    if (path === 'admin/direct-especialista/subir-documento' && req.method === 'POST') {
      const deny = (status, error) => sendWebResponse(new Response(JSON.stringify({ error }), {
        status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow' }
      }), res);
      if (!context.admin) return deny(403, 'Solo la administradora puede archivar documentos de alta directa.');
      if (!await adminUnlocked(context.request, context.env)) return deny(423, 'Introduce tu código de fundadora en tu puerta de acceso.');
      const profileId = String(input?.profileId || ''), kind = String(input?.kind || '');
      if (!/^[0-9a-f-]{36}$/i.test(profileId)) return deny(400, 'Ficha no válida.');
      if (!['identity','qualification','authorization','insurance','license','business','contract','catalogue'].includes(kind)) return deny(400, 'Tipo de documento no válido.');
      const b64 = String(input?.base64 || '');
      if (!b64 || b64.length > 12000000) return deny(400, 'Documento vacío o demasiado grande: PDF de hasta 8 MB.');
      let bytes; try { bytes = Buffer.from(b64, 'base64'); } catch { return deny(400, 'Documento no válido.'); }
      if (bytes.length < 5 || bytes.length > 8388608 || bytes.subarray(0, 5).toString('latin1') !== '%PDF-')
        return deny(400, 'Cada documento debe ser un PDF válido de hasta 8 MB.');
      { const limited = await adminLimit(`direct-doc:${context.user.id}:${profileId}`, 30) || await adminLimit(`direct-doc-user:${context.user.id}`, 200); if (limited) return limited; }
      const serviceHeaders = { apikey: context.config.service, 'Content-Type': 'application/json' };
      if (!context.config.service.startsWith('sb_secret_')) serviceHeaders.Authorization = 'Bearer ' + context.config.service;
      const prof = await fetch(context.config.url + '/rest/v1/profiles?id=eq.' + profileId + '&select=role,approval_status', { cache: 'no-store', headers: serviceHeaders });
      const profRows = prof.ok ? await prof.json().catch(() => []) : [];
      if (!profRows.length || profRows[0].role !== 'ESPECIALISTA' || profRows[0].approval_status !== 'PENDING') return deny(409, 'Solo se archivan documentos en una ficha de Especialista pendiente de alta. Una ficha aprobada no se sobrescribe: vuelve a revisión.');
      const objectPath = profileId + '/' + kind + '.pdf';
      const up = await fetch(context.config.url + '/storage/v1/object/scp-specialist-documents/' + objectPath, {
        method: 'POST', cache: 'no-store',
        headers: { ...serviceHeaders, 'Content-Type': 'application/pdf', 'x-upsert': 'true' }, body: bytes
      });
      if (!up.ok) return deny(502, 'No se pudo archivar el documento en el servidor. La ficha sigue pendiente.');
      const ins = await fetch(context.config.url + '/rest/v1/specialist_documents?on_conflict=specialist_id,document_kind', {
        method: 'POST', cache: 'no-store',
        headers: { ...serviceHeaders, Prefer: 'resolution=merge-duplicates,return=minimal' },
        body: JSON.stringify({ specialist_id: profileId, document_kind: kind, object_path: objectPath,
          file_name: String(input?.fileName || kind + '.pdf').slice(0, 160), mime_type: 'application/pdf', size_bytes: bytes.length })
      });
      if (!ins.ok) return deny(502, 'Archivo subido pero no registrado: la ficha sigue pendiente, sin aprobar.');
      return sendWebResponse(new Response(JSON.stringify({ ok: true, kind }), { status: 201, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' } }), res);
    }
    if (path === 'admin/direct-especialista/confirmar-documentos' && req.method === 'POST') {
      const deny = (status, error) => sendWebResponse(new Response(JSON.stringify({ error }), {
        status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow' }
      }), res);
      if (!context.admin) return deny(403, 'Solo la administradora puede confirmar documentos.');
      if (!await adminUnlocked(context.request, context.env)) return deny(423, 'Introduce tu código de fundadora en tu puerta de acceso.');
      const profileId = String(input?.profileId || '');
      if (!/^[0-9a-f-]{36}$/i.test(profileId)) return deny(400, 'Ficha no válida.');
      { const limited = await adminLimit(`direct-confirm:${context.user.id}:${profileId}`, 10); if (limited) return limited; }
      const serviceHeaders = { apikey: context.config.service, 'Content-Type': 'application/json' };
      if (!context.config.service.startsWith('sb_secret_')) serviceHeaders.Authorization = 'Bearer ' + context.config.service;
      const profUrl = new URL(context.config.url + '/rest/v1/profiles');
      profUrl.searchParams.set('select', 'id,role,approval_status,is_verified,sector,requires_license,registration_required,profile_data');
      profUrl.searchParams.set('id', 'eq.' + profileId); profUrl.searchParams.set('limit', '1');
      const profRes = await fetch(profUrl, { headers: serviceHeaders, cache: 'no-store' });
      const prof = profRes.ok ? (await profRes.json().catch(() => []))[0] : null;
      if (!prof || prof.role !== 'ESPECIALISTA') return deny(404, 'Esa ficha de Especialista no existe.');
      if (prof.approval_status === 'APPROVED' && prof.is_verified) return sendWebResponse(new Response(JSON.stringify({ ok: true, already: true, message: 'Ya estaba aprobado tras comprobar archivos en servidor.' }), { status: 200, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' } }), res);
      if (prof.approval_status !== 'PENDING') return deny(409, 'La ficha no está pendiente: decídela en Solicitudes o Personas, no por esta vía.');
      const required = ['identity','qualification','authorization','insurance','contract','catalogue'];
      if (prof.requires_license) required.push('license');
      const docsUrl = new URL(context.config.url + '/rest/v1/specialist_documents');
      docsUrl.searchParams.set('select', 'document_kind,object_path,size_bytes,mime_type');
      docsUrl.searchParams.set('specialist_id', 'eq.' + profileId);
      const docsRes = await fetch(docsUrl, { headers: serviceHeaders, cache: 'no-store' });
      if (!docsRes.ok) return deny(502, 'No pude comprobar los documentos en el servidor. No se aprueba a nadie.');
      const docs = await docsRes.json().catch(() => []);
      const listRes = await fetch(context.config.url + '/storage/v1/object/list/scp-specialist-documents', {
        method: 'POST', headers: serviceHeaders, cache: 'no-store',
        body: JSON.stringify({ prefix: profileId, limit: 100, offset: 0 })
      });
      if (!listRes.ok) return deny(502, 'No pude comprobar los archivos guardados. No se aprueba a nadie.');
      const objects = await listRes.json().catch(() => []);
      const objectNames = new Set((Array.isArray(objects) ? objects : []).filter(o => o && o.name && (o.metadata?.size > 0 || o.metadata?.mimetype)).map(o => o.name));
      const missing = required.filter(kind => {
        const row = docs.find(d => d.document_kind === kind);
        return !row || row.object_path !== profileId + '/' + kind + '.pdf' || !(row.size_bytes > 0) || !objectNames.has(kind + '.pdf');
      });
      if (missing.length) return deny(409, 'Faltan archivos comprobados en servidor (' + missing.join(', ') + '): la ficha sigue pendiente, sin aprobar ni marcar comprobada.');
      const patchUrl = new URL(context.config.url + '/rest/v1/profiles');
      patchUrl.searchParams.set('id', 'eq.' + profileId);
      patchUrl.searchParams.set('approval_status', 'eq.PENDING');
      const profileData = { ...(prof.profile_data || {}), identidadEstado: 'archivos_comprobados_en_servidor', documentosComprobadosServidor: true,
        atestacionFundadora: 'Archivos comprobados en servidor tras alta directa; proveedor profesional de identidad todavía no conectado.' };
      delete profileData.identityNumber; delete profileData.cpDocumentoId; delete profileData.documentoId;
      const patch = await fetch(patchUrl, { method: 'PATCH', headers: { ...serviceHeaders, Prefer: 'return=representation' }, cache: 'no-store',
        body: JSON.stringify({ approval_status: 'APPROVED', is_verified: true, profile_data: profileData }) });
      const rows = patch.ok ? await patch.json().catch(() => []) : [];
      if (!patch.ok || !rows.length) return deny(502, 'Archivos comprobados, pero no se pudo aprobar la ficha. Revisa Solicitudes.');
      return sendWebResponse(new Response(JSON.stringify({ ok: true, message: 'Documentos comprobados en servidor: Especialista aprobado en la fuente única.' }), { status: 200, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' } }), res);
    }
    const oldAdminAllowed = ['admin/unlock','admin/code-reset','admin/test-accounts','admin/signing/create'].includes(path) || path.startsWith('admin/test-accounts/');
    if (!oldAdminAllowed) {
      return sendWebResponse(new Response(JSON.stringify({ error: 'Panel antiguo cerrado y solo lectura. Decide en Solicitudes, Personas o Anuncios: una sola fuente de verdad.' }), {
        status: 409, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow' }
      }), res);
    }
    const response = await portalApi(context.request, context.env, path);
    return sendWebResponse(response, res);
  } catch (error) {
    return configResponse(res, error);
  }
}
