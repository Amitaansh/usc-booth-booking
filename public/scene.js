// The 3D hall: entry screen backdrop, the close-up of a chosen booth and the confirmed scene. Optional: the portal works without it.
import * as THREE from 'three';
import { Engine, X, Z, PX } from './engine.js';
import { loadTextures, buildHall } from './hall.js';
import { Booths, TIER } from './booths.js';
import { People } from './people.js';

const T2 = Math.tan(14 * Math.PI / 180), ease = k => k < .5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2, rm = matchMedia('(prefers-reduced-motion:reduce)').matches;

export async function makeScene(stage, layout, { bar = () => { } } = {}) {
  const E = new Engine(stage), P = new People(E), S = { E, P, still: false }; let W = 1, H = 1, phase = 'checkin', bk = null, mapV = null, dayGoal = 0, holdP = 0, inset = 0, stateOf = () => 'free', tw = null, moving = 9, rip = null, tick = 0, last = performance.now();
  const wide = () => W > 760, V = { x: 0, z: 0, d: 80, p: 1.1, t: -.6, ox: 0, oy: 0, y: 0 };
  bar(8); await Promise.all(['700 40px "ICF Heros"', '400 20px "ICF Heros"', 'italic 20px "ICF Serif"'].map(f => document.fonts.load(f))).catch(() => { });
  const T = await loadTextures(Math.min(8, E.r.capabilities.getMaxAnisotropy())), logo = new Image(); logo.src = 'logo-white.png'; await logo.decode().catch(() => { }); bar(50);
  // Room light for reflections and fill, built from the same skylights, strips and timber walls.
  { const env = new THREE.Scene(), bm = (c, k = 1) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide }), slab = (w, h, d, x, y, z, m) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); env.add(o); };
    slab(34, .2, 18, 0, -2, 0, bm(0xcbb08a, .55)); slab(34, .2, 18, 0, 8, 0, bm(0xf0ebe2, .85)); slab(34, 10, .2, 0, 3, -9, bm(0xb08a5e, .55)); slab(34, 10, .2, 0, 3, 9, bm(0xb08a5e, .5)); slab(.2, 10, 18, 17, 3, 0, bm(0x7d5a3c, .5)); slab(.2, 10, 18, -17, 3, 0, bm(0xe6eef4, 1.5));
    for (const [x, z] of [[-9, -2], [-2, 1], [5, -2], [10, 3]]) slab(2.4, .1, 2.2, x, 7.8, z, bm(0xffffff, 14)); for (const z of [-5, 5]) slab(22, .06, .18, 0, 7.8, z, bm(0xfff3dd, 16));
    const pm = new THREE.PMREMGenerator(E.r); E.scene.environment = pm.fromScene(env, .02).texture; pm.dispose(); }
  const HALL = buildHall(E, T), by = id => B.find(b => b.id === id); let BO = new Booths(E, T, logo, layout), B = BO.list; bar(70);
  // USC changed the plan: rebuild the booths where they now stand.
  S.layout = l => { BO.remove(); BO = new Booths(E, T, logo, l); B = BO.list; bk = bk && by(bk.id) || null; moving = 9; };
  const ring = new THREE.Mesh(new THREE.RingGeometry(.965, 1, 96), new THREE.MeshBasicMaterial({ color: new THREE.Color(TIER.mine).multiplyScalar(1.6), transparent: true, opacity: 0, depthWrite: false })); ring.rotation.x = -Math.PI / 2; E.scene.add(ring);
  const flag = document.createElement('span'); flag.className = 'flag'; stage.append(flag);

  const fit = (w, h, l, r, t, b) => Math.max(h / ((H - t - b) / H), w / ((W - l - r) / W) / (W / H)) / 2 / T2;
  function view() {
    if (phase === 'checkin') return wide() ? { x: 5, z: 0, y: 1, d: 40 * Math.max(1, 1.5 / ((W - inset) / H)), p: 1.12, t: -.95, ox: -inset / 2, oy: 0 } : { x: 6, z: 0, y: 0, d: fit(24, 13, 0, 0, 0, H * .62), p: 1.08, t: -.95, ox: 0, oy: H * .33 };
    // Match the flat plan exactly, so the change between the two lines up.
    if (phase === 'map' && mapV) { const px = mapV.s * PX; return { x: 0, z: 0, y: 0, d: H / (2 * T2 * px), p: 0, t: mapV.turned ? Math.PI / 2 : 0, ox: W / 2 - mapV.x, oy: H / 2 - mapV.y }; }
    const b = bk || B[0], done = phase === 'done', t = Math.atan2(b.nx, b.nz) + (done ? .62 : .5);
    return { x: b.wx + b.nx * .5, z: b.wz + b.nz * .5, y: done ? 1.1 : .7, d: (done ? 15.5 : 13.5) * (b.n > 1 ? 1.12 : 1) * (wide() ? 1 : 1.35), p: done ? 1.16 : .98, t, ox: wide() && phase === 'pick' ? 195 : 0, oy: wide() ? 0 : phase === 'pick' ? H * .23 : 0 };
  }
  function fly(ms) { const to = view(), from = { ...V }; while (to.t - from.t > Math.PI) to.t -= 2 * Math.PI; while (to.t - from.t < -Math.PI) to.t += 2 * Math.PI; tw = { from, to, s: performance.now(), ms: rm ? 1 : ms }; }
  function place() { const s = Math.sin(V.p), c = Math.cos(V.p), a = Math.sin(V.t), b = Math.cos(V.t), k = E.cam; k.position.set(V.x + V.d * s * a, V.y + V.d * c, V.z + V.d * s * b); k.up.set(-c * a, s, -c * b); k.lookAt(V.x, V.y, V.z); k.setViewOffset(W, H, V.ox, V.oy, W, H); k.updateMatrixWorld(); }
  const jump = () => { Object.assign(V, view()); tw = null; E.dirty = 3; };
  S.size = (w, h, ins) => { inset = ins; if (!w || !h || w === W && h === H) return; W = w; H = h; E.setSize(W, H); jump(); };
  S.go = (p, { id, ms = 1200, map, snap } = {}) => { phase = p; if (id) bk = by(id); if (map) mapV = map; if (snap) jump(); else fly(ms); flag.classList.toggle('on', p === 'pick' || p === 'done'); if (id) flag.textContent = id; dayGoal = p === 'checkin' ? 0 : 1; moving = 9; };
  S.jump = (p, map) => { const was = phase; phase = p; mapV = map; jump(); phase = was; };
  S.has = id => !!by(id); S.settled = () => !tw; S.paint = f => { stateOf = f; moving = 9; }; S.hold = v => { holdP = v; moving = 3; };

  const q = new THREE.Vector3(), tc = new THREE.Color(), pale = new THREE.Color(0xd9cdbd);
  const spring = (b, v, vel, goal, dt, k = 170, c = 17) => { if (rm) { b[v] = goal; b[vel] = 0; return false; } b[vel] += ((goal - b[v]) * k - b[vel] * c) * dt; b[v] += b[vel] * dt; return Math.abs(goal - b[v]) > .0015 || Math.abs(b[vel]) > .004; };
  function frame(now) {
    requestAnimationFrame(frame); const dt = Math.min(.04, (now - last) / 1000), real = (now - last) / 1000; last = now; if (S.still) return; let live = false, act = false;
    if (tw) { live = true; const k = Math.min(1, (now - tw.s) / tw.ms), e = ease(k); for (const i in V) V[i] = tw.from[i] + (tw.to[i] - tw.from[i]) * e; if (k === 1) tw = null; }
    else if (phase === 'checkin' && !rm) { V.t = view().t + Math.sin(now / 14000) * .1; live = true; }
    const d0 = E.day; E.day += (dayGoal - E.day) * (rm ? 1 : 1 - Math.exp(-dt * 2.6)); if (Math.abs(dayGoal - E.day) < .002) E.day = dayGoal; if (E.day !== d0) live = true;
    for (const b of B) {
      const s = b.fixed ? 'fixed' : stateOf(b.id), day = dayGoal > 0, hot = s === 'mine' || (b === bk && (phase === 'pick' || phase === 'done')), gone = day && (s === 'off' || s === 'held') && !hot, flat = phase === 'map' && !b.fixed;
      if (spring(b, 'up', 'uv', gone ? 0 : 1, dt)) act = true; if (spring(b, 'prop', 'pv', gone || flat ? 0 : 1, dt, 150, 16)) act = true;
      if (spring(b, 'y0', 'yv', b === bk && phase === 'pick' ? .16 + holdP * .30 : 0, dt, 210, 20)) act = true;
      tc.set(hot ? TIER.mine : gone ? TIER.off : TIER[b.tier]); b.hot = hot; if (hot) tc.multiplyScalar(1.35); else if (day && s === 'lock') tc.lerp(pale, .62);
      if (Math.abs(b.col.r - tc.r) + Math.abs(b.col.g - tc.g) + Math.abs(b.col.b - tc.b) > .004) { b.col.lerp(tc, rm ? 1 : 1 - Math.exp(-dt * 8)); act = true; }
    }
    if (act) moving = 3; if (moving > 0) { moving--; BO.sync(); E.shadows = true; live = true; }
    if (rip) { live = true; const k = (now - rip) / 1600; ring.material.opacity = k < 1 ? .85 * (1 - k) : 0; ring.scale.setScalar(.8 + ease(Math.min(1, k * .5)) * 44); if (k >= 1) rip = null; }
    if (P.ready) { P.show(V.p > .42); if (P.update(dt)) { live = true; if (++tick % [5, 3, 2][E.q] === 0) E.shadows = true; } }
    if (live) E.dirty = 3; if (E.dirty > 0) { place(); HALL.face(E.cam.position, V.p < .3); if (bk && phase !== 'checkin') { q.set(bk.wx, 2.45 + bk.y0, bk.wz).project(E.cam); flag.style.transform = `translate(${((q.x + 1) / 2 * W).toFixed(1)}px,${((1 - q.y) / 2 * H).toFixed(1)}px) translate(-50%,-50%)`; } }
    E.frame(now, live && real < .5 ? real : 0, V.p);
  }

  // Drag to look around the chosen booth, scroll or pinch to move closer.
  const ptr = new Map(); let pinch = 0; const ui = e => e.target.closest('.card,.done.on,.cover,button,a'), look = () => phase === 'pick' || phase === 'done', near = k => { V.d = Math.max(6, Math.min(26, V.d * k)); E.dirty = 3; };
  stage.addEventListener('pointerdown', e => { if (look() && !ui(e)) { ptr.set(e.pointerId, [e.clientX, e.clientY]); pinch = 0; } });
  addEventListener('pointermove', e => { const o = ptr.get(e.pointerId); if (!o || tw || !look()) return; const dx = e.clientX - o[0], dy = e.clientY - o[1]; ptr.set(e.pointerId, [e.clientX, e.clientY]); E.dirty = 3; if (ptr.size === 2) { const [a, b] = [...ptr.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) near(pinch / d); pinch = d; return; } V.t -= dx * .006; V.p = Math.max(.45, Math.min(1.42, V.p - dy * .004)); });
  for (const n of ['pointerup', 'pointercancel']) addEventListener(n, e => ptr.delete(e.pointerId));
  stage.addEventListener('wheel', e => { if (!look() || tw || ui(e)) return; e.preventDefault(); near(Math.exp(e.deltaY * .0012)); }, { passive: false });

  /* ---------- People ---------- */
  const local = (b, x, z) => { const c = Math.cos(b.yaw), s = Math.sin(b.yaw); return [b.wx + x * c + z * s, b.wz - x * s + z * c]; };
  S.clear = () => P.clear();
  S.reps = id => { const b = by(id); if (!P.ready || !b) return; P.clear(); const w = b.n > 1 ? 1.25 : 0; P.spawn(8, ...local(b, -.16 - w * .5, -.24), b.yaw + .12, 'idle'); P.spawn(9, ...local(b, 1.0 + w * .5, .12), b.yaw - .35, 'talk'); };
  S.crowd = () => { if (!P.ready || phase !== 'checkin') return; P.clear(); const at = (x, y) => [X(x), Z(y)], grp = (x, y, ks) => ks.forEach(([k, a, act]) => { const [cx, cz] = at(x, y); P.spawn(k, cx + Math.cos(a) * .62, cz + Math.sin(a) * .62, Math.atan2(-Math.cos(a), -Math.sin(a)), act); });
    grp(1085, 655, [[0, .3, 'talk'], [1, 2.4, 'listen'], [4, 4.5, 'listen']]); grp(1290, 668, [[3, 1, 'talk'], [2, 3.6, 'listen']]);
    for (const [k, a, b] of [[5, [1010, 690], [1500, 640]], [6, [1560, 660], [980, 640]], [7, [1420, 672], [1180, 690]]]) { const p = P.spawn(k, ...at(...a), 0, 'idle'); P.go(p, [at(...b), at(...a)], 0, 'idle', true); } };
  // Name goes up on the banner, a ring runs across the floor and students gather at the table.
  S.celebrate = (id, name, calm) => { const m = by(id); if (!m) return; BO.art(m, name); flag.textContent = name; if (!calm) { m.yv = -4; ring.position.set(m.wx, .03, m.wz); if (!rm) rip = performance.now(); for (const b of B) if (b !== m) { const d = Math.hypot(b.x - m.x, b.y - m.y) / PX; setTimeout(() => { b.yv += 3.4 / (1 + d * .07); moving = 9; }, d * 42); } }
    if (!P.ready) return; if (!P.all.length || calm) S.reps(id); const F = m.h / PX / 2 + .42, hw = m.w / PX / 2, spots = [[-.75, .1], [.05, 0], [.8, .12], [-1.35, .5], [1.45, .42], [-.3, .72], [.55, .76]];
    spots.forEach(([x, z], i) => { const s = i % 2 ? 1 : -1, tx = x * (.55 + hw * .42), p = P.spawn(i, ...local(m, s * (7.5 + i * .9), F + .25 + z), m.yaw, 'idle'), tgt = local(m, tx, F + z); p.wait = .15 + i * .22; p.next = [[local(m, tx + s * .9, F + .2 + z), tgt], m.yaw + Math.PI + (-x * .28), i % 3 === 1 ? 'talk' : 'listen']; if (rm || calm) { p.wait = 0; [p.x, p.z] = tgt; p.yaw = p.endYaw = m.yaw + Math.PI; p.root.position.set(p.x, 0, p.z); p.root.rotation.y = p.yaw; if (calm) P.play(p, i % 3 === 1 ? 'talk' : 'listen', 0); } }); };
  S.unname = id => { const b = by(id); if (b) BO.art(b); };

  E.shadows = true; requestAnimationFrame(frame); let n = 0;
  S.people = P.load(() => bar(72 + ++n * 2.8)).then(() => { S.crowd(); E.shadows = true; bar(100); }).catch(e => { console.warn('People did not load', e); bar(100); });
  return S;
}
