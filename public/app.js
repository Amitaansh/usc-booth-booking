// The company side: sign in, pick a booth on the plan, hold to confirm, booking.
import { call, demo, when, day, clock, away } from './api.js';
import { LAYOUT } from './layout.js';
import { makePlan, OUTLINE } from './plan.js';
import { NAME, allowed, openState } from './rules.js';

const $ = i => document.getElementById(i), stage = $('stage'), root = document.documentElement, rm = matchMedia('(prefers-reduced-motion:reduce)').matches, nap = ms => new Promise(r => setTimeout(r, rm ? 0 : ms));
const TEAM = { standard: 4, silver: 6, gold: 8 }, USC = 'eceusc@nus.edu.sg';
const NEAR = [['Café', 1340, 440], ['Block E3A entrance', 750, 157], ['Carpark entrance', 748, 1224], ['Registration', 683, 893], ['Main entrance', 325, 693], ['Stage', 1625, 850]];
let st = null, skew = 0, phase = 'cover', sel = null, scene = null, built = '', uscMode = false, holding = null, W = 1, H = 1;
const now = () => Date.now() + skew, wide = () => W > 760, booth = id => st.layout.find(b => b.id === id);

/* ---------- Small helpers ---------- */
let tt = 0; const say = s => { const t = $('toast'); t.textContent = s; t.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('on'), 3400); };
const panel = (id, on) => { $(id).classList.toggle('on', on); $(id).inert = !on; };
const setPhase = p => { phase = p; stage.dataset.phase = p; $('cover').inert = p !== 'cover'; $('uscin').hidden = p !== 'cover'; $('show').classList.remove('on'); };
const flat = on => stage.classList.toggle('flat', on);
const status = id => { if (!st) return 'free'; const b = booth(id); if (!b || b.tier === 'usc') return 'usc'; if (id === sel || st.booking?.booth === id) return 'mine'; if (st.taken.includes(id)) return 'off'; if (st.held[id] > now() && st.hold?.booth !== id) return 'held'; return allowed(st.company.tier, b) ? 'free' : 'lock'; };

/* ---------- Plan ---------- */
const plan = makePlan($('map'), { onpick: id => id && pick(id) });
function fitPlan() { const top = $('top').offsetHeight || 110; plan.fit(W, H, wide() ? [top, 24, 18, 24] : [top + 2, 8, 66, 8]); }
const mapView = () => ({ s: plan.v.s, x: plan.v.x, y: plan.v.y, turned: plan.turned() });
function paint() {
  const o = openState(st, now()), can = o === 'open' && !st.booking, count = t => st.layout.filter(b => b.tier === t && status(b.id) === 'free').length, tiers = ['gold', 'silver', 'standard'].filter(t => allowed(st.company.tier, { tier: t }));
  $('co').textContent = st.company.name; $('tier').textContent = st.company.tier === 'standard' ? 'Standard booth' : `${NAME[st.company.tier]} sponsor`;
  const wait = o === 'soon' ? `<span class="wait"><b>Booking opens ${when(st.opensAt, true)}</b>, in ${away(st.opensAt - now())}</span>` : o === 'closed' ? `<span class="wait"><b>Booking has closed.</b> Email ${USC} and we will help</span>` : '';
  const key = wait + tiers.map(t => `<span><i style="--c:var(--${t})"></i>${NAME[t]}, ${count(t)} free</span>`).join('') + '<span><i style="--c:var(--off)"></i>Taken</span>' + (st.company.tier === 'gold' ? '' : `<span><i class="o" style="--c:var(--silver)"></i>${st.company.tier === 'silver' ? 'Gold sponsors only' : 'Sponsors only'}</span>`);
  if ($('key').innerHTML !== key) $('key').innerHTML = key;
  plan.paint(b => { const s = status(b.id); return { s, tab: s === 'free' && phase === 'map', label: b.tier === 'usc' ? 'Registration counter' : `${b.id}, ${NAME[b.tier]} booth, ${{ free: can ? 'free' : 'free, booking is not open', lock: 'sponsors only', off: 'taken', held: 'being confirmed by another company', mine: 'yours' }[s]}` }; });
}
const repaint = () => { paint(); scene?.paint(status); };
function setLayout(l) { const k = JSON.stringify(l); if (k === built) return; built = k; plan.set(l); fitPlan(); scene?.layout(l); }

/* ---------- Moving between the plan and the 3D hall ---------- */
async function toMap(ms = 1000) {
  sel = null; panel('card', false); panel('done', false); setPhase('map'); paint(); fitPlan();
  if (scene) { scene.still = false; scene.clear(); scene.paint(status); scene.go('map', { ms, map: mapView() }); await nap(ms - 120); if (phase !== 'map') return; }
  flat(true); await nap(300); if (phase === 'map' && scene) scene.still = true;
}
function toBooth(id, p, ms = 1500, snap) {
  const three = scene?.has(id); setPhase(p); repaint();
  if (three) { scene.still = false; if (stage.classList.contains('flat')) scene.jump('map', mapView()); scene.go(p, { id, ms, snap }); requestAnimationFrame(() => requestAnimationFrame(() => flat(false))); }
  else { flat(true); const b = booth(id); if (b) plan.focus(b, wide() && p === 'pick' ? W / 2 - 190 : W / 2, wide() ? H / 2 : p === 'pick' ? H * .26 : H / 2, wide() ? 2.2 : 3); }
}

/* ---------- Sign in ---------- */
let ops = null;
function cover(o) {
  if (o) ops = o; $('hi').textContent = uscMode ? 'USC login' : 'Sign in to pick your booth'; $('nameF').hidden = uscMode; $('emailL').textContent = uscMode ? 'USC email' : 'Email on your registration form'; $('uscin').textContent = uscMode ? 'Company sign in' : 'USC login';
  $('name').placeholder = 'Alex Tan'; $('email').placeholder = 'alex@company.com';
  const s = ops && openState(ops, now()); $('n1').innerHTML = uscMode ? 'The code goes to the shared USC inbox.' : !s ? '' : s === 'soon' ? `<b>Booking opens ${day(ops.opensAt)}, ${clock(ops.opensAt)}.</b><br>You can sign in now and look at the floor plan.` : s === 'open' ? '<b>Booking is open.</b> First come, first served.' : `<b>Booking has closed.</b> Email ${USC} if you still need a booth.`;
}
const step = n => { $('f1').hidden = n !== 1; $('f2').hidden = n !== 2; $('e1').textContent = $('e2').textContent = ''; };
const focusForm = () => { if (matchMedia('(hover:hover)').matches) (uscMode ? $('b1') : $('name')).focus({ preventScroll: true }); };
$('uscin').onclick = () => { uscMode = !uscMode; $('email').value = uscMode ? USC : ''; step(1); cover(); focusForm(); };
const who = () => ({ name: $('name').value.trim() || (demo ? 'Alex Tan' : ''), email: $('email').value.trim() || (demo ? 'alex@company.com' : '') });
async function send(btn, err) {
  const w = who(); if (!uscMode && !w.name) { $('name').focus(); return $(err).textContent = 'Enter your name'; } if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(w.email)) { $('email').focus(); return $(err).textContent = 'Enter your full email address'; }
  btn.disabled = true; $(err).textContent = ''; try { await call('code', w); step(2); $('sent').textContent = `Enter the 6-digit code sent to ${w.email}`; $('otp').value = ''; cells(); $('otp').focus({ preventScroll: true }); if (err === 'e2') say('New code sent'); } catch (e) { $(err).textContent = e.message; } btn.disabled = false;
}
$('f1').noValidate = true; $('f1').onsubmit = e => { e.preventDefault(); send($('b1'), 'e1'); }; $('again').onclick = () => send($('again'), 'e2'); $('back').onclick = () => { step(1); $('email').focus(); }; $('f2').onsubmit = e => e.preventDefault();
const cells = () => { const v = $('otp').value; [...$('code').querySelectorAll('i')].forEach((c, i) => { c.textContent = v[i] || ''; c.classList.toggle('c', i === Math.min(5, v.length)); }); $('code').classList.remove('ok'); };
$('otp').oninput = async () => {
  const o = $('otp'); o.value = o.value.replace(/\D/g, '').slice(0, 6); cells(); if (o.value.length < 6) return; o.disabled = true; $('e2').textContent = '';
  try { const v = await call('login', { ...who(), code: o.value, as: demo ? 'standard' : undefined }); $('code').classList.add('ok'); await nap(260); enter(v); mark(v.role === 'usc' ? 'usc' : 'standard'); } catch (e) { $('e2').textContent = e.message; o.value = ''; cells(); } o.disabled = false; if (phase === 'cover' && !st) o.focus();
};
// The test site: a strip at the top to jump between every kind of user.
if (demo) {
  document.title = 'Test site, booth selection'; $('n2').textContent = 'Test site: no email is sent. Any six digits work.';
  $('try').hidden = false; $('try').innerHTML = '<b>Test site, nothing is real.</b><span>Try it as</span>' + [['standard', 'Standard company'], ['silver', 'Silver sponsor'], ['gold', 'Gold sponsor'], ['soon', 'Before opening'], ['usc', 'USC']].map(([k, n]) => `<button data-as="${k}" aria-pressed="false">${n}</button>`).join('') + '<button class="link" data-as="">Start over</button>';
  let going = false; $('try').onclick = async e => { const k = e.target.dataset.as; if (k === undefined || going) return; going = true; try { if (!k) { await out(); await call('restart', {}); } else { leaveNow(); const v = await call('login', { as: k, name: 'Alex Tan', email: k === 'usc' ? USC : 'alex@company.com' }); enter(v); mark(k); } } catch (x) { say(x.message); } going = false; };
}
function mark(k) { if (demo) for (const b of $('try').querySelectorAll('[aria-pressed]')) b.setAttribute('aria-pressed', b.dataset.as === k); }

function enter(v) {
  skew = v.now - Date.now(); if (v.role === 'usc') return openUsc(v); st = v; setLayout(v.layout); step(1);
  if (v.booking) return booked(true); if (v.hold) { pick(v.hold.booth, v.hold); return; } toMap(1500);
}
let uscClose = null;
async function openUsc(v) { step(1); setPhase('usc'); if (scene) scene.still = true; stage.hidden = true; $('usc').hidden = false; const m = await import('./usc.js'); uscClose = m.open($('usc'), v, { out }); }
// Put every screen away, ready for the next person.
function leaveNow() {
  uscClose?.(); uscClose = null; scene?.paint(() => 'free'); clearInterval(timer); clearTimeout(passT); if (st?.booking) scene?.unname(st.booking.booth); st = sel = null; uscMode = false; $('usc').hidden = true; $('usc').textContent = ''; stage.hidden = false; $('email').value = ''; $('otp').value = ''; cells(); step(1); panel('card', false); panel('done', false); $('show').classList.remove('on'); }
async function out() {
  try { await call('logout', {}); } catch { } leaveNow(); mark(''); flat(false); setPhase('cover'); cover(); if (scene) { scene.still = false; scene.paint(() => 'free'); scene.go('checkin', { ms: 1400 }); scene.crowd(); } focusForm();
}
document.addEventListener('click', e => { if (e.target.closest('[data-out]')) out(); });

/* ---------- Pick ---------- */
let timer = 0, byKey = false; addEventListener('keydown', () => byKey = true, true); addEventListener('pointerdown', () => byKey = false, true);
async function pick(id, resume) {
  if (phase !== 'map' && !resume) return; const b = booth(id), s = status(id), o = openState(st, now()); if (!resume) {
    if (s === 'off') return say(`${id} is already taken`); if (s === 'held') return say(`Another company is confirming ${id}. It frees up if they do not`); if (s === 'lock') return say(`${id} is reserved for ${NAME[b.tier]} sponsors`); if (s !== 'free') return;
    if (o === 'soon') return say(`Booking opens ${when(st.opensAt, true)}`); if (o === 'closed') return say('Booking has closed'); }
  sel = id; $('cid').textContent = id; $('kind').textContent = b.tier === 'gold' ? 'Gold double booth' : `${NAME[b.tier]} booth`;
  const zone = b.x < 850 ? 'Foyer, LT 7A side' : b.tier !== 'standard' ? 'Central aisle' : b.y < 600 ? 'Café aisle' : 'South aisle', near = NEAR.map(([n, x, y]) => [n, Math.round(Math.hypot(x - b.x, y - b.y) / 33.3)]).sort((p, r) => p[1] - r[1]).slice(0, 2);
  $('facts').innerHTML = [['Where', zone], ...near.map(([n, d]) => [n, `about ${d} m`]), ['Your team', `up to ${TEAM[st.company.tier]} people`]].map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('');
  $('hold').disabled = false; hend(); panel('card', true); toBooth(id, 'pick'); scene?.reps(id); if (byKey) $('hold').focus({ preventScroll: true });
  countdown(resume?.until || now() + 180000); if (resume) return; holding = call('hold', { booth: id }); try { const v = await holding; if (sel === id && phase === 'pick') { st = v; skew = v.now - Date.now(); countdown(v.hold.until); } } catch (e) { if (sel === id && phase === 'pick') lost(e); }
}
function countdown(until) { clearInterval(timer); const t = () => { const s = Math.max(0, Math.ceil((until - now()) / 1000)); $('clock').textContent = `${s / 60 | 0}:${String(s % 60).padStart(2, '0')}`; if (!s && !sending) { back(); say('Your 3 minutes ran out, so the booth is free again'); } }; t(); timer = setInterval(t, 250); }
function back() { clearInterval(timer); if (phase !== 'pick') return; call('release', { booth: sel }).then(v => { if (phase === 'map') take(v); }).catch(() => { }); delete st.held[sel]; st.hold = null; toMap(); }
async function lost(e) { clearInterval(timer); if (e.status === 401) { say(e.message); return out(); } say(e.message); toMap(); await sync(true); }
$('other').onclick = back; addEventListener('keydown', e => { if (e.key === 'Escape' && phase === 'pick' && !sending) back(); });

/* ---------- Hold to confirm ---------- */
let hs = 0, sending = false; const hb = $('hold');
function hend() { hs = 0; scene?.hold(0); hb.style.setProperty('--p', 0); hb.classList.remove('go'); $('holdt').textContent = 'Hold to confirm'; }
const hstep = () => { if (!hs) return; const p = Math.min(1, (performance.now() - hs) / 900); hb.style.setProperty('--p', p); scene?.hold(p); if (p === 1) { hs = 0; confirm(); } else requestAnimationFrame(hstep); };
const hdown = e => { if (hs || sending || phase !== 'pick' || (e.key && e.key !== 'Enter' && e.key !== ' ')) return; e.preventDefault(); hs = performance.now(); $('holdt').textContent = 'Keep holding'; hb.classList.add('go'); hstep(); }, hup = () => { if (hs) hend(); };
hb.addEventListener('pointerdown', hdown); hb.addEventListener('keydown', hdown); hb.addEventListener('keyup', hup); for (const t of ['pointerup', 'pointercancel', 'blur']) addEventListener(t, hup); hb.oncontextmenu = e => e.preventDefault();
async function confirm() {
  sending = true; $('holdt').textContent = 'Confirming'; const id = sel;
  try { await holding?.catch(() => { }); const v = await call('confirm', { booth: id }); sending = false; clearInterval(timer); st = v; navigator.vibrate?.(25); booked(false); }
  catch (e) { sending = false; if (e.status === 0) { hend(); return say(e.message); } lost(e); }
}

/* ---------- Booked ---------- */
let passT = 0;
function booked(calm) {
  const k = st.booking, id = k.booth, m = booth(id); sel = null; hend(); panel('card', false); $('pid').textContent = id; $('pco').textContent = st.company.name; $('prep').textContent = k.rep; $('pto').textContent = k.email;
  $('mini').innerHTML = `<path d="${OUTLINE}" fill="none" stroke="#5a66ac" stroke-width="9"/>` + st.layout.map(b => `<rect x="${b.x - b.w / 2 + 3}" y="${b.y - b.h / 2 + 3}" width="${b.w - 6}" height="${b.h - 6}" transform="rotate(${b.a} ${b.x} ${b.y})" fill="${b === m ? '#ff8000' : '#39438a'}"/>`).join('') + (m ? `<circle cx="${m.x}" cy="${m.y}" r="${m.w * .82}" fill="none" stroke="#ff8000" stroke-width="13"/>` : '');
  toBooth(id, 'done', calm ? 1500 : 1900); scene?.celebrate(id, st.company.name, calm); if (!calm) say(`${id} is yours`); clearTimeout(passT); passT = setTimeout(() => { if (phase === 'done') panel('done', true); }, rm || !scene ? 150 : calm ? 1500 : 5200);
}
$('see').onclick = () => { panel('done', false); $('show').classList.add('on'); }; $('show').onclick = () => { $('show').classList.remove('on'); panel('done', true); };

/* ---------- Staying in step with everyone else ---------- */
function take(v) { const had = st; st = v; skew = v.now - Date.now(); setLayout(v.layout); if (phase === 'map') { if (v.booking) return booked(true); paint(); } else if (phase === 'done' && (!v.booking || v.booking.booth !== had.booking?.booth)) { clearTimeout(passT); scene?.unname(had.booking.booth); if (v.booking) { booked(true); say(`USC moved you to ${v.booking.booth}`); } else { say('USC released your booking. You can pick again'); toMap(); } } else if (phase === 'pick' && !sending && v.booking) booked(true); }
let busy = false; async function sync(force) { if (busy || !st) return; busy = true; try { const l = force ? null : await call('live'); if (!l || l.rev !== st.rev && st) { const v = await call('state'); if (st && !sending && v.role !== 'usc') take(v); } } catch (e) { if (e.status === 401 && st) { say(e.message); out(); } } busy = false; }
let beat = 0; setInterval(() => { if (document.hidden) return; beat++; if (st && phase === 'map') { paint(); } else if (phase === 'cover' && beat % 20 === 0) cover(); if (st && beat % (phase === 'done' ? 15 : openState(st, now()) === 'soon' && st.opensAt - now() > 120000 ? 15 : 3) === 0) sync(); }, 1000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) sync(); });
$('zoom').onclick = e => { const z = e.target.dataset.z; if (z) plan.zoom(+z); };

/* ---------- Start ---------- */
const inset = () => wide() ? $('cover').offsetWidth : 0;
new ResizeObserver(() => { if (!stage.clientWidth) return; W = stage.clientWidth; H = stage.clientHeight; if (phase === 'map' || !stage.classList.contains('flat')) fitPlan(); scene?.size(W, H, inset()); }).observe(stage);
new ResizeObserver(() => { if (phase === 'map' && !plan.zoomed()) fitPlan(); }).observe($('top'));
W = stage.clientWidth; H = stage.clientHeight; cover(); focusForm();
const first = await call('plan').catch(e => { $('e1').textContent = e.message; return null; }); if (first) { skew = first.now - Date.now(); cover(first); } setLayout(first?.layout || LAYOUT);
const known = demo ? null : await call('state').catch(() => null); if (known) enter(known);
if (demo || !new URLSearchParams(location.search).has('flat')) try {
  const m = await import('./scene.js'), as = built, s = await m.makeScene(stage, JSON.parse(as), { bar: n => $('bar').style.width = n + '%' });
  scene = s; if (as !== built) s.layout(JSON.parse(built)); s.size(W, H, inset()); s.paint(st ? status : () => 'free'); if (phase !== 'cover') s.still = true; else requestAnimationFrame(() => root.classList.add('ready')); if (phase !== 'cover') root.classList.add('ready');
} catch (e) { console.warn('3D view is off:', e.message); root.classList.add('no3d'); }
self.__icf = { plan, get scene() { return scene; }, get st() { return st; }, get phase() { return phase; } };
