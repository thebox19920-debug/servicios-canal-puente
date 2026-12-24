import { portalApi } from '../../worker/portal.mjs';
import { portalContext, sendWebResponse, syncAdminProfile, configResponse } from '../_portal-runtime.js';

export default async function handler(req, res) {
  let context;
  try {
    context = await portalContext(req);
    if (context.response) return sendWebResponse(context.response, res);
    const pathname = new URL(req.url || '/', 'https://' + (req.headers.host || 'localhost')).pathname;
    const path = pathname.slice('/api/portal/'.length);
    if (path.startsWith('admin/') && !context.admin) {
      return sendWebResponse(new Response(JSON.stringify({ error: 'Solo la administradora puede realizar esta acción.' }), {
        status: 403,
        headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow' }
      }), res);
    }
    const oldAdminAllowed = ['admin/unlock','admin/code-reset','admin/test-accounts','admin/signing/create'].includes(path) || path.startsWith('admin/test-accounts/') || path.startsWith('admin/documents/') || path.startsWith('admin/contract-drafts/');
    // Lista cerrada: rutas antiguas (register, dashboard, cases, signing suelto)
    // cerradas. Solo me, puerta admin, archivo admin de solo lectura y descargar
    // el contrato propio.
    const allowed = path === 'me' || oldAdminAllowed || (path.startsWith('contracts/') && req.method === 'GET');
    if (!allowed) {
      return sendWebResponse(new Response(JSON.stringify({ error: 'Ruta antigua cerrada. Usa tu cuenta Canal Puente: una sola fuente de verdad.' }), {
        status: 409, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow' }
      }), res);
    }
    if (path.startsWith('admin/') && !oldAdminAllowed) {
      return sendWebResponse(new Response(JSON.stringify({ error: 'Panel antiguo cerrado y solo lectura. Decide en Solicitudes, Personas o Anuncios: una sola fuente de verdad.' }), {
        status: 409, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow' }
      }), res);
    }
    const input = req.method === 'POST' && req.body && typeof req.body === 'object' && !Buffer.isBuffer(req.body) ? req.body : null;
    const response = await portalApi(context.request, context.env);
    return sendWebResponse(response, res);
  } catch (error) {
    return configResponse(res, error);
  }
}
