// What the people in the hall do: chat in groups, browse booths, climb to Level 2, and come over when a booth is confirmed.
import { walk, lengthOf } from './nav.js';
const PX = 33.3;

// host.spawn(k, x, z, yaw, pose) returns a person { x, y, z, yaw, v, pace, path, face, pose }.
export function makeCrowd(nav, booths, host, rnd = Math.random) {
  let all = [], groups = [], t = 0; const C = { get all() { return all; } }, pick = a => a[rnd() * a.length | 0], between = (a, b) => a + rnd() * (b - a);
  const add = (k, x, z, yaw, pose) => { const p = host.spawn(k, x, z, yaw, pose); Object.assign(p, { id: all.length, v: 0, path: null, face: yaw, pose, floor: nav.hits(x, z) ? .02 : 0 }); all.push(p); return p; };
  const local = (b, x, z) => { const c = Math.cos(b.yaw), s = Math.sin(b.yaw); return [b.wx + x * c + z * s, b.wz - x * s + z * c]; }, half = b => b.h / PX / 2, towards = (p, x, z) => Math.atan2(x - p.x, z - p.z);
  const stand = b => booths.filter(k => !k.fixed).includes(b), standing = (but, r = 0) => all.filter(o => o !== but && !o.path).map(o => [o.x, o.z]);
  const front = (b, off = 0) => nav.snap(...local(b, off, half(b) + .55), [], 0), goal = p => p.path?.at(-1);
  const send = (p, to, done) => { const path = nav.path([p.x, p.z], to, standing(p)); if (!path || path.length < 2) return false; p.path = path.slice(1); p.next = 0; p.done = () => done(p); return true; };

  // Someone looking around: walk to a booth, stop and look, move on.
  function browse(p, first) {
    p.pose = pick(['idle', 'idle', 'listen']); p.next = t + (first ? between(.2, 5) : between(3, 9)); p.then = () => {
      const taken = all.filter(o => o !== p).map(o => goal(o) || [o.x, o.z]), here = nav.areaAt(p.x, p.z), l = booths.filter(b => !b.fixed && b !== p.at).map(b => [b, front(b, between(-.5, .5))]).filter(([, q]) => q && nav.areaAt(...q) === here && !taken.some(o => Math.hypot(o[0] - q[0], o[1] - q[1]) < 1)).filter(([, q]) => { const d = Math.hypot(q[0] - p.x, q[1] - p.z); return d > 2.2 && d < 13; });
      const [b, q] = l.length ? pick(l) : []; if (!b || !send(p, q, () => { p.at = b; p.face = towards(p, b.wx, b.wz); browse(p); })) p.next = t + 3; }; }
  // A small group talking, taking turns.
  function chat(x, y, ks) { const [cx, cz] = nav.world(x, y), n = ks.length, r = n > 2 ? .66 : .5, a0 = rnd() * 6, g = { ps: ks.map((k, i) => { const a = a0 + i / n * 6.283 + between(-.15, .15), q = nav.snap(cx + Math.cos(a) * r, cz + Math.sin(a) * r, [], 0); return add(k, ...q, Math.atan2(cx - q[0], cz - q[1]), i ? 'listen' : 'talk'); }), next: between(4, 8), who: 0 }; groups.push(g); return g; }
  function climb(p) { const top = nav.snap(...nav.world(1800, 850), [], 0), low = nav.snap(...nav.world(1560, 672), [], 0); p.next = t + between(1, 4); p.then = () => { const up = (p.y || 0) < 1; if (!send(p, up ? top : low, () => { const q = nav.world(1400, 660); p.face = towards(p, ...q); p.pose = 'idle'; p.next = t + between(5, 10); })) p.next = t + 4; }; }

  C.clear = () => { all = []; groups = []; };
  C.evening = () => { chat(1085, 657, [0, 1, 4]); chat(1290, 662, [3, 2]); for (const [k, x, y] of [[5, 1010, 690], [6, 1560, 660], [7, 1420, 640], [9, 1600, 800]]) { const p = add(k, ...nav.snap(...nav.world(x, y)), rnd() * 6, 'idle'); browse(p, true); } climb(add(8, ...nav.snap(...nav.world(1575, 672), all.map(o => [o.x, o.z])), 2, 'idle')); };
  // Two representatives at the booth, and a few visitors looking around nearby.
  C.reps = b => { const w = b.n > 1 ? 1.25 : 0; for (const [k, x, z, turn, pose] of [[8, -.17 - w * .5, -.25, .12, 'idle'], [9, 1.06 + w * .5, .16, -.35, 'talk']]) add(k, ...local(b, x, z), b.yaw + turn, pose); };
  C.nearby = b => {
    const f = front(b); if (!f) return; const here = nav.areaAt(...f), big = [...nav.area].filter(a => a === here).length > 900, taken = all.map(o => [o.x, o.z]);
    if (!big) { for (const [i, off] of [[0, -.75], [1, .75]]) { const q = nav.snap(...local(b, off, half(b) + .5), taken, .62, here); if (q) { taken.push(q); const p = add(i, ...q, 0, 'idle'); p.face = p.yaw = towards(p, b.wx, b.wz) + (i ? .5 : -.5); } } return; }
    const l = booths.filter(k => !k.fixed && k !== b).map(k => [k, front(k, between(-.6, .6))]).filter(([, q]) => q && nav.areaAt(...q) === here).map(([k, q]) => [k, q, Math.hypot(q[0] - f[0], q[1] - f[1])]).filter(e => e[2] > 2.6).sort((x, y) => x[2] - y[2]); let k = 0;
    for (const [o, q] of l) { if (k > 5) break; if (taken.some(c => Math.hypot(c[0] - q[0], c[1] - q[1]) < 1.1)) continue; const way = nav.path(q, f); if (!way || lengthOf(way) > 12) continue; taken.push(q); const p = add(k++, ...q, 0, 'idle'); p.at = o; p.face = p.yaw = towards(p, o.wx, o.wz); if (k % 2) browse(p, true); } };
  // The booth is confirmed: the visitors come over and gather at the table.
  C.gather = (b, calm) => {
    const f = front(b), here = f && nav.areaAt(...f), F = half(b) + .5, hw = b.w / PX / 2, taken = []; if (!f) return; const spots = [[-.7, .02], [.05, 0], [.78, .04], [-1.3, .42], [1.4, .4], [-.32, .74], [.5, .78]].map(([x, z]) => nav.snap(...local(b, x * (.55 + hw * .42), F + z), taken, .6, here)).filter(q => { if (!q || Math.hypot(q[0] - f[0], q[1] - f[1]) > 2.4) return false; taken.push(q); return true; });
    const reps = all.filter(p => nav.hits(p.x, p.z)), come = all.filter(p => !reps.includes(p)); if (calm) while (come.length < Math.min(6, spots.length)) come.push(add(come.length, ...spots[come.length], 0, 'listen'));
    const mid = local(b, .2, half(b) * .2), settle = (p, i) => { p.face = towards(p, ...mid); p.pose = i % 3 === 1 ? 'talk' : 'listen'; p.next = 0; };
    // Everyone takes the free place nearest the middle on the side they come from, so nobody has to push past the others.
    const side = p => { const c = Math.cos(b.yaw), n = Math.sin(b.yaw), dx = p[0] - b.wx, dz = p[1] - b.wz; return dx * c - dz * n; }, left = spots.map((q, i) => ({ q, u: side(q), far: i > 4 ? .8 : 0 }));
    const list = come.map(p => { const w = calm ? [[p.x, p.z]] : nav.path([p.x, p.z], f); return { p, l: w ? lengthOf(w) : 99, u: w && !calm ? side(w.length > 2 ? w.at(-2) : [p.x, p.z]) : 0 }; }).sort((x, y) => x.l - y.l);
    list.forEach(({ p, l, u }, i) => { const s = left.map((o, k) => [Math.abs(o.u) + o.far + (Math.sign(o.u) !== Math.sign(u) && Math.abs(o.u) > .3 ? 2.2 : 0), k]).sort((x, y) => x[0] - y[0])[0]; if (!s || !calm && (l > 13 || i > 3 && l > 10)) return p.path || p.next || browse(p);
      const [{ q }] = left.splice(s[1], 1); p.path = null; if (calm) { [p.x, p.z] = q; settle(p, i); p.yaw = p.face; return; } p.next = t + .1 + i * .28; p.then = () => { if (!send(p, q, () => settle(p, i))) settle(p, i); }; }); };

  C.step = dt => {
    t += dt; for (const p of all) if (p.next && !p.path && t >= p.next) { p.next = 0; p.then?.(); }
    for (const g of groups) if (t > g.next) { g.next = t + between(4, 9); g.ps[g.who].pose = 'listen'; g.who = (g.who + 1 + (rnd() * (g.ps.length - 1) | 0)) % g.ps.length; g.ps[g.who].pose = 'talk'; }
    for (const p of all) walk(p, dt, nav, all);
    // Nobody shares the same spot: whoever is walking gives way first.
    for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) { const p = all[i], q = all[j]; if (p.floor && q.floor || Math.abs((p.ground || 0) - (q.ground || 0)) > .7) continue; const dx = q.x - p.x, dz = q.z - p.z, d = Math.hypot(dx, dz) || .01; if (d >= .5) continue; const m = Math.min(.5 - d, 1.1 * dt), wp = p.floor ? 0 : p.path ? 1 : .12, wq = q.floor ? 0 : q.path ? 1 : .12, w = wp + wq; const shove = (o, k) => { const x = o.x + dx / d * m * k, z = o.z + dz / d * m * k; if (nav.free(x, z)) { o.x = x; o.z = z; } }; shove(p, -wp / w); shove(q, wq / w); }
    for (const p of all) { const h = nav.free(p.x, p.z) || p.path ? nav.height(p.x, p.z) : p.floor; p.ground = nav.hits(p.x, p.z) ? p.floor : h; }
  };
  return C;
}
