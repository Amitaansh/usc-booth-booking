// Local test server: the same site and API, bookings in .data/portal.json, emails printed here instead of sent.
import http from 'node:http'; import { readFile } from 'node:fs/promises'; import { extname, join, normalize } from 'node:path';
import { handle } from '../server/handlers.js'; import { outbox } from '../server/mail.js';
const T = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.woff2': 'font/woff2', '.txt': 'text/plain' }, root = new URL('../public/', import.meta.url).pathname.replace(/^\/([A-Z]:)/i, '$1');
const CSP = JSON.parse(await readFile(new URL('../vercel.json', import.meta.url), 'utf8')).headers[0].headers.find(h => h.key === 'Content-Security-Policy').value;
export const server = http.createServer(async (q, s) => {
  const u = new URL(q.url, 'http://x');
  if (u.pathname.startsWith('/api/')) {
    let raw = ''; for await (const c of q) raw += c; let body; try { body = raw ? JSON.parse(raw) : undefined; } catch { }
    const r = await handle(u.pathname.slice(5), { method: q.method, body, cookie: q.headers.cookie, origin: q.headers.origin, host: q.headers.host, secure: false }); await r.later;
    for (const m of outbox.splice(0)) if (!process.env.QUIET) console.log(`\nEmail to ${m.to}${m.cc ? `, cc ${m.cc}` : ''}\n${m.subject}`); else server.sent.push(m);
    if (r.cookie) s.setHeader('Set-Cookie', r.cookie); s.writeHead(r.status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }); return s.end(JSON.stringify(r.json));
  }
  const p = normalize(join(root, u.pathname === '/' || u.pathname === '/demo' ? 'index.html' : decodeURIComponent(u.pathname))); if (!p.startsWith(normalize(root))) { s.writeHead(403); return s.end(); }
  try { const d = await readFile(p); s.writeHead(200, { 'Content-Type': T[extname(p)] || 'application/octet-stream', 'Content-Security-Policy': CSP }); s.end(d); } catch { s.writeHead(404); s.end(); }
}); server.sent = [];
const port = +(process.env.PORT ?? 3000); server.listen(port, '127.0.0.1', () => { if (!process.env.QUIET) console.log(`Portal running at http://localhost:${server.address().port}`); });
