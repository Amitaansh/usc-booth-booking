// The portal's web API. Each action takes a request and returns what to send back.
import * as R from '../public/rules.js';
import { getStore } from './store.js';
import { mailHealth, sendCode, sendBooking, USC } from './mail.js';
import { codeFor, codeHash, emailKey, open, same, seal, setCookie } from './session.js';

const { Stop, mail } = R, no = (m, s) => { throw new Stop(m, s); };
const ADMINS = () => (process.env.ADMIN_EMAILS || USC).split(',').map(mail).filter(Boolean), isAdmin = e => ADMINS().includes(mail(e));
const DAY = 86400, GONE = `This email is not on the registration list. Use the email from your registration form, or write to ${USC}`;
const kind = b => b.tier === 'gold' ? 'Gold double booth' : `${R.NAME[b.tier]} booth`;

function who(req, now, s) { const o = open(req.cookie, now); if (!o) no('Please sign in again', 401); if (o.r === 'usc') return isAdmin(o.e) ? o : no('Please sign in again', 401); const co = R.byEmail(s, o.e); if (!co) no('Please sign in again', 401); return { ...o, co }; }
async function mailBooking(S, id) {
  const s = await S.read(), b = s.bookings[id]; if (!b?.email) return; let ok = true;
  try { await sendBooking({ to: b.email, rep: b.rep, company: s.companies[b.co].name, booth: id, kind: kind(s.layout.find(k => k.id === id)) }); } catch (e) { ok = false; console.error('Confirmation email failed for', id, e.message); }
  await S.update(t => { const n = t.bookings[id]; if (n && n.co === b.co && n.at === b.at) n.mailed = ok; }); return ok;
}

export const actions = {
  // Public
  async plan(req, S, now) { const s = await S.read(); return { json: { ...R.live(s, now), now, layout: s.layout }, cache: 'public, s-maxage=5' }; },
  async live(req, S, now) { return { json: R.live(await S.read(), now), cache: 'public, s-maxage=2' }; },
  async code(req, S, now) {
    const email = mail(req.body.email), name = String(req.body.name || '').trim().slice(0, 80); if (!email) no('Enter your email', 400);
    if (!isAdmin(email)) { if (!name) no('Enter your name', 400); if (!R.byEmail(await S.read(), email)) no(GONE, 404); }
    const code = codeFor(); await S.code(emailKey(email), c => { c.sent = (c.sent || []).filter(t => now - t < 3600e3); if (c.sent.length && now - c.sent.at(-1) < 30e3) no('We just sent you a code. Give it half a minute, then ask again', 429); if (c.sent.length >= 8) no(`Too many codes for this email. Try again in an hour, or write to ${USC}`, 429); c.sent.push(now); c.hash = codeHash(email, code); c.until = now + 600e3; c.tries = 0; });
    try { await sendCode(email, isAdmin(email) ? 'USC' : name, code); } catch (e) { console.error('Code email failed', e.message); await S.code(emailKey(email), c => { delete c.hash; c.sent?.pop(); }); no(`We could not send the email. Please try again, or write to ${USC}`, 502); }
    return { json: { ok: true } };
  },
  async login(req, S, now) {
    const email = mail(req.body.email), code = String(req.body.code || '').replace(/\D/g, ''), admin = isAdmin(email), name = String(req.body.name || '').trim().slice(0, 80); if (!email || code.length !== 6) no('Enter the 6-digit code', 400);
    // The try is counted and saved before the answer is given, so guesses cannot be repeated for free.
    const r = await S.code(emailKey(email), c => { if (!c.hash && !c.usc) return 'none'; c.tries = (c.tries || 0) + 1; if (c.tries > 6) return 'many'; const h = codeHash(email, code), ok = c.hash && c.until > now && same(c.hash, h) || c.usc && c.uscUntil > now && same(c.usc, h); if (!ok) return (c.until || 0) > now || (c.uscUntil || 0) > now ? 'wrong' : 'old'; delete c.hash; delete c.usc; delete c.uscUntil; c.tries = 0; return 'ok'; });
    if (r !== 'ok') no({ wrong: 'That code does not match. Check the latest email', many: 'Too many tries. Ask for a new code', old: 'That code has expired. Ask for a new one', none: 'That code has been used or replaced. Ask for a new one' }[r], 401);
    const s = await S.read(), secs = admin ? DAY / 2 : DAY * 30; if (!admin && !R.byEmail(s, email)) no(GONE, 404);
    const o = { e: email, n: name, r: admin ? 'usc' : 'co', x: now + secs * 1000 }; return { json: admin ? R.adminView(s, now) : R.view(s, R.byEmail(s, email), now), cookie: setCookie(seal(o), secs, req.secure) };
  },
  async logout(req) { return { json: { ok: true }, cookie: setCookie('', 0, req.secure) }; },
  // Signed-in companies (and USC, for state)
  async state(req, S, now) { const s = await S.read(), me = who(req, now, s); return { json: me.r === 'usc' ? R.adminView(s, now) : { ...R.view(s, me.co, now), person: { name: me.n, email: me.e } } }; },
  async hold(req, S, now) { return company(req, S, now, (s, me) => R.hold(s, me.co, String(req.body.booth), now)); },
  async release(req, S, now) { return company(req, S, now, (s, me) => R.release(s, me.co, req.body.booth && String(req.body.booth))); },
  async confirm(req, S, now) { const id = String(req.body.booth), out = await company(req, S, now, (s, me) => R.confirm(s, me.co, id, { name: me.n, email: me.e }, now)); return { ...out, later: mailBooking(S, id) }; },
  // USC page
  async admin(req, S, now) {
    const s0 = await S.read(), me = who(req, now, s0), { op, ...a } = req.body; if (me.r !== 'usc') no('Only USC can do that', 403); let extra = {};
    if (op === 'mail') { if (!s0.bookings[a.id]?.email) no('There is no email address for that booking', 400); if (!await mailBooking(S, a.id)) no('The email did not go out. Check the sending account', 502); }
    else if (op === 'letin') { const email = mail(a.email); if (!R.byEmail(s0, email)) no('Add that email to a company first', 404); const code = codeFor(); await S.code(emailKey(email), c => { c.usc = codeHash(email, code); c.uscUntil = now + DAY * 1000; c.tries = 0; }); extra = { code }; }
    else if (Object.hasOwn(R.admin, op)) { const r = await S.update(s => R.admin[op](s, a, now)); if (r && typeof r === 'object') extra = r; if (op === 'assign' && r.mail) { const s = await S.read(); return { json: { ...R.adminView(s, now), ...extra }, later: mailBooking(S, r.booth) }; } }
    else no('Unknown action', 400);
    return { json: { ...R.adminView(await S.read(), now), ...extra } };
  },
};
async function company(req, S, now, fn) { let v; await S.update(s => { const me = who(req, now, s); if (me.r === 'usc') no('Sign in with a company email to pick a booth', 403); fn(s, me); s.rev++; v = R.view(s, me.co, now); s.rev--; }); return { json: v }; }

// /api/health says what is still missing in the setup, without showing any value.
async function health(now) {
  const e = process.env, raw = (e.FIREBASE_SERVICE_ACCOUNT || '').trim(), out = {};
  if (e.VERCEL && !raw) out.database = 'FIREBASE_SERVICE_ACCOUNT is missing';
  else { try { await (await getStore()).read(); out.database = 'ok'; } catch (x) { console.error('Health', x); out.database = x instanceof SyntaxError ? 'FIREBASE_SERVICE_ACCOUNT is not the whole JSON key file' : x.code === 5 ? 'Firestore is not turned on in this Firebase project yet' : x.code === 7 ? 'This key may not use Firestore. Turn on the Firestore API or make a new key' : x.code === 16 ? 'Firebase did not accept the key. Make a new one' : `Firestore did not answer (${x.code || x.name})`; } }
  out.sessions = !e.SESSION_SECRET ? 'SESSION_SECRET is missing' : e.SESSION_SECRET.length < 32 ? 'SESSION_SECRET is shorter than 32 characters' : 'ok'; out.email = await mailHealth(now); return { ready: Object.values(out).every(v => v === 'ok'), ...out };
}
const READ = ['plan', 'live', 'state', 'health'];
export async function handle(action, req) {
  try {
    if (!Object.hasOwn(actions, action) && action !== 'health') no('Not found', 404); const write = !READ.includes(action);
    if (write && req.method !== 'POST') no('Use POST', 405); if (!write && req.method !== 'GET') no('Use GET', 405);
    if (write && req.origin && new URL(req.origin).host !== req.host) no('Wrong site', 403);
    if (write && (!req.body || typeof req.body !== 'object')) no('Nothing was sent', 400);
    if (action === 'health') return { status: 200, json: await health(Date.now()) };
    const r = await actions[action](req, await getStore(), Date.now()); r.later &&= r.later.catch(e => console.error('After', action, e)); return { status: 200, ...r };
  } catch (e) { if (e instanceof Stop) return { status: e.status, json: { error: e.message } }; console.error(action, e); return { status: 500, json: { error: 'Something went wrong on our side. Please try again in a moment' } }; }
}
