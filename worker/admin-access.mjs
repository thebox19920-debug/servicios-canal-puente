const adminHex = bytes => [...bytes].map(b => b.toString(16).padStart(2, '0')).join('');
async function adminHash(value) {
  return adminHex(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value))));
}
function adminSame(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}
async function adminMac(value, secret) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return adminHex(new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(value))));
}
const adminJson = (body, status = 200, headers = {}) => Response.json(body, {
  status,
  headers: { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow', ...headers }
});
async function ensureAdminCodeTable(env) {
  await env.DB.prepare(`CREATE TABLE IF NOT EXISTS portal_admin_codes (
    actor_id TEXT PRIMARY KEY NOT NULL,
    code_hash TEXT NOT NULL,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`).run();
}
async function adminAttempt(env, actor, now) {
  const window = Math.floor(now / 900000);
  return env.DB.prepare(`INSERT INTO portal_admin_attempts AS attempt_row(actor_id,window_id,attempts)
    VALUES (?,?,1)
    ON CONFLICT(actor_id) DO UPDATE SET
      attempts=CASE WHEN attempt_row.window_id=excluded.window_id THEN attempt_row.attempts+1 ELSE 1 END,
      window_id=excluded.window_id
    RETURNING attempt_row.attempts`).bind(actor, window).first();
}
async function issueAdminUnlock(who, env, now) {
  const data = btoa(JSON.stringify({ id: who, exp: now + 1800000, nonce: crypto.randomUUID() }))
    .replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
  const token = data + '.' + await adminMac(data, env.ADMIN_SESSION_SECRET);
  return 'lp_admin_unlock=' + token + '; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=1800';
}
async function adminUnlocked(req, env, now = Date.now()) {
  if (!env.ADMIN_SESSION_SECRET) return false;
  const raw = req.headers.get('Cookie')?.match(/(?:^|;\s*)lp_admin_unlock=([A-Za-z0-9_-]+\.[a-f0-9]{64})(?:;|$)/)?.[1];
  if (!raw) return false;
  try {
    const [encoded, signature] = raw.split('.');
    if (!adminSame(signature, await adminMac(encoded, env.ADMIN_SESSION_SECRET))) return false;
    const data = JSON.parse(atob(encoded.replace(/-/g, '+').replace(/_/g, '/')));
    return data.id === req.headers.get('oai-authenticated-user-id') &&
      Number.isSafeInteger(data.exp) && data.exp > now && data.exp <= now + 1800000;
  } catch { return false; }
}
async function readAdminInput(req) {
  const raw = await req.text();
  if (raw.length > 2048) throw Error('too-large');
  return JSON.parse(raw);
}
async function adminUnlock(req, env, now = Date.now()) {
  if (!env.ADMIN_SESSION_SECRET || !env.DB) return adminJson({ error: 'El acceso con código no está configurado.' }, 503);
  let input;
  try { input = await readAdminInput(req); } catch { return adminJson({ error: 'Solicitud no válida.' }, 400); }
  const who = req.headers.get('oai-authenticated-user-id');
  if (!who) return adminJson({ error: 'Inicia sesión de nuevo.' }, 401);
  const count = await adminAttempt(env, who, now);
  if (count.attempts > 5) return adminJson({ error: 'Demasiados intentos. Espera 15 minutos antes de volver a probar.' }, 429, { 'Retry-After': '900' });
  const code = typeof input.code === 'string' ? input.code.replace(/\s/g, '') : '';
  if (!/^\d{8}$/.test(code)) return adminJson({ error: 'Código incorrecto.' }, 403);

  await ensureAdminCodeTable(env);
  const saved = await env.DB.prepare('SELECT code_hash FROM portal_admin_codes WHERE actor_id=?').bind(who).first();
  const valid = saved?.code_hash
    ? adminSame(await adminMac('canal-puente-founder-code:' + who + ':' + code, env.ADMIN_SESSION_SECRET), saved.code_hash)
    : !!env.ADMIN_CODE_HASH && adminSame(await adminHash(code), env.ADMIN_CODE_HASH);
  if (!valid) return adminJson({ error: 'Código incorrecto.' }, 403);
  return adminJson({ unlocked: true, url: '/administracion.html' }, 200, { 'Set-Cookie': await issueAdminUnlock(who, env, now) });
}
async function verifyCurrentPassword(req, env, password) {
  const email = req.headers.get('oai-authenticated-user-email')?.trim().toLowerCase();
  const url = String(env.SUPABASE_URL || '').replace(/\/$/, '');
  const anon = env.SUPABASE_ANON_KEY || '';
  if (!email || !/^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(url) || !anon) return false;
  const response = await fetch(url + '/auth/v1/token?grant_type=password', {
    method: 'POST',
    headers: { apikey: anon, 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
    cache: 'no-store',
    signal: AbortSignal.timeout(8000)
  });
  return response.ok;
}
async function adminCodeReset(req, env, now = Date.now()) {
  if (!env.ADMIN_SESSION_SECRET || !env.DB) return adminJson({ error: 'El acceso con código no está configurado.' }, 503);
  let input;
  try { input = await readAdminInput(req); } catch { return adminJson({ error: 'Solicitud no válida.' }, 400); }
  const who = req.headers.get('oai-authenticated-user-id');
  if (!who) return adminJson({ error: 'Inicia sesión de nuevo.' }, 401);
  const count = await adminAttempt(env, who + ':code-reset', now);
  if (count.attempts > 5) return adminJson({ error: 'Demasiados intentos. Espera 15 minutos antes de volver a probar.' }, 429, { 'Retry-After': '900' });

  const code = typeof input.code === 'string' ? input.code.replace(/\s/g, '') : '';
  const repeated = typeof input.codeRepeat === 'string' ? input.codeRepeat.replace(/\s/g, '') : '';
  const password = typeof input.password === 'string' ? input.password : '';
  if (!/^\d{8}$/.test(code) || code !== repeated) {
    return adminJson({ error: 'El código nuevo debe tener 8 números y coincidir las dos veces.' }, 400);
  }
  if (/^(\d)\1{7}$/.test(code) || code === '12345678' || code === '87654321') {
    return adminJson({ error: 'Ese código es demasiado fácil de adivinar. Elige otros 8 números.' }, 400);
  }
  if (!password || password.length > 512) return adminJson({ error: 'Escribe tu contraseña actual para crear el código nuevo.' }, 400);

  let passwordOk = false;
  try { passwordOk = await verifyCurrentPassword(req, env, password); } catch { passwordOk = false; }
  if (!passwordOk) return adminJson({ error: 'Contraseña actual incorrecta. No se ha cambiado tu código.' }, 403);

  await ensureAdminCodeTable(env);
  const codeHash = await adminMac('canal-puente-founder-code:' + who + ':' + code, env.ADMIN_SESSION_SECRET);
  await env.DB.prepare(`INSERT INTO portal_admin_codes(actor_id,code_hash,updated_at)
    VALUES (?,?,CURRENT_TIMESTAMP)
    ON CONFLICT(actor_id) DO UPDATE SET code_hash=excluded.code_hash,updated_at=CURRENT_TIMESTAMP`)
    .bind(who, codeHash).run();
  await env.DB.prepare('DELETE FROM portal_admin_attempts WHERE actor_id IN (?,?)').bind(who, who + ':code-reset').run();
  return adminJson({ ok: true, unlocked: true, url: '/administracion.html', message: 'Código nuevo creado y guardado. Entrando en tu administración…' }, 200, {
    'Set-Cookie': await issueAdminUnlock(who, env, now)
  });
}
export { adminUnlocked, adminUnlock, adminCodeReset };
