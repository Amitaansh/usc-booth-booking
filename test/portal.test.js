// Runs the whole API the way companies and USC will use it. Uses a throwaway file, or the Firestore emulator when it is running.
import test, { before } from 'node:test'; import assert from 'node:assert/strict'; import { rm } from 'node:fs/promises';
process.env.PORTAL_FILE = '.data/test.json'; delete process.env.SMTP_USER; await rm('.data/test.json', { force: true });
const { handle } = await import('../server/handlers.js'), { outbox } = await import('../server/mail.js'), { getStore } = await import('../server/store.js');
const S = await getStore(), QU = console.error; console.error = () => { };
const call = async (a, body, cookie, x = {}) => { const get = ['plan', 'live', 'state'].includes(a), r = await handle(a, { method: get ? 'GET' : 'POST', body: body || {}, cookie, host: 'h', secure: true, ...x }); await r.later; return r; };
const codeIn = to => outbox.filter(m => m.to === to).at(-1)?.subject.slice(0, 6), jar = r => r.cookie.split(';')[0];
const signIn = async (email, name = 'Rep') => { const a = await call('code', { email, name }); assert.equal(a.status, 200, JSON.stringify(a.json)); const r = await call('login', { email, name, code: codeIn(email) }); assert.equal(r.status, 200, JSON.stringify(r.json)); return jar(r); };
let usc; const adm = (op, a) => call('admin', { op, ...a }, usc);
const opened = { opensAt: Date.now() - 1000, closesAt: null };

before(async () => { const { fresh } = await import('../public/rules.js'); await S.update(s => { for (const k of Object.keys(s)) delete s[k]; Object.assign(s, fresh()); }); usc = await signIn('eceusc@nus.edu.sg', ''); });

test('USC signs in with its own inbox and can import companies', async () => {
  const rows = [...Array(36)].map((_, i) => ({ name: `Company ${i + 1}`, person: `Rep ${i + 1}`, email: `Rep${i + 1}@C${i + 1}.com `, tier: i < 4 ? 'gold' : i < 9 ? 'silver' : '' })); rows.push({ ...rows[20], email: 'second@c21.com' });
  const r = await adm('import', { rows }); assert.equal(r.status, 200); assert.equal(r.json.added, 36); assert.equal(r.json.updated, 1); assert.equal(Object.keys(r.json.companies).length, 36); assert.equal(r.json.companies['company-21'].people.length, 2);
});
test('the plan matches the PDF and no booths overlap', async () => {
  const { LAYOUT } = await import('../public/layout.js'), n = t => LAYOUT.filter(b => b.tier === t).length; assert.deepEqual([n('standard'), n('silver'), n('gold'), n('usc')], [27, 5, 4, 4]); assert.equal(new Set(LAYOUT.map(b => b.id)).size, 40);
  const inside = (b, x, y) => { const r = b.a * Math.PI / 180, dx = x - b.x, dy = y - b.y; return Math.abs(dx * Math.cos(r) + dy * Math.sin(r)) < b.w / 2 && Math.abs(-dx * Math.sin(r) + dy * Math.cos(r)) < b.h / 2; };
  for (const b of LAYOUT) for (const c of LAYOUT) if (b !== c) for (let u = -1; u <= 1; u += .25) for (let v = -1; v <= 1; v += .5) { const r = b.a * Math.PI / 180, x = u * b.w / 2, y = v * b.h / 2; assert.ok(!inside(c, b.x + x * Math.cos(r) - y * Math.sin(r), b.y + x * Math.sin(r) + y * Math.cos(r)), `${b.id} overlaps ${c.id}`); }
});
test('a new plan replaces the old one only while nothing is booked or edited', async () => {
  const { current, fresh } = await import('../public/rules.js'), old = () => { const s = fresh(); s.layout = s.layout.filter(b => b.id !== 'S5'); s.companies.x = { name: 'X', tier: 'gold', people: [] }; return s; }, has = s => current(s).layout.some(b => b.id === 'S5');
  const a = old(); assert.ok(has(a)); assert.ok(a.companies.x, 'companies stay'); const b = old(); b.bookings.T1 = { co: 'x' }; assert.ok(!has(b)); const c = old(); c.edited = true; assert.ok(!has(c));
});
test('strangers and forged cookies are turned away', async () => {
  assert.equal((await call('code', { email: 'someone@else.com', name: 'X' })).status, 404); assert.equal((await call('state')).status, 401); assert.equal((await call('state', null, usc + 'x')).status, 401);
  const c = await signIn('rep30@c30.com'); assert.equal((await call('admin', { op: 'free', id: 'T1' }, c)).status, 403); assert.equal((await call('admin', { op: 'constructor' }, usc)).status, 400);
  assert.equal((await call('hold', { booth: 'T1' }, c, { origin: 'https://evil.example' })).status, 403); assert.equal((await call('hold', { booth: 'T1' }, c, { method: 'GET' })).status, 405);
  const l = JSON.stringify((await call('live')).json) + JSON.stringify((await call('state', null, c)).json); assert.ok(!/rep1@|Company 1"/i.test(l), 'no other company is ever named');
});
test('nobody can book before opening, and closing works', async () => {
  const c = await signIn('rep29@c29.com'), s = await call('state', null, c); assert.equal(new Date(s.json.opensAt).toISOString(), '2027-01-06T02:00:00.000Z');
  if (Date.now() < s.json.opensAt) { const r = await call('confirm', { booth: 'T9' }, c); assert.equal(r.status, 409); assert.match(r.json.error, /not opened/); }
  await adm('times', { opensAt: Date.now() - 9000, closesAt: Date.now() - 10 }); assert.match((await call('hold', { booth: 'T9' }, c)).json.error, /closed/); assert.equal((await adm('times', { opensAt: 5, closesAt: 4 })).status, 400); await adm('times', opened);
});
test('codes: wrong guesses are limited, codes work once', async () => {
  const e = 'rep28@c28.com'; await call('code', { email: e, name: 'R' }); const good = codeIn(e), bad = good === '000000' ? '111111' : '000000'; assert.equal((await call('code', { email: e, name: 'R' })).status, 429);
  for (let i = 0; i < 6; i++) assert.equal((await call('login', { email: e, code: bad })).status, 401); assert.match((await call('login', { email: e, code: good })).json.error, /Too many/);
  const f = 'rep27@c27.com'; await call('code', { email: f, name: 'R' }); const k = codeIn(f); assert.equal((await call('login', { email: f, code: k })).status, 200); assert.equal((await call('login', { email: f, code: k })).status, 401);
});
test('20 companies go for the same booth at once: exactly one gets it', async () => {
  const who = await Promise.all([...Array(20)].map((_, i) => i + 6).map(i => signIn(`rep${i}@c${i}.com`))); outbox.length = 0;
  const r = await Promise.all(who.map(c => call('confirm', { booth: 'T10' }, c))); assert.equal(r.filter(x => x.status === 200).length, 1); assert.equal(r.filter(x => x.status === 409).length, 19);
  assert.equal(outbox.length, 1); assert.equal(outbox[0].cc, 'eceusc@nus.edu.sg'); const a = (await adm('assign', {})).status; assert.equal(a, 404);
  const s = (await call('state', null, usc)).json; assert.equal(s.bookings.T10.mailed, true); const w = who[r.findIndex(x => x.status === 200)]; assert.match((await call('confirm', { booth: 'T11' }, w)).json.error, /already has booth T10/);
  // The same company in two tabs cannot take two booths.
  const l = who[r.findIndex(x => x.status !== 200)], two = await Promise.all(['T12', 'T13', 'T14'].map(b => call('confirm', { booth: b }, l))); assert.equal(two.filter(x => x.status === 200).length, 1);
});
test('tiers: gold any, silver not gold, standard only standard, counters never', async () => {
  const g = await signIn('rep1@c1.com'), si = await signIn('rep5@c5.com'), st = await signIn('rep31@c31.com');
  assert.equal((await call('hold', { booth: 'G1' }, st)).status, 403); assert.equal((await call('hold', { booth: 'S1' }, st)).status, 403); assert.equal((await call('hold', { booth: 'G1' }, si)).status, 403); assert.equal((await call('hold', { booth: 'R1' }, g)).status, 409); assert.equal((await call('hold', { booth: 'ZZ' }, g)).status, 404);
  for (const b of ['T2', 'S2', 'G2']) assert.equal((await call('hold', { booth: b }, g)).status, 200); const live = (await call('live')).json; assert.deepEqual(Object.keys(live.held), ['G2'], 'one hold at a time');
  assert.equal((await call('confirm', { booth: 'S1' }, si)).status, 200);
});
test('a late release never drops a newer hold', async () => {
  const c = await signIn('rep2@c2.com'); await call('hold', { booth: 'G3' }, c); await call('hold', { booth: 'G4' }, c); await call('release', { booth: 'G3' }, c); assert.ok((await call('live')).json.held.G4); await call('release', { booth: 'G4' }, c); assert.ok(!(await call('live')).json.held.G4);
});
test('holds block others for 3 minutes, then lapse', async () => {
  const a = await signIn('rep32@c32.com'), b = await signIn('rep33@c33.com'); const h = await call('hold', { booth: 'T20' }, a); assert.ok(h.json.hold.until - h.json.now <= 180000); assert.match((await call('confirm', { booth: 'T20' }, b)).json.error, /confirming T20/);
  await S.update(s => { s.holds.T20.until = Date.now() - 1; }); assert.equal((await call('confirm', { booth: 'T20' }, b)).status, 200); assert.equal((await call('confirm', { booth: 'T20' }, a)).status, 409);
});
test('USC can move, release, let someone in and edit the plan safely', async () => {
  outbox.length = 0; let r = await adm('assign', { co: 'company-33', id: 'T21' }); assert.equal(r.json.from, 'T20'); assert.equal(outbox.at(-1).to, 'rep33@c33.com'); assert.match(outbox.at(-1).subject, /T21/); assert.equal((await adm('assign', { co: 'company-32', id: 'T21' })).status, 409);
  const s = (await call('state', null, usc)).json, without = s.layout.filter(b => b.id !== 'T21'); assert.match((await adm('layout', { booths: without })).json.error, /T21 belongs to Company 33/);
  assert.equal((await adm('layout', { booths: [...s.layout, { id: 't30', x: 600, y: 700, a: 15, f: 1, tier: 'standard', w: 86, h: 43 }] })).status, 200); assert.equal((await adm('layout', { booths: [...s.layout, { ...s.layout[0] }] })).status, 400);
  r = await adm('letin', { email: 'rep34@c34.com' }); assert.match(r.json.code, /^\d{6}$/); assert.equal((await call('login', { email: 'rep34@c34.com', name: 'By phone', code: r.json.code })).status, 200);
  assert.equal((await adm('free', { id: 'T21' })).status, 200); assert.equal((await call('state', null, usc)).json.bookings.T21, undefined);
  const c = await signIn('rep35@c35.com'); assert.equal((await adm('remove', { id: 'company-35' })).status, 200); assert.equal((await call('state', null, c)).status, 401, 'a removed company is signed out');
  assert.match((await adm('company', { id: 'company-5', name: 'Company 5', tier: 'standard', people: [{ email: 'rep5@c5.com' }] })).json.error, /Move them first/);
});
test('every free booth sells out with no double booking', async () => {
  const v = (await call('state', null, usc)).json, who = await Promise.all(Object.entries(v.companies).filter(([id]) => !Object.values(v.bookings).some(b => b.co === id)).map(async ([id, c]) => { const e = c.people[0].email, k = (await adm('letin', { email: e })).json.code; return jar(await call('login', { email: e, name: 'R', code: k })); }));
  await Promise.all(who.map(async c => { for (let n = 0; n < 60; n++) { const s = (await call('state', null, c)).json, f = s.layout.filter(b => b.tier === 'standard' && !s.taken.includes(b.id) && !s.held[b.id]); if (!f.length) return; const r = await call('confirm', { booth: f[Math.random() * f.length | 0].id }, c); if (r.status === 200) return; } }));
  const e = (await call('state', null, usc)).json, cos = Object.values(e.bookings).map(b => b.co); assert.equal(new Set(cos).size, cos.length); assert.equal(e.layout.filter(b => b.tier === 'standard' && !e.bookings[b.id]).length, 0, 'every standard booth went');
});
