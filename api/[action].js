// Vercel entry point: /api/state, /api/hold, /api/confirm and so on.
import { waitUntil } from '@vercel/functions';
import { handle } from '../server/handlers.js';
export default async function (req, res) {
  const h = req.headers, r = await handle(String(req.query.action), { method: req.method, body: req.body, cookie: h.cookie, origin: h.origin, host: h['x-forwarded-host'] || h.host, secure: true });
  if (r.later) waitUntil(r.later); if (r.cookie) res.setHeader('Set-Cookie', r.cookie); res.setHeader('Cache-Control', r.status === 200 && r.cache || 'no-store'); res.status(r.status).json(r.json);
}
