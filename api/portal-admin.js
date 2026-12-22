import { portalApi } from '../worker/portal.mjs';
import { marketApi } from '../worker/marketplace.mjs';
import { ensureModuleASchema } from '../worker/module-a-schema.mjs';
import { adminUnlocked } from '../worker/admin-access.mjs';
import { portalContext, sendWebResponse, syncAdminProfile, configResponse } from './_portal-runtime.js';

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
      if (marketPath.startsWith('admin/') && !context.admin) {
        return sendWebResponse(new Response(JSON.stringify({ error: 'Solo la administradora puede realizar esta acción.' }), {
          status: 403,
          headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow' }
        }), res);
      }
      if (publicFeed) {
        const db = context.env.DB, items = [];
        try {
          const reqs = (await db.prepare("SELECT id,sector,service_title,description,city,budget_cents,created_at FROM service_requests WHERE status='PUBLISHED' ORDER BY created_at DESC LIMIT 100").all()).results;
          for (const r of reqs) items.push({ id: r.id, kind: 'demand', title: r.service_title, sector: r.sector, city: r.city, details: r.description, priceCents: r.budget_cents, createdAt: r.created_at });
        } catch {}
        try {
          const offs = (await db.prepare("SELECT id,sector,service_title,description,city,fixed_fee_cents,public_name,created_at FROM specialist_offers WHERE status='PUBLISHED' ORDER BY created_at DESC LIMIT 100").all()).results;
          for (const o of offs) items.push({ id: o.id, kind: 'offer', title: o.service_title, sector: o.sector, city: o.city, details: o.description, priceCents: o.fixed_fee_cents, publicName: o.public_name || 'Especialista verificado', createdAt: o.created_at });
        } catch {}
        try {
          const rows = (await db.prepare("SELECT id,kind,title,sector,city,details,fixed_price_cents,public_name,created_at FROM scp_marketplace_listings WHERE status='published' ORDER BY created_at DESC LIMIT 100").all()).results;
          for (const r of rows) items.push({ id: r.id, kind: r.kind, title: r.title, sector: r.sector, city: r.city, details: r.details, priceCents: r.fixed_price_cents, publicName: r.public_name || '', createdAt: r.created_at });
        } catch {}
        return sendWebResponse(new Response(JSON.stringify({ items, visibility: 'Solo anuncios aceptados en Administración Canal Puente.' }), {
          status: 200, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }
        }), res);
      }
      const marketUrl = new URL(context.request.url);
      marketUrl.pathname = '/api/marketplace/' + marketPath;
      marketUrl.searchParams.delete('__scp_market');
      const method = context.request.method;
      const marketRequest = new Request(marketUrl, {
        method,
        headers: context.request.headers,
        ...(method === 'GET' || method === 'HEAD' ? {} : { body: await context.request.arrayBuffer() })
      });
      await ensureModuleASchema(context.env.DB);
      return sendWebResponse(await marketApi(marketRequest, context.env), res);
    }
    const path = url.searchParams.get('__scp_path') || '';
    if (!/^admin\/[a-z0-9-]+(?:\/[a-z0-9-]+)*$/i.test(path)) {
      return sendWebResponse(new Response(JSON.stringify({ error: 'Ruta de administración no disponible.' }), {
        status: 404,
        headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow' }
      }), res);
    }

    const input = req.method === 'POST' && req.body && typeof req.body === 'object' && !Buffer.isBuffer(req.body) ? req.body : null;
    if (path === 'admin/request-review' && req.method === 'POST') {
      const deny = (status, error) => sendWebResponse(new Response(JSON.stringify({ error }), {
        status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow' }
      }), res);
      if (!context.admin) return deny(403, 'Solo la administradora puede revisar anuncios.');
      if (!await adminUnlocked(context.request, context.env)) return deny(423, 'Introduce tu código de fundadora en tu puerta de acceso.');
      const id = String(input?.id || ''), status = String(input?.status || ''), reason = String(input?.reason || '').trim().slice(0, 1500);
      if (!/^[0-9a-f-]{36}$/i.test(id) || !['PUBLISHED', 'REJECTED', 'PAUSED'].includes(status)) return deny(400, 'Anuncio o decisión no válidos.');
      if (status === 'REJECTED' && !reason) return deny(400, 'Escribe el motivo del rechazo: queda registrado y el anuncio no sale.');
      const db = context.env.DB;
      try { await db.prepare("ALTER TABLE service_requests ADD COLUMN IF NOT EXISTS admin_review_note TEXT NOT NULL DEFAULT ''").run(); } catch {}
      const found = await db.prepare('SELECT id,status,budget_cents FROM service_requests WHERE id=?').bind(id).first();
      if (!found) return deny(404, 'Ese anuncio no existe.');
      if (status === 'PUBLISHED' && !found.budget_cents) return deny(409, 'Falta el presupuesto cerrado: no puede salir en inicio sin precio.');
      await db.prepare('UPDATE service_requests SET status=?,admin_review_note=?,updated_at=CURRENT_TIMESTAMP WHERE id=?')
        .bind(status, status === 'REJECTED' ? reason : '', id).run();
      return sendWebResponse(new Response(JSON.stringify({ ok: true, status, message: status === 'PUBLISHED' ? 'Anuncio aceptado: ya sale en inicio.' : status === 'PAUSED' ? 'Anuncio dado de baja: ya no sale en inicio.' : 'Anuncio rechazado con motivo registrado. No sale.' }), {
        status: 200, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow' }
      }), res);
    }
    const response = await portalApi(context.request, context.env, path);
    if (response.ok && path === 'admin/access' && input) {
      const status = input.action === 'approve' ? 'APPROVED' : input.action === 'deny' ? 'REJECTED' : input.action === 'block' ? 'SUSPENDED' : '';
      if (status) await syncAdminProfile(context, input.email, { approval_status: status });
    }
    if (response.ok && path === 'admin/activate' && input) {
      await syncAdminProfile(context, input.email, { role: 'ESPECIALISTA', approval_status: 'APPROVED', is_verified: true });
    }
    return sendWebResponse(response, res);
  } catch (error) {
    return configResponse(res, error);
  }
}
