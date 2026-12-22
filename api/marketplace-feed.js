import { portalContext, sendWebResponse, configResponse } from './_portal-runtime.js';

export default async function handler(req, res) {
  try {
    const context = await portalContext(req, { allowNoSession: true });
    if (context.response) return sendWebResponse(context.response, res);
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
  } catch (error) { return configResponse(res, error); }
}
