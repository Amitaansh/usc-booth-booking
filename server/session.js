// Signed sign-in cookies and login codes. Nothing here can be read or forged without SESSION_SECRET.
import { createHmac, randomInt, timingSafeEqual } from 'node:crypto';
const secret = () => { const s = process.env.SESSION_SECRET || ''; if (s.length < 32) { if (process.env.VERCEL) throw Error('SESSION_SECRET must be at least 32 characters'); return 'local-testing-only-secret-not-for-real-use'; } return s; };
const sig = v => createHmac('sha256', secret()).update(v).digest('base64url');
export const same = (a, b) => { const x = Buffer.from(String(a)), y = Buffer.from(String(b)); return x.length === y.length && timingSafeEqual(x, y); };
export const codeFor = () => String(randomInt(0, 1e6)).padStart(6, '0');
export const codeHash = (email, code) => sig(`code|${email}|${code}`);
export const emailKey = email => sig(`email|${email}`);
export const seal = o => { const b = Buffer.from(JSON.stringify(o)).toString('base64url'); return `${b}.${sig('session|' + b)}`; };
export function open(cookie, now) {
  const t = /(?:^|;\s*)icf=([^;]+)/.exec(cookie || '')?.[1]; if (!t) return null; const [b, s] = t.split('.'); if (!b || !s || !same(s, sig('session|' + b))) return null;
  try { const o = JSON.parse(Buffer.from(b, 'base64url').toString('utf8')); return o.x > now ? o : null; } catch { return null; }
}
export const setCookie = (v, seconds, secure) => `icf=${v}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${seconds}${secure ? '; Secure' : ''}`;
