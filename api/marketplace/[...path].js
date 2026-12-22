import { marketApi } from '../../worker/marketplace.mjs';
import { ensureModuleASchema } from '../../worker/module-a-schema.mjs';
import { portalContext, sendWebResponse, configResponse } from '../_portal-runtime.js';

export default async function handler(req, res) {
  try {
    const pathname = new URL(req.url || '/', 'https://' + (req.headers.host || 'localhost')).pathname;
    const path = pathname.slice('/api/marketplace/'.length);
    const publicFeed = req.method === 'GET' && path === 'feed';
    const context = await portalContext(req, { allowNoSession: publicFeed });
    if (context.response) return sendWebResponse(context.response, res);
    if (path.startsWith('admin/') && !context.admin) {
      return sendWebResponse(new Response(JSON.stringify({ error: 'Solo la administradora puede realizar esta acción.' }), {
        status: 403,
        headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow' }
      }), res);
    }
    await ensureModuleASchema(context.env.DB);
    return sendWebResponse(await marketApi(context.request, context.env), res);
  } catch (error) {
    return configResponse(res, error);
  }
}
