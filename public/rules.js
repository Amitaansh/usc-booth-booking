// Every booking rule lives here. The server and the draft both run this file, so they cannot disagree.
import { LAYOUT } from './layout.js';

export const RANK = { standard: 0, silver: 1, gold: 2 }, TIERS = ['gold', 'silver', 'standard'], NAME = { gold: 'Gold', silver: 'Silver', standard: 'Standard' };
export const HOLD = 180000, OPENS = '2027-01-06T10:00:00+08:00';
export class Stop extends Error { constructor(m, status = 409) { super(m); this.status = status; } }
const stop = (m, s) => { throw new Stop(m, s); };
export const mail = e => String(e || '').trim().toLowerCase();
const text = (v, n = 120) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, n);

export const fresh = () => ({ rev: 1, opensAt: Date.parse(OPENS), closesAt: null, layout: LAYOUT.map(b => ({ ...b })), companies: {}, bookings: {}, holds: {} });
// A new plan in layout.js takes over by itself, but never once USC has edited the plan or anyone has booked:
// booth numbers can change between plans, so that would move companies without telling them.
export const current = s => { if (!s.edited && !Object.keys(s.bookings).length && JSON.stringify(s.layout.map(b => [b.id, b.x, b.y, b.a, b.f, b.tier, b.w, b.h])) !== JSON.stringify(LAYOUT.map(b => [b.id, b.x, b.y, b.a, b.f, b.tier, b.w, b.h]))) { s.layout = LAYOUT.map(b => ({ ...b })); s.holds = {}; } return s; };
const booth = (s, id) => s.layout.find(b => b.id === id) || stop(`There is no booth ${text(id, 8)} on the plan`, 404);
export const byEmail = (s, e) => { e = mail(e); return e && Object.keys(s.companies).find(id => s.companies[id].people.some(p => p.email === e)) || null; };
export const bookingOf = (s, co) => Object.keys(s.bookings).find(id => s.bookings[id].co === co) || null;
const liveHold = (s, id, now) => s.holds[id] && s.holds[id].until > now ? s.holds[id] : null;
const tidy = (s, now) => { for (const id in s.holds) if (s.holds[id].until <= now) delete s.holds[id]; };
export const allowed = (tier, b) => b.tier !== 'usc' && RANK[b.tier] <= RANK[tier];
export const openState = (s, now) => now < s.opensAt ? 'soon' : s.closesAt && now >= s.closesAt ? 'closed' : 'open';

// What anyone can see: which booths are gone or on hold, never who has them.
export const live = (s, now) => ({ rev: s.rev, opensAt: s.opensAt, closesAt: s.closesAt, taken: Object.keys(s.bookings), held: Object.fromEntries(Object.entries(s.holds).filter(([, h]) => h.until > now).map(([k, h]) => [k, h.until])) });
// What one signed-in company sees.
export function view(s, co, now) {
  const c = s.companies[co], b = bookingOf(s, co), h = Object.keys(s.holds).find(id => s.holds[id].co === co && s.holds[id].until > now);
  return { ...live(s, now), now, layout: s.layout, company: { name: c.name, tier: c.tier }, booking: b ? { booth: b, rep: s.bookings[b].rep, email: s.bookings[b].email } : null, hold: h ? { booth: h, until: s.holds[h].until } : null };
}

function check(s, co, id, now) {
  const c = s.companies[co] || stop('Your company is no longer on the list. Please email eceusc@nus.edu.sg', 403), o = openState(s, now);
  if (o === 'soon') stop('Booking has not opened yet'); if (o === 'closed') stop('Booking has closed. Please email eceusc@nus.edu.sg');
  const own = bookingOf(s, co); if (own) stop(`${c.name} already has booth ${own}`);
  const b = booth(s, id); if (b.tier === 'usc') stop('That is a registration counter'); if (!allowed(c.tier, b)) stop(`${id} is reserved for ${NAME[b.tier]} sponsors`, 403);
  if (s.bookings[id]) stop(`${id} was just taken`); const h = liveHold(s, id, now); if (h && h.co !== co) stop(`Another company is confirming ${id} right now`);
  return b;
}
export function hold(s, co, id, now) { check(s, co, id, now); tidy(s, now); const mine = s.holds[id]; for (const k in s.holds) if (s.holds[k].co === co && k !== id) delete s.holds[k]; s.holds[id] = mine || { co, until: now + HOLD }; return s.holds[id]; }
export function release(s, co, id) { for (const k in s.holds) if (s.holds[k].co === co && (!id || k === id)) delete s.holds[k]; }
export function confirm(s, co, id, who, now) { check(s, co, id, now); release(s, co); delete s.holds[id]; return s.bookings[id] = { co, rep: text(who.name) || 'Company representative', email: mail(who.email), at: now, mailed: null }; }

/* ---------- USC only ---------- */
export const admin = {
  assign(s, { co, id }, now) { const c = s.companies[co] || stop('That company is not on the list', 404), b = booth(s, id); if (b.tier === 'usc') stop('That is a registration counter'); if (s.bookings[id]) stop(`${id} already belongs to ${s.companies[s.bookings[id].co]?.name || 'another company'}`);
    const from = bookingOf(s, co), old = from && s.bookings[from]; if (from) delete s.bookings[from]; release(s, co); delete s.holds[id]; const p = old || { rep: c.people[0]?.name || '', email: c.people[0]?.email || '' };
    s.bookings[id] = { co, rep: p.rep, email: p.email, at: now, mailed: null, usc: true }; return { booth: id, from, mail: !!p.email }; },
  free(s, { id }) { if (!s.bookings[id] && !s.holds[id]) stop(`${id} is already free`); delete s.bookings[id]; delete s.holds[id]; },
  company(s, { id, name, tier, people }) {
    name = text(name) || stop('Enter the company name', 400); if (!(tier in RANK)) stop('Choose a tier', 400);
    const seen = new Set(), list = (people || []).map(p => ({ name: text(p.name), email: mail(p.email) })).filter(p => p.email && !seen.has(p.email) && seen.add(p.email)); for (const p of list) { if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(p.email)) stop(`${p.email} is not a complete email address`, 400); const o = byEmail(s, p.email); if (o && o !== id) stop(`${p.email} is already used by ${s.companies[o].name}`); }
    if (!list.length) stop('Add at least one email, so they can sign in', 400);
    if (id && !s.companies[id]) stop('That company is no longer on the list', 404);
    const at = id && bookingOf(s, id); if (at && !allowed(tier, booth(s, at))) stop(`${name} has ${at}, which is a ${NAME[booth(s, at).tier]} booth. Move them first`);
    if (!id) { const base = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'company'; id = base; for (let n = 2; s.companies[id]; n++) id = `${base}-${n}`; }
    s.companies[id] = { name, tier, people: list }; return id; },
  remove(s, { id }) { if (!s.companies[id]) stop('That company is no longer on the list', 404); const b = bookingOf(s, id); if (b) stop(`${s.companies[id].name} still has ${b}. Release it first`); release(s, id); delete s.companies[id]; },
  // Rows from the registration form. New companies are added; for ones already listed, only new emails are added, so tiers set by hand stay.
  import(s, { rows }) { let added = 0, updated = 0; const skipped = [];
    for (const r of rows || []) { const name = text(r.name), email = mail(r.email); if (!name || !email) { skipped.push(name || email || 'empty row'); continue; }
      const key = n => n.toLowerCase().replace(/[^a-z0-9]/g, ''), id = Object.keys(s.companies).find(k => key(s.companies[k].name) === key(name)) || byEmail(s, email);
      try { if (!id) { admin.company(s, { name, tier: r.tier in RANK ? r.tier : 'standard', people: [{ name: r.person, email }] }); added++; }
        else if (!s.companies[id].people.some(p => p.email === email)) { const c = s.companies[id]; admin.company(s, { id, name: c.name, tier: c.tier, people: [...c.people, { name: r.person, email }] }); updated++; } } catch (e) { if (!(e instanceof Stop)) throw e; skipped.push(`${name}: ${e.message}`); } }
    return { added, updated, skipped }; },
  times(s, { opensAt, closesAt }) { const o = Number(opensAt), c = closesAt ? Number(closesAt) : null; if (!Number.isFinite(o) || o <= 0) stop('Set when booking opens', 400); if (c !== null && !(c > o)) stop('Booking has to close after it opens', 400); s.opensAt = o; s.closesAt = c; },
  layout(s, { booths }) {
    const seen = new Set(), num = (v, a, b) => Number.isFinite(+v) ? Math.max(a, Math.min(b, Math.round(+v * 10) / 10)) : stop('The plan has a booth without a position', 400);
    const next = (Array.isArray(booths) && booths.length && booths.length <= 120 ? booths : stop('The plan is empty', 400)).map(b => { const id = text(b.id, 6).toUpperCase(); if (!/^[A-Z][A-Z0-9]*$/.test(id)) stop(`"${id}" is not a booth number. Use something like T30`, 400); if (seen.has(id)) stop(`There are two booths called ${id}`, 400); seen.add(id); if (!(b.tier in RANK) && b.tier !== 'usc') stop(`Choose a tier for ${id}`, 400);
      return { id, x: num(b.x, 150, 2020), y: num(b.y, 100, 1290), a: num(b.a, -360, 360), f: +b.f < 0 ? -1 : 1, tier: b.tier, w: num(b.w, 40, 300), h: num(b.h, 30, 120) }; });
    for (const id in s.bookings) { const b = next.find(k => k.id === id), c = s.companies[s.bookings[id].co]; if (!b) stop(`${id} belongs to ${c?.name}. Move them before removing or renaming it`); if (b.tier === 'usc') stop(`${id} belongs to ${c?.name}, so it cannot become a counter`); }
    s.layout = next; s.edited = true; for (const id in s.holds) if (!seen.has(id)) delete s.holds[id]; },
};
export const adminView = (s, now) => ({ role: 'usc', now, rev: s.rev, opensAt: s.opensAt, closesAt: s.closesAt, layout: s.layout, companies: s.companies, bookings: s.bookings, holds: live(s, now).held });
