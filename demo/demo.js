// Draft only: a pretend server with made-up companies, running the real booking rules in the browser. Not part of the live portal.
import * as R from './rules.js';
const seat = [['T4', 3], ['T5', 9], ['T11', 10], ['T18', 11], ['G2', 1], ['S3', 4], ['T24', 12], ['T1', 13], ['T28', 14]], first = ['Alicia', 'Ben', 'Chloe', 'Daniel', 'Elaine', 'Farid', 'Grace', 'Haziq', 'Ivy', 'Jun Wei', 'Kavya', 'Leon'];
let s, me = null, asked = null; const tierOf = i => i < 4 ? 'gold' : i < 9 ? 'silver' : 'standard', cid = i => `sample-company-${i + 1}`;
function reset() {
  const plan = s?.layout; s = R.fresh(); if (plan) s.layout = plan; s.opensAt = Date.now() - 3600e3; for (let i = 0; i < 36; i++) s.companies[cid(i)] = { name: `Sample Company ${i + 1}`, tier: tierOf(i), people: [{ name: `${first[i % 12]} (sample)`, email: `rep@sample${i + 1}.com` }] };
  seat.filter(([b]) => s.layout.some(k => k.id === b)).forEach(([b, i], n) => { const p = s.companies[cid(i)].people[0]; s.bookings[b] = { co: cid(i), rep: p.name, email: p.email, at: Date.now() - (50 - n * 4) * 60000, mailed: n !== 6 }; });
}
reset();
// Other companies booking while you look around.
setInterval(() => { if (document.hidden || !me || me.usc || Date.now() < s.opensAt || Object.keys(s.bookings).length > 20) return; const co = Object.keys(s.companies).filter(c => c !== me.co && !R.bookingOf(s, c) && s.companies[c].tier === 'standard'), f = s.layout.filter(b => b.tier === 'standard' && !s.bookings[b.id] && !s.holds[b.id]); if (!co.length || !f.length) return; const c = co[Math.random() * co.length | 0], b = f[Math.random() * f.length | 0]; R.confirm(s, c, b.id, s.companies[c].people[0], Date.now()); s.bookings[b.id].mailed = true; s.rev++; }, 7000);
const wait = ms => new Promise(r => setTimeout(r, ms)), need = () => { if (!me) throw new R.Stop('Please sign in', 401); };
const mine = () => ({ ...R.view(s, me.co, Date.now()), person: { name: me.name, email: me.email } });
export async function call(a, body = {}) {
  await wait(a === 'live' ? 0 : 180); const now = Date.now();
  if (a === 'plan') return { ...R.live(s, now), now, layout: s.layout, opensAt: Date.parse(R.OPENS) };
  if (a === 'live') return R.live(s, now);
  if (a === 'state') { need(); return me.usc ? R.adminView(s, now) : mine(); }
  if (a === 'code') { asked = body; return { ok: true }; }
  if (a === 'login') {
    if (R.mail(body.email) === 'eceusc@nus.edu.sg') { me = { usc: true }; s.opensAt = Date.parse(R.OPENS); return R.adminView(s, now); }
    const soon = body.as === 'soon', co = cid(body.as === 'gold' ? 2 : body.as === 'silver' ? 6 : 20); reset(); if (soon) { s.bookings = {}; s.opensAt = Date.parse(R.OPENS); } s.rev += 100; me = { co, name: body.name || 'Alex Tan', email: body.email || 'alex@company.com' }; return mine();
  }
  if (a === 'logout') { me = null; reset(); return { ok: true }; } need();
  if (a === 'admin') { const { op, ...x } = body; if (op === 'mail') s.bookings[x.id].mailed = true; else if (op !== 'letin') { const c = structuredClone(s), r = R.admin[op](c, x, now); c.rev++; s = c; if (op === 'assign') { s.bookings[x.id].mailed = true; } return { ...R.adminView(s, now), ...(r && typeof r === 'object' ? r : {}) }; } return { ...R.adminView(s, now), ...(op === 'letin' ? { code: '402179' } : {}) }; }
  const c = structuredClone(s); if (a === 'hold') R.hold(c, me.co, body.booth, now); else if (a === 'release') R.release(c, me.co); else if (a === 'confirm') R.confirm(c, me.co, body.booth, me, now); c.rev++; s = c; return mine();
}
