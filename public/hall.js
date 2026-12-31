// Block EA, Level 1: floors, cladding, stairs, stage, café, foyer and lecture theatres.
// Positions come from the floor plan. Heights and finishes are read off photos, so treat them as approximate.
import * as THREE from 'three';
import { X, Z, PX, CEIL, SKY } from './engine.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), rnd = (s => () => (s = Math.imul(s ^ s >>> 15, 2246822519) + 1 | 0, ((s ^ s >>> 13) >>> 0) / 4294967296))(20270121);
const L2 = 3.9;

export async function loadTextures(aniso) {
  const L = new THREE.TextureLoader(), T = {};
  const get = (n, srgb) => L.loadAsync(`tex/${n}.webp`).then(t => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = aniso; if (srgb) t.colorSpace = THREE.SRGBColorSpace; T[n] = t; });
  await Promise.all(['timber_c', 'clad_c', 'dark_c', 'walnut_c', 'cloth_c', 'carpet_c', 'tile_c'].map(n => get(n, 1)).concat(['timber_n', 'timber_r', 'clad_n', 'clad_r', 'cloth_n', 'carpet_n', 'tile_n', 'tile_r', 'plaster_n'].map(n => get(n))));
  return T;
}

// Per-instance texture offsets, so repeated boards never look repeated.
export function varied(m) {
  m.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aUv;').replace('#include <uv_vertex>', `#include <uv_vertex>
      #ifdef USE_MAP
        vMapUv=vMapUv*aUv.xy+aUv.zw;
      #endif
      #ifdef USE_NORMALMAP
        vNormalMapUv=vNormalMapUv*aUv.xy+aUv.zw;
      #endif
      #ifdef USE_ROUGHNESSMAP
        vRoughnessMapUv=vRoughnessMapUv*aUv.xy+aUv.zw;
      #endif`);
  };
  return m;
}
const D = new THREE.Object3D(), Q = new THREE.Color();
export function instances(geo, mat, list, { cast = true, receive = true, contact = false } = {}) {
  const m = new THREE.InstancedMesh(geo, mat, Math.max(1, list.length)); m.count = list.length; let uv = null;
  if (list.some(i => i.uv)) { uv = new Float32Array(list.length * 4); m.geometry = geo = geo.clone(); }
  list.forEach((i, k) => {
    D.position.set(...i.p); D.rotation.set(i.rx || 0, i.r || 0, i.rz || 0, 'YXZ'); const s = i.s ?? 1; Array.isArray(s) ? D.scale.set(...s) : D.scale.setScalar(s); D.updateMatrix(); m.setMatrixAt(k, D.matrix);
    if (i.c !== undefined) m.setColorAt(k, Q.set(i.c)); if (uv) uv.set(i.uv || [1, 1, 0, 0], k * 4);
  });
  if (uv) geo.setAttribute('aUv', new THREE.InstancedBufferAttribute(uv, 4));
  m.castShadow = cast; m.receiveShadow = receive; m.userData.contact = contact; m.frustumCulled = false; return m;
}
const BOX = new THREE.BoxGeometry(1, 1, 1), PLANE = new THREE.PlaneGeometry(1, 1);

export function buildHall(engine, T) {
  const G = new THREE.Group(), std = o => new THREE.MeshStandardMaterial(o), add = (o, cast = true, contact = false) => { o.castShadow = cast; o.receiveShadow = true; o.userData.contact = contact; G.add(o); return o; };
  const M = {
    white: std({ color: 0xf1eee8, roughness: .82, normalMap: T.plaster_n, normalScale: new THREE.Vector2(.25, .25) }),
    clad: varied(std({ map: T.clad_c, normalMap: T.clad_n, roughnessMap: T.clad_r, roughness: .95 })),
    gap: std({ color: 0x2b221a, roughness: 1 }), steel: std({ color: 0xc9ccd0, metalness: 1, roughness: .28 }), bronze: std({ color: 0x75685a, metalness: .55, roughness: .5 }),
    glass: std({ color: 0xdfeef0, metalness: 0, roughness: .04, transparent: true, opacity: .16, depthWrite: false, envMapIntensity: 2.2, side: THREE.DoubleSide }),
    pane: std({ color: 0x1b242b, roughness: .08, metalness: .2, envMapIntensity: 1.6 }), dark: std({ map: T.dark_c, roughness: .42, color: 0xffe4d8 }),
    walnut: varied(std({ map: T.walnut_c, roughness: .55 })), tread: std({ color: 0xb79f7c, roughness: .7, normalMap: T.plaster_n }), grey: std({ color: 0x8f9296, roughness: .75, normalMap: T.plaster_n }),
    lit: new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 3.1, 2.9) }), warm: new THREE.MeshBasicMaterial({ color: new THREE.Color(1.9, 1.35, .72) }), yellow: std({ color: 0xc79a1c, roughness: .5 }),
    leaf: std({ color: 0xffffff, roughness: .7, side: THREE.DoubleSide }), soil: std({ color: 0x2a1d14, roughness: 1 }), seat: std({ color: 0xffffff, roughness: .8 }), plinth: std({ color: 0xffffff, roughness: .9 })
  };
  const poly = pts => { const s = new THREE.Shape(); pts.forEach(([x, y], i) => s[i ? 'lineTo' : 'moveTo'](X(x), -Z(y))); return s; };
  const flat = (pts, y, mat, uv) => { const g = new THREE.ShapeGeometry(poly(pts)); g.rotateX(-Math.PI / 2); const p = g.attributes.position, u = g.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, p.getX(i) / uv, -p.getZ(i) / uv); const m = new THREE.Mesh(g, mat); m.position.y = y; m.receiveShadow = true; G.add(m); return m; };
  const block = (pts, y0, y1, mat, cast = true, contact = false) => { const g = new THREE.ExtrudeGeometry(poly(pts), { depth: y1 - y0, bevelEnabled: false }); g.rotateX(-Math.PI / 2); const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * .55, u.getY(i) * .55); const m = new THREE.Mesh(g, mat); m.position.y = y0; return add(m, cast, contact); };

  /* ----- Floors: polished cream tile, timber strip on both flanks, grey tile round the spiral stair ----- */
  const tile = (c, r) => engine.floorMaterial(std({ map: T.tile_c, normalMap: T.tile_n, roughnessMap: T.tile_r, color: c, roughness: r, normalScale: new THREE.Vector2(.8, .8), envMapIntensity: .35 }), { gloss: 1.35, lod: 13 });
  const cream = tile(0xdcc6a2, 1), slate = tile(0x9a9c9e, 1.35), wood = engine.floorMaterial(std({ map: T.timber_c, normalMap: T.timber_n, roughnessMap: T.timber_r, color: 0xf2d9b8, roughness: 1.15, envMapIntensity: .35 }), { gloss: .85, lod: 12 });
  const OUT = [[181, 533], [325, 533], [414, 432], [677, 167], [690, 157], [812, 157], [812, 240], [950, 378], [950, 150], [1200, 150], [1200, 318], [1480, 318], [1480, 440], [1877, 440], [2000, 560], [2000, 950], [1200, 950], [1200, 1236], [950, 1236], [950, 1010], [812, 1145], [812, 1224], [677, 1224], [414, 960], [325, 858], [181, 858]];
  block(OUT, -1.7, -.02, M.plinth, false);
  const zone = (p, y, m, uv) => engine.floors.push(flat(p, y, m, uv));
  zone(OUT, 0, cream, 2.4);
  zone([[1120, 440], [1877, 440], [1877, 470], [1689, 547], [1597, 642], [1455, 612], [1130, 520]], .004, wood, 1.8);
  zone([[1165, 950], [1385, 716], [1560, 690], [1640, 745], [1700, 800], [1774, 950]], .004, wood, 1.8);
  zone([[950, 640], [1062, 588], [1180, 660], [1250, 742], [1120, 885], [1010, 950], [950, 950]], .004, slate, 2.4);

  /* ----- Timber cladding: one board mesh, drawn once per board with its own tone and grain ----- */
  let side0 = ''; const tagged = () => { const a = []; a.push = (...x) => { for (const i of x) { i.g ??= side0; Array.prototype.push.call(a, i); } return a.length; }; return a; };
  const boards = tagged(), backs = tagged(), caps = tagged(), glassP = tagged(), rails = tagged(), bars = tagged(), whites = tagged(), panes = tagged(), woods = [], yl = tagged(), leaves = tagged();
  const TONE = [0xf0c48e, 0xe6b881, 0xf5cf9c, 0xc3ab93, 0xb3a08c, 0xdcb284, 0xecc596];
  // A wall runs from a to b with the room on its right-hand side (plan view, y down).
  const wall = (a, b) => { const x0 = X(a[0]), z0 = Z(a[1]), dx = X(b[0]) - x0, dz = Z(b[1]) - z0, len = Math.hypot(dx, dz), ux = dx / len, uz = dz / len, nx = -uz, nz = ux; return { len, r: Math.atan2(nx, nz), at: (s, y, o = 0) => [x0 + ux * s + nx * o, y, z0 + uz * s + nz * o] }; };
  const clad = (a, b, y0, y1, o = 0, tilt = 0, run = 0) => {
    const w = wall(a, b), n = Math.max(1, Math.round(w.len / .44)), bw = w.len / n, h = Math.hypot(y1 - y0, run); let c = 0;
    for (let i = 0; i < n; i++) { if (rnd() < .55) c = rnd() * TONE.length | 0; const p = w.at((i + .5) * bw, (y0 + y1) / 2, o + run / 2); boards.push({ p, r: w.r, rx: tilt, s: [bw - .014, h - .014, 1], c: TONE[c], uv: [bw * .8, h * .5, rnd(), rnd()] }); }
    backs.push({ p: w.at(w.len / 2, (y0 + y1) / 2, o + run / 2 - .015), r: w.r, rx: tilt, s: [w.len, h, 1] });
  };
  const plain = (a, b, y0, y1, o = 0, list = whites) => { const w = wall(a, b); list.push({ p: w.at(w.len / 2, (y0 + y1) / 2, o), r: w.r, s: [w.len, y1 - y0, 1] }); };
  const cap = (a, b, y, t = .22, o = -.11) => { const w = wall(a, b); caps.push({ p: w.at(w.len / 2, y, o), r: w.r, s: [w.len + t, .1, t] }); };
  const rail = (a, b, y, h = 1.05, glass = true) => { const w = wall(a, b), n = Math.max(1, Math.round(w.len / 1.25)); if (glass) glassP.push({ p: w.at(w.len / 2, y + h / 2), r: w.r, s: [w.len, h, .02] }); rails.push({ p: w.at(w.len / 2, y + h), r: w.r, s: [w.len, .05, .05] }); if (glass) for (let i = 0; i <= n; i++) bars.push({ p: w.at(i / n * w.len, y + h / 2), r: w.r, s: [.03, h, .05] }); else for (let i = 0, k = Math.round(w.len / .13); i <= k; i++) bars.push({ p: w.at(i / k * w.len, y + h / 2), r: w.r, s: [.018, h, .018], c: 0x6d6155 }); };

  // Long sides of the atrium. The room is on the right when walking N wall west to east, and S wall east to west.
  const side = (a, b, gaps) => {
    const full = wall(a, b), pt = s => [a[0] + (b[0] - a[0]) * s / full.len, a[1] + (b[1] - a[1]) * s / full.len]; let s = 0;
    for (const [g0, g1, kind] of [...gaps, [full.len, full.len]]) {
      if (g0 > s + .05) { clad(pt(s), pt(g0), .02, 1.22); clad(pt(s), pt(g0), 1.22, 3.05); }
      if (kind === 'door') { plain(pt(g0), pt(g1), 0, 2.6, -.5, panes); plain(pt(g0), pt(g1), 2.6, 3.05); rail(pt(g0), pt(g1), 1.5, 1.05); }
      if (kind === 'cafe') { plain(pt(g0), pt(g1), 2.75, 3.05); }
      s = g1;
    }
    // Overhanging hood, clerestory windows, upper cladding and the glass-fronted Level 3 corridor.
    const w = full; backs.push({ p: w.at(w.len / 2, 3.05, .5), r: w.r, rx: Math.PI / 2, s: [w.len, 1, 1] });
    for (let i = 1, n = Math.round(w.len / 2.2); i < n; i++) spots.push({ p: w.at(i / n * w.len, 3.04, .55), r: w.r, rx: Math.PI / 2, s: [.16, .16, 1] });
    clad(a, b, 3.05, 4.15, 1); const st = Math.atan2(1, .62); clad(a, b, 4.15, 4.77, 0, -st, 1);
    plain(a, b, 4.77, 5.75, -.05, panes); for (let i = 0, n = Math.round(w.len / 1.3); i <= n; i++) bars.push({ p: w.at(i / n * w.len, 5.26), r: w.r, s: [.05, 1, .06], c: 0xd9d6cf });
    clad(a, b, 5.75, 7.15, .12); plain(a, b, 7.15, CEIL, -.03, ochre); rail(pt(0), pt(w.len), 7.15, 1.05); cap(a, b, CEIL + .05);
  };
  const spots = tagged(), ochre = tagged();
  side0 = 'N'; side([950, 440], [1877, 440], [[(1036 - 950) / PX, (1112 - 950) / PX, 'door'], [(1200 - 950) / PX, (1480 - 950) / PX, 'cafe']]);
  side0 = 'S'; side([1774, 950], [950, 950], [[(1774 - 1112) / PX, (1774 - 1036) / PX, 'door']]);

  // White folded columns with yellow lines, on both sides.
  for (const [y, f] of [[440, 1], [950, -1]]) for (const x of [1206, 1470, 1733]) {
    side0 = f > 0 ? 'N' : 'S';
    const r = f > 0 ? 0 : Math.PI, z = Z(y) + f * .62, face = (dx, dz, rr, w, h, yy, l = whites) => l.push({ p: [X(x) + dx, yy, z + dz * f], r: r + rr, s: [w, h, 1] });
    face(0, .32, 0, .95, 4.7, 6.75); face(.475 * f, -.2, Math.PI / 2, 1.05, 4.7, 6.75); face(-.475 * f, -.2, -Math.PI / 2, 1.05, 4.7, 6.75);
    for (const s of [-1, 1]) yl.push({ p: [X(x) + s * .24, 7.6, z + .335 * f], r, rz: s * .32 * f, s: [.045, 1.7, .012] }); yl.push({ p: [X(x), 6.1, z + .335 * f], r, s: [.045, 1.5, .012] });
  }

  side0 = '';
  /* ----- Café on the north side ----- */
  plain([1200, 318], [1480, 318], 0, 3.05, .02, woods); plain([1200, 440], [1200, 318], 0, 3.05, .02); plain([1480, 318], [1480, 440], 0, 3.05, .02);
  add(new THREE.Mesh(new THREE.BoxGeometry(7.4, 1.08, .75).translate(X(1335), .54, Z(418)), M.dark), true, true); add(new THREE.Mesh(new THREE.BoxGeometry(7.6, .05, .9).translate(X(1335), 1.1, Z(418)), M.steel), true);
  for (let i = 0; i < 3; i++) { const o = new THREE.Mesh(PLANE, M.warm); o.position.set(X(1262 + i * 73), 2.25, Z(318) + .06); o.scale.set(1.9, .62, 1); G.add(o); }
  instances3([[1290, .55, .5, .42], [1320, .4, .42, .4], [1392, .7, .38, .45], [1425, .3, .5, .35]].map(([x, w, h, d]) => ({ p: [X(x), 1.12 + h / 2, Z(418)], s: [w, h, d], c: 0x30343a })));
  function instances3(l) { G.add(instances(BOX, std({ color: 0xffffff, roughness: .35, metalness: .4 }), l)); }

  /* ----- Grand staircase: 13 steps up, landing, 13 steps on to Level 2 ----- */
  const steps = [], u = [.696, -.718], w1 = [.716, .698], A = [1597, 642], N1 = 13, tr = .305 * PX, rise = L2 / (2 * N1);
  const stairW = 114.6 / PX, ry1 = -Math.atan2(w1[1], w1[0]);
  for (let i = 0; i < N1; i++) { const c = [A[0] + u[0] * tr * (i + .5) + w1[0] * 57.3, A[1] + u[1] * tr * (i + .5) + w1[1] * 57.3], h = rise * (i + 1); steps.push({ p: [X(c[0]), h / 2, Z(c[1])], r: ry1, s: [stairW, h, .305] }); }
  const land = [[1689, 547], [1784, 547], [1850, 612], [1795, 668], [1771, 627]]; block(land, 0, L2 / 2, M.tread, true, true);
  const B2 = [1822.5, 640], ry2 = -Math.atan2(u[1], u[0]); for (let i = 0; i < N1; i++) { const c = [B2[0] + w1[0] * tr * (i + .5), B2[1] + w1[1] * tr * (i + .5)], h = L2 / 2 + rise * (i + 1); steps.push({ p: [X(c[0]), h / 2, Z(c[1])], r: ry2, s: [2.36, h, .305] }); }
  G.add(instances(BOX, M.tread, steps, { contact: true }));
  const nose = steps.map((s, i) => ({ ...s, p: [s.p[0] + Math.sin(s.r) * .145 * (i < N1 ? 1 : -1), s.p[1] * 2 + .004, s.p[2] + Math.cos(s.r) * .145 * (i < N1 ? 1 : -1)], s: [s.s[0], .012, .035], c: 0x6b5a45 })); G.add(instances(BOX, std({ color: 0xffffff, roughness: .6 }), nose, { cast: false }));
  // Sloping handrails: left edge, centre and right parapet.
  const slope = (o, y0, n, from, dir, side2, withBars = true) => { const a = [from[0] + side2[0] * o, from[1] + side2[1] * o], L = n * tr, b = [a[0] + dir[0] * L, a[1] + dir[1] * L], p0 = V(X(a[0]), y0 + .95, Z(a[1])), p1 = V(X(b[0]), y0 + n * rise + .95, Z(b[1])), t = new THREE.Mesh(new THREE.TubeGeometry(new THREE.LineCurve3(p0, p1), 1, .028, 8), M.bronze); add(t);
    if (withBars) for (let i = 0; i <= n * 2.4; i++) { const k = i / (n * 2.4), q = p0.clone().lerp(p1, k); bars.push({ p: [q.x, q.y - .47, q.z], r: 0, s: [.018, .94, .018], c: 0x6d6155 }); } };
  slope(1, 0, N1, A, u, w1); slope(57, 0, N1, A, u, w1, false); slope(113, 0, N1, A, u, w1, false);
  slope(-38, L2 / 2, N1, B2, w1, [-u[0], -u[1]]); slope(38, L2 / 2, N1, B2, w1, [-u[0], -u[1]]);
  rail([1689, 547], [1784, 547], L2 / 2, 1, false);

  // Planter beside the stairs, white terrace walls, Level 2 terrace, end wall with planting.
  block([[1756, 630], [1820, 694], [1713, 795], [1652, 737]], 0, .95, M.white, true, true); block([[1760, 640], [1812, 694], [1762, 742], [1711, 688]], .9, 1.75, M.white);
  flat([[1756, 634], [1816, 694], [1713, 791], [1656, 737]], .955, M.soil, 1); flat([[1760, 643], [1809, 694], [1762, 738], [1714, 688]], 1.755, M.soil, 1);
  const terr = [[1820, 694], [1888, 760], [1944, 704], [2000, 760], [2000, 950], [1774, 950], [1774, 914], [1799, 890], [1719, 801]]; block(terr, 0, L2 - .02, M.white, true, true); flat(terr, L2, std({ map: T.timber_c, color: 0xe6cdae, roughness: .5 }), 1.8);
  rail([1799, 890], [1719, 801], L2, 1.05, false); rail([1719, 801], [1820, 694], L2, 1.05, false); rail([1774, 914], [1799, 890], L2, 1.05, false);
  const E = [[1877, 440], [2000, 560], [2000, 950]]; for (let i = 0; i < 2; i++) { const w = wall(E[i], E[i + 1]), n = Math.round(w.len / 1.2); for (let k = 0; k < n; k++) woods.push({ p: w.at((k + .5) * w.len / n, CEIL / 2), r: w.r, s: [w.len / n - .01, CEIL, 1], uv: [.6, 2.4, rnd(), rnd()] }); side0 = 'E'; cap(E[i], E[i + 1], CEIL + .05); side0 = ''; }
  side0 = 'S'; cap([2000, 950], [1774, 950], CEIL + .05); side0 = 'E';
  // Green wall: slanted strips of leaves, about 5,000 instances.
  const leafAt = (p, s, r) => leaves.push({ p, s: s * (.7 + rnd() * .7), r, rx: -.6 + rnd() * 1.2, rz: rnd() * 6.3, c: [0x2f6b2c, 0x3f8436, 0x245522, 0x5a9a41, 0x1f4a20][rnd() * 5 | 0] });
  for (const [e, s0, s1, lean] of [[0, .6, 1.5, .9], [0, 2.3, 3.0, -.8], [0, 3.6, 4.5, .7], [1, .7, 1.9, 1.1], [1, 3.1, 3.9, -.9], [1, 5.0, 6.2, 1.2], [1, 7.6, 8.4, -1], [1, 9.4, 10.6, .8]]) { const w = wall(E[e], E[e + 1]); for (let i = 0; i < 560; i++) { const k = rnd(), y = L2 + .1 + k * (CEIL - L2 - .3), s = s0 + rnd() * (s1 - s0) + lean * (k - .3); if (s > .1 && s < w.len - .1) leafAt(w.at(s, y, .03 + rnd() * .1), .17, w.r); } }
  side0 = '';
  const bush = (x, y, h, n, rad) => { for (let i = 0; i < n; i++) { const a = rnd() * 6.283, q = Math.sqrt(rnd()) * rad; leafAt([X(x) + Math.cos(a) * q, h + rnd() * .55, Z(y) + Math.sin(a) * q], .30, a); } };
  bush(1700, 740, .95, 160, .9); bush(1735, 705, 1, 150, .7); bush(1770, 690, 1.75, 160, .8); bush(1690, 755, .95, 80, .5);

  /* ----- Dark timber stage ----- */
  for (const [o, h] of [[34, .16], [17, .32], [0, .48]]) { const k = o * .7071; block([[1673 - k, 768 - k], [1713, 805], [1799, 890], [1774, 914], [1774, 948], [1526 - k * 1.2 + (o ? 0 : 0), 948], [1526 - k, 914 - k]], h - .16, h, M.dark, true, true); }

  /* ----- Spiral stair: 26 treads over 270 degrees, from the west up to a bridge at Level 2 ----- */
  const SC = [X(880), Z(755)], ri = .78, ro = 2.05, NT = 26, H2 = 4.2, a0 = Math.PI, da = 1.5 * Math.PI / NT, at = (a, r, y) => V(SC[0] + Math.cos(a) * r, y, SC[1] + Math.sin(a) * r);
  { const s = new THREE.Shape(); s.absarc(0, 0, ro - .06, -da * .54, da * .54, false); s.absarc(0, 0, ri + .04, da * .54, -da * .54, true); const g = new THREE.ExtrudeGeometry(s, { depth: .05, bevelEnabled: false, curveSegments: 5 }); g.rotateX(Math.PI / 2);
    const tr2 = [], rs = []; for (let i = 0; i < NT; i++) { const a = a0 + (i + .5) * da, y = H2 * (i + 1) / NT; tr2.push({ p: [SC[0], y, SC[1]], r: -a }); const q = at(a0 + i * da, (ri + ro) / 2, y - H2 / NT / 2); rs.push({ p: q.toArray(), r: -(a0 + i * da), s: [ro - ri - .1, H2 / NT, .02] }); }
    G.add(instances(g, M.grey, tr2), instances(BOX, M.grey, rs)); }
  const ribbon = (f, n = 72, mat = M.white) => { const pos = [], idx = []; for (let i = 0; i <= n; i++) { const pts = f(a0 + i / n * NT * da, i / n); pts.forEach(p => pos.push(p.x, p.y, p.z)); const m = pts.length; if (i < n) for (let j = 0; j < m; j++) { const a = i * m + j, b = i * m + (j + 1) % m; idx.push(a, a + m, b, b, a + m, b + m); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2)); g.setIndex(idx); const flatG = g.toNonIndexed(); g.computeVertexNormals(); flatG.computeVertexNormals(); return add(new THREE.Mesh(flatG, mat)); };
  const smoothWhite = std({ color: 0xf3f0ea, roughness: .7, side: THREE.DoubleSide }), hy = k => H2 * k;
  ribbon((a, k) => [at(a, ro + .05, hy(k) + .32), at(a, ro + .05, Math.max(.0, hy(k) - .42)), at(a, ro - .06, Math.max(0, hy(k) - .42)), at(a, ro - .06, hy(k) + .32)], 90, smoothWhite);
  ribbon((a, k) => [at(a, ri + .05, hy(k) + .30), at(a, ri + .05, Math.max(0, hy(k) - .38)), at(a, ri - .05, Math.max(0, hy(k) - .38)), at(a, ri - .05, hy(k) + .30)], 90, smoothWhite);
  ribbon((a, k) => [at(a, ro, Math.max(0, hy(k) - .40)), at(a, ri, Math.max(0, hy(k) - .36)), at(a, ri, Math.max(0, hy(k) - .38)), at(a, ro, Math.max(0, hy(k) - .42))], 90, smoothWhite);
  for (const r of [ro, ri]) {
    ribbon((a, k) => [at(a, r + .008, hy(k) + 1.12), at(a, r + .008, hy(k) + .32), at(a, r - .008, hy(k) + .32), at(a, r - .008, hy(k) + 1.12)], 90, M.glass).castShadow = false;
    const pts = []; for (let i = 0; i <= 60; i++) pts.push(at(a0 + i / 60 * NT * da, r - (r === ro ? .07 : -.07), hy(i / 60) + 1.05)); add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 110, .026, 8), M.steel));
    for (let i = 0, n = r === ro ? 15 : 8; i <= n; i++) { const k = i / n, q = at(a0 + k * NT * da, r - (r === ro ? .07 : -.07), hy(k) + .58); bars.push({ p: q.toArray(), r: -(a0 + k * NT * da), s: [.035, .95, .035] }); }
  }
  { const br = [[880, 775], [880, 825], [826, 825], [776, 775]]; block(br, H2 - .3, H2, M.white); rail([880, 775], [776, 775], H2); rail([826, 825], [880, 825], H2); }
  // Curved bench and planter round the foot of the stair, left open where the plan puts S3 and T8.
  for (const [s, e] of [[1.08, 2.62], [3.86, 5.18]]) for (const [r0, r1, h, m] of [[2.72, 3.14, .44, 'bench'], [2.66, 2.72, .62, 'white'], [2.22, 2.28, .62, 'white']]) { const sh = new THREE.Shape(); sh.absarc(0, 0, r1, s, e, false); sh.absarc(0, 0, r0, e, s, true); const g = new THREE.ExtrudeGeometry(sh, { depth: h, bevelEnabled: false, curveSegments: 40 }); g.rotateX(Math.PI / 2); const o = new THREE.Mesh(g, m === 'bench' ? std({ map: T.clad_c, color: 0xe0bf94, roughness: .6 }) : M.white); o.position.set(SC[0], h, SC[1]); add(o, true, true); }
  for (const [s, e] of [[1.12, 2.58], [3.9, 5.14]]) for (let i = 0; i < 260; i++) { const a = s + rnd() * (e - s), r = 2.32 + rnd() * .3; leafAt([SC[0] + Math.cos(a) * r, .5 + rnd() * .42, SC[1] + Math.sin(a) * r], .2, rnd() * 6.3); }

  /* ----- Foyer, main entrance steps and doors ----- */
  const FH = 3.1, low = (a, b, k) => { if (k === 'glass') { glassP.push(...one(a, b, 0, FH)); rail(a, b, 2.2, .9); } else if (k === 'clad') { clad(a, b, .02, 1.22); clad(a, b, 1.22, FH); } else plain(a, b, 0, FH); cap(a, b, FH + .02); };
  function one(a, b, y0, y1) { const w = wall(a, b); return [{ p: w.at(w.len / 2, (y0 + y1) / 2), r: w.r, s: [w.len, y1 - y0, .03] }]; }
  // Walls are listed clockwise, so the room stays on the right.
  for (const [a, b, k] of [[[325, 858], [325, 810], ''], [[325, 810], [325, 729], 'glass'], [[325, 729], [325, 656], ''], [[325, 656], [325, 578], 'glass'], [[325, 578], [325, 533], ''], [[325, 533], [414, 432], ''], [[414, 432], [484, 362], ''], [[484, 362], [628, 217], 'clad'], [[628, 217], [677, 167], ''], [[677, 167], [690, 157], ''], [[690, 157], [812, 157], 'glass'], [[812, 157], [812, 240], ''], [[812, 240], [950, 378], ''], [[950, 1010], [812, 1145], ''], [[812, 1145], [812, 1224], ''], [[812, 1224], [677, 1224], 'glass'], [[677, 1224], [414, 960], 'clad'], [[414, 960], [325, 858], '']]) { side0 = a[0] === 325 && b[0] === 325 ? '' : a[1] > 700 ? 'S' : 'N'; low(a, b, k); }
  for (const [a, b, k] of [[[950, 440], [950, 150], ''], [[950, 150], [1200, 150], 'clad'], [[1200, 150], [1200, 318], ''], [[1200, 950], [1200, 1236], ''], [[1200, 1236], [950, 1236], 'clad'], [[950, 1236], [950, 1010], '']]) { side0 = a[1] > 700 ? 'S' : 'N'; low(a, b, k); }
  side0 = '';
  for (const [y, r] of [[150, 0], [1236, Math.PI]]) for (const x of [1012, 1072, 1132]) for (const s of [-1, 1]) { const o = new THREE.Mesh(PLANE, M.steel); o.position.set(X(x) + s * .46, 1.08, Z(y) + (r ? -.05 : .05)); o.rotation.y = r; o.scale.set(.88, 2.16, 1); G.add(o); }
  const ent = []; for (let i = 0; i < 11; i++) { const h = 1.7 - .15 * (i + 1); ent.push({ p: [X(181 - 10.1 * (i + .5)), h / 2 - 1.7, Z(693)], s: [.31, h, 9.7] }); } G.add(instances(BOX, M.grey, ent));
  for (const y of [538, 614, 692, 773, 849]) { const p0 = V(X(178), .95, Z(y)), p1 = V(X(72), -.62, Z(y)); add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.LineCurve3(p0, p1), 1, .03, 8), M.steel)); for (let i = 0; i <= 5; i++) { const q0 = p0.clone().lerp(p1, i / 5); bars.push({ p: [q0.x, q0.y - .46, q0.z], s: [.035, .92, .035] }); } }
  for (const y of [562, 826]) add(new THREE.Mesh(new THREE.CylinderGeometry(.4, .4, 3.6, 32).translate(X(281), 1.8, Z(y)), M.white), true, true);
  for (const [x, y] of [[677, 432], [671, 695]]) add(new THREE.Mesh(new THREE.BoxGeometry(.8, FH, .8).translate(X(x), FH / 2, Z(y)), M.white), true, true);

  /* ----- LT 7A and the Engineering Auditorium: raked rows of blue seats ----- */
  const seats = [], raked = [], rk = Math.SQRT1_2;
  for (const f of [-1, 1]) { const c0 = f < 0 ? [545, 300] : [545, 1092], yaw = f < 0 ? Math.PI / 4 : -Math.PI / 4 + Math.PI, off = (al, o) => [c0[0] + rk * al - rk * o, c0[1] + f * (rk * o) + (f < 0 ? -rk * al : rk * al)];
    for (let i = 0; i < 4; i++) { const L = 330 - i * 26, o = 42 + i * 30, h = .35 + i * .32, p = off(0, o); raked.push({ p: [X(p[0]), h / 2 - .6, Z(p[1])], r: f < 0 ? Math.PI / 4 : -Math.PI / 4, s: [L / PX, h + 1.2, 30 / PX] }); for (let k = 0, n = Math.floor(L / 20); k < n; k++) { const q = off((k - (n - 1) / 2) * 20, o + 2); if (Math.abs(k - (n - 1) / 2) > .9) seats.push({ p: [X(q[0]), h, Z(q[1])], r: f < 0 ? Math.PI / 4 : Math.PI * .75, c: [0x1c4fa3, 0x1f57b1, 0x184690][rnd() * 3 | 0] }); } } }
  G.add(instances(BOX, std({ color: 0x4b4f57, roughness: .95 }), raked));
  G.add(instances(chairGeometry(true), M.seat, seats, { cast: false }));

  /* ----- Ceiling: seen only from below, so it appears in the floor reflections ----- */
  const down = (mat, pts, y) => { const s = poly(pts), g = new THREE.ShapeGeometry(s); g.rotateX(-Math.PI / 2); const ix = g.index.array; for (let i = 0; i < ix.length; i += 3) [ix[i], ix[i + 1]] = [ix[i + 1], ix[i]]; g.computeVertexNormals(); const o = new THREE.Mesh(g, mat); o.position.y = y; o.castShadow = false; G.add(o); return o; };
  down(new THREE.MeshBasicMaterial({ color: 0xb5aa9a }), [[950, 440], [1877, 440], [2000, 560], [2000, 950], [950, 950]], CEIL);
  const lowC = new THREE.MeshBasicMaterial({ color: 0x8d8478 }); for (const p of [[[325, 533], [414, 432], [677, 167], [690, 157], [812, 157], [812, 240], [950, 378], [950, 440], [690, 695], [950, 950], [950, 1010], [812, 1145], [812, 1224], [677, 1224], [414, 960], [325, 858]], [[950, 150], [1200, 150], [1200, 440], [950, 440]], [[950, 950], [1200, 950], [1200, 1236], [950, 1236]], [[1200, 318], [1480, 318], [1480, 440], [1200, 440]]]) down(lowC, p, 3.25);
  for (const t of SKY) down(new THREE.MeshBasicMaterial({ color: new THREE.Color(9, 9, 8.6) }), t, CEIL - .03);
  // Stand-ins for the outer faces of the long walls. Only the reflection pass sees them.
  const mirror = new THREE.Group(); mirror.visible = false; for (const [y, f] of [[440, -1], [950, 1]]) { const o = new THREE.Mesh(PLANE, lowC); o.position.set(X(1475), CEIL / 2, Z(y)); o.rotation.y = f > 0 ? 0 : Math.PI; o.scale.set(1050 / PX, CEIL, 1); mirror.add(o); } G.add(mirror); engine.mirror = mirror;
  const strip = (a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy), n = [-dy / l * 4, dx / l * 4]; down(M.lit, [[a[0] + n[0], a[1] + n[1]], [b[0] + n[0], b[1] + n[1]], [b[0] - n[0], b[1] - n[1]], [a[0] - n[0], a[1] - n[1]]], CEIL - .04); };
  for (const [a, b] of [[[1000, 500], [1180, 560]], [[1180, 560], [1380, 520]], [[1100, 900], [1300, 850]], [[1300, 850], [1520, 890]], [[1520, 520], [1680, 600]]]) strip(a, b);

  G.add(instances(PLANE, M.walnut, woods.map(w => ({ uv: [1.5, .8, rnd(), rnd()], ...w }))));
  const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute([0, -.5, 0, .27, 0, .07, 0, .6, 0, -.27, 0, .07], 3)); lg.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(8), 2)); lg.setIndex([0, 1, 2, 0, 2, 3]); lg.computeVertexNormals();
  const barM = std({ color: 0xffffff, metalness: .5, roughness: .4 }), sides = {}, ochreM = std({ color: 0x8a6a1c, emissive: 0x3a2806, roughness: .8 });
  for (const s of ['', 'N', 'S', 'E']) { const g = sides[s] = new THREE.Group(), put = (geo, mat, list, o) => { const l = list.filter(i => i.g === s); if (l.length) g.add(instances(geo, mat, l, o)); }; put(PLANE, M.pane, panes, { cast: false }); put(PLANE, ochreM, ochre, { cast: false }); put(PLANE, M.lit, spots, { cast: false });
    put(PLANE, M.clad, boards, { contact: true }); put(PLANE, M.gap, backs, { cast: false }); put(BOX, M.white, caps); put(PLANE, M.white, whites, { contact: true }); put(BOX, M.yellow, yl, { cast: false }); put(BOX, M.glass, glassP, { cast: false, receive: false }); put(BOX, M.steel, rails); put(BOX, barM, bars.map(b => ({ c: 0xbfc3c7, ...b }))); put(lg, M.leaf, leaves, { cast: false }); G.add(g); }
  G.traverse(o => { if (o.isMesh) o.matrixAutoUpdate = false, o.updateMatrix(); });
  engine.scene.add(G);
  // Open the model towards the camera.
  return { M, face(c, top) { sides.N.visible = top || c.z > Z(440) + 4; sides.S.visible = top || c.z < Z(950) - 4; sides.E.visible = top || c.x < X(2000) - 4; } };
}

// Moulded shell chair like the ones in the atrium. The lecture version has a plain pedestal.
export function chairGeometry(lecture) {
  const parts = [], shell = new THREE.PlaneGeometry(.46, 1, lecture ? 2 : 6, lecture ? 5 : 12), p = shell.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), t = p.getY(i) + .5, a = Math.min(1, t / .48), b = Math.max(0, (t - .48) / .52), side = (x / .23) ** 2; p.setXYZ(i, x * (1 - .12 * b), .45 + b * .40 + side * .035 * (1 - b) + (t < .08 ? -.02 : 0), .24 - a * .42 - b * .10 + side * .05 * b); }
  shell.computeVertexNormals(); const back = shell.clone(); const ix = back.index.array; for (let i = 0; i < ix.length; i += 3) [ix[i], ix[i + 1]] = [ix[i + 1], ix[i]]; back.computeVertexNormals(); parts.push(shell, back);
  if (lecture) parts.push(new THREE.BoxGeometry(.08, .44, .3).translate(0, .22, -.02));
  return merge(parts);
}
export function legsGeometry() { const l = []; for (const x of [-1, 1]) for (const z of [-1, 1]) { const g = new THREE.CylinderGeometry(.016, .012, .47, 7); g.rotateZ(x * .16); g.rotateX(-z * .16); g.translate(x * .185, .225, z * .185 - .02); l.push(g); } return merge(l); }
export function merge(gs) {
  const pos = [], nor = [], uv = [], idx = []; let o = 0;
  for (const g of gs) { pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array); uv.push(...g.attributes.uv.array); for (const i of g.index.array) idx.push(i + o); o += g.attributes.position.count; }
  const m = new THREE.BufferGeometry(); m.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); m.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); m.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); m.setIndex(idx); return m;
}
