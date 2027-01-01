// Where people can walk. A height and obstacle grid of the hall built from the same measurements as the 3D model,
// with path finding on top. No graphics code in here, so it can be tested on its own.
const PX = 33.3, CX = 1067, CY = 690, X = x => (x - CX) / PX, Z = y => (y - CY) / PX;
export const L2 = 3.9, STEPS = 13, TREAD = .305, RISE = L2 / (2 * STEPS);

// The stage: o = how far a step sticks out, in plan pixels. Kept clear of T21 and its chairs.
export const STAGE_X = 1650, STAGE_STEPS = [[34, .16], [17, .32], [0, .48]];
export const stage = o => { const k = o * .7071, x = STAGE_X - o; return [[1673 - k, 768 - k], [1713, 805], [1799, 890], [1774, 914], [1774, 948], [x, 948], [x, 2441 - 2 * k - x]]; };
// Grand staircase: first flight, landing, second flight, then the Level 2 terrace.
export const FLIGHT = { a: [1597, 642], u: [.696, -.718], w: [.716, .698], width: 114.6 }, LANDING = [[1689, 547], [1784, 547], [1850, 612], [1795, 668], [1771, 627]], FLIGHT2 = { a: [1822.5, 640], half: 39 };
export const TERRACE = [[1820, 694], [1888, 760], [1944, 704], [2000, 760], [2000, 950], [1774, 950], [1774, 914], [1799, 890], [1719, 801]], PLANTER = [[1756, 630], [1820, 694], [1713, 795], [1652, 737]];
const FOYER = [[325, 533], [414, 432], [677, 167], [690, 157], [812, 157], [812, 240], [950, 378], [950, 1010], [812, 1145], [812, 1224], [677, 1224], [414, 960], [325, 858]], ATRIUM = [[945, 440], [1877, 440], [2000, 560], [2000, 950], [945, 950]];
const COLUMNS = [[677, 432, .8, .8], [671, 695, .8, .8], ...[1206, 1470, 1733].flatMap(x => [[x, 440 + 20.6, .95, 1.1], [x, 950 - 20.6, .95, 1.1]])];

const inside = (p, x, y) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const [a, b] = p[i], [d, e] = p[j]; if (b > y !== e > y && x < (d - a) * (y - b) / (e - b) + a) c = !c; } return c; };
const near = (x, y, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], k = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy))); return Math.hypot(x - a[0] - dx * k, y - a[1] - dy * k); };
const flight = (x, y) => { const dx = x - FLIGHT.a[0], dy = y - FLIGHT.a[1]; return [(dx * FLIGHT.u[0] + dy * FLIGHT.u[1]) / PX, (dx * FLIGHT.w[0] + dy * FLIGHT.w[1])]; }, flight2 = (x, y) => { const dx = x - FLIGHT2.a[0], dy = y - FLIGHT2.a[1]; return [(dx * FLIGHT.w[0] + dy * FLIGHT.w[1]) / PX, dx * -FLIGHT.u[0] + dy * -FLIGHT.u[1]]; };

// Floor height in metres at a plan position. This is what feet land on.
export function floorAt(x, y) {
  if (inside(TERRACE, x, y)) return L2; if (inside(LANDING, x, y)) return L2 / 2;
  const [s, t] = flight(x, y); if (s >= 0 && s < STEPS * TREAD + .02 && t >= 0 && t <= FLIGHT.width) return RISE * Math.min(STEPS, Math.floor(s / TREAD) + 1);
  const [s2, t2] = flight2(x, y); if (s2 >= -.3 && s2 < STEPS * TREAD + .05 && Math.abs(t2) <= FLIGHT2.half) return L2 / 2 + RISE * Math.max(0, Math.min(STEPS, Math.floor(s2 / TREAD) + 1));
  let h = 0; for (const [o, v] of STAGE_STEPS) if (inside(stage(o), x, y)) h = v; return h;
}
const slope = (x, y) => { const [s, t] = flight(x, y); return s > -.2 && s < STEPS * TREAD + .2 && t >= 0 && t <= FLIGHT.width || inside(LANDING, x, y) || (([a, b]) => a > -.4 && a < STEPS * TREAD + .3 && Math.abs(b) <= FLIGHT2.half)(flight2(x, y)); };

export const CELL = .15, R = .27; const X0 = X(300), Z0 = Z(130), NX = Math.ceil((X(2010) - X0) / CELL), NZ = Math.ceil((Z(1240) - Z0) / CELL);
export function makeNav(layout) {
  const N = NX * NZ, solid = new Uint8Array(N), H = new Float32Array(N), blocked = new Uint8Array(N), tight = new Uint8Array(N), at = (i, j) => j * NX + i;
  const boxes = layout.map(b => ({ x: b.x, y: b.y, w: b.w / 2, h: b.h / 2, c: Math.cos(b.a * Math.PI / 180), s: Math.sin(b.a * Math.PI / 180) })).concat([{ x: 621, y: 956, w: 155, h: 62, c: Math.SQRT1_2, s: Math.SQRT1_2 }]), inBox = (b, x, y) => { const dx = x - b.x, dy = y - b.y; return Math.abs(dx * b.c + dy * b.s) <= b.w && Math.abs(-dx * b.s + dy * b.c) <= b.h; };
  const [rx, ry] = FLIGHT.u, W = o => [FLIGHT.a[0] + FLIGHT.w[0] * o, FLIGHT.a[1] + FLIGHT.w[1] * o], E = o => { const p = W(o), l = STEPS * TREAD * PX; return [p[0] + rx * l, p[1] + ry * l]; }, rails = [1, 57, 113].map(o => [W(o), E(o)]);
  const hard = (x, y) => {
    if (!inside(FOYER, x, y) && !inside(ATRIUM, x, y)) return true; if (y < 440 && x > 945 || y > 950 && x > 945) return true;
    for (const b of boxes) if (inBox(b, x, y)) return true; for (const [cx, cy, w, h] of COLUMNS) if (Math.abs(x - cx) < w * PX / 2 && Math.abs(y - cy) < h * PX / 2) return true;
    const d = Math.hypot(x - 880, y - 755) / PX, a = (Math.atan2(y - 755, x - 880) + 2 * Math.PI) % (2 * Math.PI); if (d < 2.12 || d < 3.18 && (a > 1.05 && a < 2.65 || a > 3.83 && a < 5.21)) return true; // spiral stair and its bench
    if (inside(PLANTER, x, y)) return true; for (const [p, q] of rails) if (near(x, y, p, q) < 2.4) return true; return false; };
  const px = i => (X0 + (i + .5) * CELL) * PX + CX, py = j => (Z0 + (j + .5) * CELL) * PX + CY;
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const x = px(i), y = py(j), k = at(i, j); solid[k] = hard(x, y) ? 1 : 0; H[k] = solid[k] || x < 1480 ? 0 : floorAt(x, y); }
  // Keep a body's width away from anything solid and from any drop that is not a stair.
  const disc = (r, f) => { const n = Math.ceil(r / CELL), o = []; for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) if ((i || j) && Math.hypot(i, j) * CELL <= r) o.push([i, j]); return o; }, D = disc(R), D2 = disc(.6);
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const k = at(i, j); if (solid[k]) { blocked[k] = 1; continue; } for (const [a, b] of D) { const u = i + a, v = j + b; if (u < 0 || v < 0 || u >= NX || v >= NZ || solid[at(u, v)] || Math.abs(H[at(u, v)] - H[k]) > .36) { blocked[k] = 1; break; } } }
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const k = at(i, j); if (!blocked[k]) for (const [a, b] of D2) { const u = i + a, v = j + b; if (u < 0 || v < 0 || u >= NX || v >= NZ || solid[at(u, v)]) { tight[k] = 1; break; } } }
  const ci = x => Math.floor((x - X0) / CELL), cj = z => Math.floor((z - Z0) / CELL), ok = (i, j) => i >= 0 && j >= 0 && i < NX && j < NZ && !blocked[at(i, j)];
  // Which cells can reach each other on foot.
  const area = new Int32Array(N); let areas = 0; for (let k = 0; k < N; k++) { if (blocked[k] || area[k]) continue; areas++; const st = [k]; area[k] = areas; while (st.length) { const c = st.pop(), i = c % NX, j = c / NX | 0; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const u = i + a, v = j + b, m = at(u, v); if (ok(u, v) && !area[m] && Math.abs(H[m] - H[c]) <= .2) { area[m] = areas; st.push(m); } } } }
  const nav = { NX, NZ, blocked, H, layout, area }; nav.areaAt = (x, z) => ok(ci(x), cj(z)) ? area[at(ci(x), cj(z))] : 0;
  nav.free = (x, z) => ok(ci(x), cj(z)); nav.height = (x, z) => floorAt(x * PX + CX, z * PX + CY); nav.sloped = (x, z) => slope(x * PX + CX, z * PX + CY);
  nav.hits = (x, z) => { const i = ci(x), j = cj(z); return i < 0 || j < 0 || i >= NX || j >= NZ || !!solid[at(i, j)]; };
  // Closest walkable spot, away from the people in `avoid`.
  nav.snap = (x, z, avoid = [], gap = .62, only = 0) => { let best = null, bd = 1e9; const i0 = ci(x), j0 = cj(z), n = 14; for (let j = j0 - n; j <= j0 + n; j++) for (let i = i0 - n; i <= i0 + n; i++) { if (!ok(i, j) || only && area[at(i, j)] !== only) continue; const p = [X0 + (i + .5) * CELL, Z0 + (j + .5) * CELL], d = Math.hypot(p[0] - x, p[1] - z); if (d >= bd || avoid.some(a => Math.hypot(a[0] - p[0], a[1] - p[1]) < gap)) continue; best = p; bd = d; } return best && nav.free(x, z) && (!only || nav.areaAt(x, z) === only) && !avoid.some(a => Math.hypot(a[0] - x, a[1] - z) < gap) ? [x, z] : best; };
  const clear = (a, b, stay) => { const d = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.ceil(d / .07)); let h = null; for (let k = 0; k <= n; k++) { const x = a[0] + (b[0] - a[0]) * k / n, z = a[1] + (b[1] - a[1]) * k / n, i = ci(x), j = cj(z); if (!ok(i, j) || stay && stay[at(i, j)]) return false; const v = H[at(i, j)]; if (h !== null && Math.abs(v - h) > .2) return false; h = v; } return true; };
  const g = new Float32Array(N), from = new Int32Array(N), seen = new Uint8Array(N), NB = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.4142], [1, -1, 1.4142], [-1, 1, 1.4142], [-1, -1, 1.4142]];
  // Shortest comfortable route: prefers open floor over squeezing past furniture, and level floor over steps.
  nav.path = (a, b, crowd = []) => {
    const s0 = nav.free(...a) ? a : nav.snap(...a), t0 = nav.free(...b) ? b : nav.snap(...b); if (!s0 || !t0) return null; const S = at(ci(s0[0]), cj(s0[1])), T = at(ci(t0[0]), cj(t0[1])), ti = T % NX, tj = T / NX | 0;
    const stay = crowd.length ? new Uint8Array(N) : null; for (const c of crowd) { const n = Math.ceil(.5 / CELL), i0 = ci(c[0]), j0 = cj(c[1]); for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) if (Math.hypot(i, j) * CELL < .5 && i0 + i >= 0 && j0 + j >= 0 && i0 + i < NX && j0 + j < NZ) stay[at(i0 + i, j0 + j)] = 1; } if (stay) { stay[S] = 0; stay[T] = 0; }
    g.fill(1e9); seen.fill(0); from.fill(-1); g[S] = 0; const q = [[0, S]], push = v => { let i = q.length; q.push(v); while (i) { const p = i - 1 >> 1; if (q[p][0] <= v[0]) break; q[i] = q[p]; i = p; } q[i] = v; }, pop = () => { const r = q[0], v = q.pop(); if (q.length) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= q.length) break; if (c + 1 < q.length && q[c + 1][0] < q[c][0]) c++; if (q[c][0] >= v[0]) break; q[i] = q[c]; i = c; } q[i] = v; } return r; };
    while (q.length) { const [, k] = pop(); if (seen[k]) continue; seen[k] = 1; if (k === T) break; const i = k % NX, j = k / NX | 0; for (const [di, dj, l] of NB) { const u = i + di, v = j + dj; if (!ok(u, v)) continue; const m = at(u, v); if (seen[m] || di && dj && (!ok(u, j) || !ok(i, v))) continue; const dh = Math.abs(H[m] - H[k]); if (dh > .2) continue; const c = g[k] + l * (tight[m] ? 1.7 : 1) * (stay && stay[m] ? 9 : 1) + dh * 26; if (c < g[m]) { g[m] = c; from[m] = k; push([c + Math.hypot(u - ti, v - tj), m]); } } }
    if (!seen[T]) return null; let p = []; for (let k = T; k >= 0; k = from[k]) p.push([X0 + (k % NX + .5) * CELL, Z0 + ((k / NX | 0) + .5) * CELL]); p.reverse(); p[0] = s0; p[p.length - 1] = t0;
    // Pull the string tight, but not so tight that it hugs corners or leaves the stairs.
    const out = [p[0]]; let i = 0; while (i < p.length - 1) { let j = Math.min(p.length - 1, i + 90); while (j > i + 1 && !(clear(p[i], p[j], stay) && (i === 0 || j === p.length - 1 || !mostlyTight(p[i], p[j])))) j--; out.push(p[j]); i = j; } return out;
  };
  const mostlyTight = (a, b) => { const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / .2); if (n < 3) return false; let t = 0; for (let k = 1; k < n; k++) t += tight[at(ci(a[0] + (b[0] - a[0]) * k / n), cj(a[1] + (b[1] - a[1]) * k / n))]; return t / n > .5; };
  nav.world = (x, y) => [X(x), Z(y)];
  return nav;
}
export const lengthOf = p => { let l = 0; for (let i = 1; i < p.length; i++) l += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); return l; };

/* ---------- One person's walk ---------- */
// a = { x, z, y, yaw, v, pace, path, done }. Turns like a person, slows into corners and stairs, keeps left and gives way.
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
export function walk(a, dt, nav, others) {
  if (!a.path?.length) { a.path = null; a.v = Math.max(0, (a.v || 0) - 3.5 * dt); if (a.face !== undefined) a.yaw += Math.max(-3 * dt, Math.min(3 * dt, wrap(a.face - a.yaw))) * Math.min(1, 2 * Math.abs(wrap(a.face - a.yaw)) + .15); }
  else {
    let [tx, tz] = a.path[0]; while (a.path.length > 1 && Math.hypot(tx - a.x, tz - a.z) < .22) { a.path.shift(); [tx, tz] = a.path[0]; }
    let dx = tx - a.x, dz = tz - a.z, d = Math.hypot(dx, dz), left = d + (a.path.length > 1 ? lengthOf(a.path) : 0), hurry = 1; const stairs = nav.sloped(a.x, a.z);
    // Round the corner early when the next stretch is in view.
    if (a.path.length > 1 && d < .7 && !stairs) { const k = (1 - d / .7) * .6, n = a.path[1], nd = Math.hypot(n[0] - tx, n[1] - tz) || 1, qx = tx + (n[0] - tx) / nd * k, qz = tz + (n[1] - tz) / nd * k; if (nav.free(qx, qz)) { dx = qx - a.x; dz = qz - a.z; } }
    const l = Math.hypot(dx, dz) || 1; let ux = dx / l, uz = dz / l, sx = 0, sz = 0;
    for (const o of others) { if (o === a) continue; const ox = o.x - a.x, oz = o.z - a.z, q = Math.hypot(ox, oz); if (q > 1.35 || q < 1e-4 || Math.abs((o.y || 0) - (a.y || 0)) > .7) continue; const ahead = (ox * ux + oz * uz) / q; if (ahead > .25) { const cross = ux * oz - uz * ox, side = o.path && !a.stuck ? 1 : cross > 0 ? 1 : -1, f = (1 - q / 1.35) * (o.path ? 1.1 : 1.5); sx += side * uz * f; sz -= side * ux * f; if (q < .85) hurry = Math.min(hurry, Math.max(o.path && a.id > o.id ? .12 : .45, (q - .45) / .4)); } if (q < .5) { sx -= ox / q * (.5 - q) * 4; sz -= oz / q * (.5 - q) * 4; } }
    if (stairs) { sx *= .25; sz *= .25; } ux += sx; uz += sz; const want = Math.atan2(ux, uz), err = wrap(want - a.yaw); a.yaw += Math.max(-3.4 * dt, Math.min(3.4 * dt, err * Math.min(1, dt * 9) + Math.sign(err) * Math.min(Math.abs(err), dt * .4)));
    const goal = a.pace * hurry * (stairs ? .78 : 1) * Math.max(.0, 1 - Math.abs(err) * .75) * Math.min(1, .3 + left / .8); a.v += Math.max(-3.2 * dt, Math.min(1.9 * dt, goal - (a.v || 0)));
    const step = a.v * dt, ax = Math.sin(a.yaw), az = Math.cos(a.yaw); let nx = a.x + ax * step, nz = a.z + az * step, moved = nav.free(nx, nz) || !nav.free(a.x, a.z);
    if (!moved) for (const t of [.5, -.5, 1, -1, 1.4, -1.4]) { const c = Math.cos(t), s = Math.sin(t), bx = ax * c + az * s, bz = az * c - ax * s; if (nav.free(a.x + bx * step, a.z + bz * step)) { nx = a.x + bx * step * .7; nz = a.z + bz * step * .7; moved = nav.free(nx, nz); if (moved) break; } }
    if (moved) { a.x = nx; a.z = nz; } a.slow = (a.slow || 0) + (a.v < .12 || !moved ? dt : -a.slow || 0); if (a.slow > 1.1) { a.slow = 0; a.stuck = !a.stuck; a.tries = (a.tries || 0) + 1; if (a.tries > 2) { a.tries = 0; a.path = null; return void a.done?.(a); } const e = a.path.at(-1), p = nav.path([a.x, a.z], e, others.filter(o => o !== a && !o.path).map(o => [o.x, o.z])); if (p && p.length > 1) a.path = p.slice(1); else if (p) { a.path = null; return void a.done?.(a); } }
    if (a.v > .5) a.tries = 0;
    if (left < .12 || left < .45 && others.some(o => o !== a && !o.path && Math.hypot(o.x - tx, o.z - tz) < .45)) { a.path = null; a.done?.(a); }
  }
}
