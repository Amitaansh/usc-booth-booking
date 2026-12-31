// The flat floor plan: plain shapes, no textures. Used by companies to pick and by USC to manage.
const NS = 'http://www.w3.org/2000/svg', el = (n, a = {}, p) => { const e = document.createElementNS(NS, n); for (const k in a) e.setAttribute(k, a[k]); p?.append(e); return e; };
export const OUTLINE = 'M181 533H325L414 432L677 167L690 157H812V240L950 378V165H1200V318H1480V440H1877L2000 560V950H1200V1225H950V1010L812 1145V1224H677L414 960L325 858H181Z';
export const CX = 1067, CY = 690, BOX = [165, 141, 2016, 1241];
const poly = p => 'M' + p.map(q => q.join(' ')).join('L') + 'Z';
const flight = (x, y, ux, uy, wx, wy, w, n = 13, t = 10.16) => { let d = ''; for (let i = 0; i <= n; i++) { const a = x + ux * t * i, b = y + uy * t * i; d += `M${a.toFixed(1)} ${b.toFixed(1)}l${(wx * w).toFixed(1)} ${(wy * w).toFixed(1)}`; } return d; };
const SPIRAL = [...Array(20)].map((_, i) => { const a = Math.PI + i / 19 * 1.5 * Math.PI, c = Math.cos(a), s = Math.sin(a); return `M${(880 + c * 26).toFixed(1)} ${(755 + s * 26).toFixed(1)}L${(880 + c * 66).toFixed(1)} ${(755 + s * 66).toFixed(1)}`; }).join('');
const NAMES = [['Main\nentrance', 253, 695], ['Block E3A', 751, 190], ['Carpark', 745, 1192], ['Lifts', 1075, 272], ['Lifts', 1075, 1118], ['Café', 1340, 379], ['Spiral stairs', 846, 846], ['Stage', 1690, 885], ['Stairs to Level 2', 1770, 500], ['Registration', 616, 960], ['Registration', 874, 246]];

export function makePlan(svg, { onpick, grab } = {}) {
  svg.textContent = ''; const g = el('g', {}, svg), under = el('g', {}, g), base = el('g', { class: 'fix' }, g), booths = el('g', {}, g), names = el('g', { class: 'nm', 'aria-hidden': true }, g);
  el('path', { d: OUTLINE, class: 'hall' }, base);
  el('path', { d: 'M1200 318H1480V440H1200Z' + poly([[1673, 768], [1713, 805], [1799, 890], [1774, 914], [1774, 950], [1526, 950], [1526, 914]]) + poly([[1756, 630], [1820, 694], [1888, 760], [1944, 704], [2000, 760], [2000, 950], [1774, 950], [1774, 914], [1799, 890], [1713, 795], [1652, 737]]), class: 'solid' }, base);
  el('path', { d: 'M950 440H1200M950 950H1200M325 533V858M1200 440H1480' + flight(1597, 642, .696, -.718, .716, .698, 114.6) + flight(1798, 664, .716, .698, .696, -.718, 70) + SPIRAL, class: 'line' }, base); el('circle', { cx: 880, cy: 755, r: 68, class: 'ring' }, base); el('circle', { cx: 880, cy: 755, r: 26, class: 'ring' }, base);
  let W = 1, H = 1, pad = [0, 0, 0, 0], rot = 0, fitS = 1; const v = { s: 1, x: 0, y: 0 }, P = { v, nodes: {}, layout: [], svg, under };
  const words = NAMES.map(([t, x, y]) => { const e = el('text', { x, y }, names), l = t.split('\n'); l.forEach((k, i) => { el('tspan', { x, dy: i ? '1.12em' : `${-(l.length - 1) * .56}em` }, e).textContent = k; }); return [e, x, y]; });
  const turn = (e, x, y) => e.setAttribute('transform', `rotate(${-rot} ${x} ${y})`);
  const apply = () => { g.setAttribute('transform', `translate(${v.x.toFixed(2)} ${v.y.toFixed(2)}) scale(${v.s.toFixed(4)}) rotate(${rot}) translate(${-CX} ${-CY})`); svg.style.setProperty('--px', 1 / v.s); };
  P.place = b => { const n = P.nodes[b.id]; if (!n) return; n.r.setAttribute('x', b.x - b.w / 2 + 2); n.r.setAttribute('y', b.y - b.h / 2 + 2); n.r.setAttribute('width', b.w - 4); n.r.setAttribute('height', b.h - 4); n.r.setAttribute('transform', `rotate(${b.a} ${b.x} ${b.y})`); n.t.setAttribute('x', b.x); n.t.setAttribute('y', b.y); turn(n.t, b.x, b.y); };
  P.set = layout => { P.layout = layout; P.nodes = {}; booths.textContent = ''; for (const b of layout) { const e = el('g', { class: 'bk', 'data-tier': b.tier, 'data-id': b.id }, booths), r = el('rect', {}, e), t = el('text', {}, e); t.textContent = b.tier === 'usc' ? '' : b.id; P.nodes[b.id] = { e, r, t }; if (b.tier !== 'usc' || grab) { e.setAttribute('role', 'button'); e.addEventListener('keydown', k => { if (k.key === 'Enter' || k.key === ' ') { k.preventDefault(); onpick?.(b.id); } }); } P.place(b); } };
  // state(b) gives { s: free | lock | off | held | mine, label, tab }
  P.paint = state => { for (const b of P.layout) { const n = P.nodes[b.id], o = state(b); if (n.e.dataset.s !== o.s) { if (n.e.dataset.s && (o.s === 'off' || o.s === 'held')) { n.e.classList.remove('pop'); void svg.clientWidth; n.e.classList.add('pop'); } n.e.dataset.s = o.s; } n.e.setAttribute('aria-label', o.label); if (b.tier !== 'usc' || grab) n.e.setAttribute('tabindex', o.tab ? 0 : -1); n.t.textContent = o.text ?? (b.tier === 'usc' ? '' : b.id); } };
  P.fit = (w, h, p = pad) => { W = w; H = h; pad = p; const [t, r, b, l] = p, aw = w - l - r, ah = h - t - b; rot = ah > aw * 1.05 ? 90 : 0; const bw = BOX[2] - BOX[0], bh = BOX[3] - BOX[1]; v.s = fitS = rot ? Math.min(aw / bh, ah / bw) : Math.min(aw / bw, ah / bh);
    const mx = ((BOX[0] + BOX[2]) / 2 - CX) * v.s, my = ((BOX[1] + BOX[3]) / 2 - CY) * v.s; v.x = l + aw / 2 - (rot ? -my : mx); v.y = t + ah / 2 - (rot ? mx : my); apply(); for (const [e, x, y] of words) turn(e, x, y); for (const b of P.layout) P.place(b); };
  const clamp = () => { const m = Math.max(0, v.s / fitS - 1), cx = W / 2, cy = H / 2, rx = W * .5 * m + W * .12, ry = H * .5 * m + H * .12; v.x = Math.max(cx - rx - W * .2, Math.min(cx + rx + W * .2, v.x)); v.y = Math.max(cy - ry - H * .1, Math.min(cy + ry + H * .1, v.y)); };
  P.zoom = (k, x = W / 2, y = H / 2) => { const s = Math.max(fitS, Math.min(fitS * 5, v.s * k)), q = s / v.s; if (s === fitS) return P.fit(W, H); v.x = x + (v.x - x) * q; v.y = y + (v.y - y) * q; v.s = s; clamp(); apply(); };
  P.pan = (dx, dy) => { if (v.s <= fitS * 1.001) return; v.x += dx; v.y += dy; clamp(); apply(); };
  P.zoomed = () => v.s > fitS * 1.01; P.turned = () => rot === 90;
  // Zoom in on one booth (used when 3D is not available).
  P.focus = (b, cx, cy, k = 2.6) => { v.s = fitS * k; const dx = (b.x - CX) * v.s, dy = (b.y - CY) * v.s; v.x = cx - (rot ? -dy : dx); v.y = cy - (rot ? dx : dy); apply(); };
  P.toPlan = (px, py) => { const r = svg.getBoundingClientRect(), a = (px - r.left - v.x) / v.s, b = (py - r.top - v.y) / v.s; return rot ? [b + CX, -a + CY] : [a + CX, b + CY]; };
  P.at = (px, py, tol = 3) => { const [x, y] = P.toPlan(px, py); let best = null, bd = tol / v.s; for (const b of P.layout) { if (b.tier === 'usc' && !grab) continue; const a = b.a * Math.PI / 180, dx = x - b.x, dy = y - b.y, d = Math.max(Math.abs(dx * Math.cos(a) + dy * Math.sin(a)) - b.w / 2, Math.abs(-dx * Math.sin(a) + dy * Math.cos(a)) - b.h / 2); if (d < bd) { bd = d; best = b; } } return best; };
  // Mouse, touch and pinch. Whatever is nearest the tap is picked, so small booths are easy to hit on a phone.
  const ptr = new Map(); let moved = 0, pinch = 0, drag = null;
  svg.addEventListener('pointerdown', e => { ptr.set(e.pointerId, [e.clientX, e.clientY]); moved = 0; pinch = 0; drag = grab && ptr.size === 1 ? grab.start(P.at(e.clientX, e.clientY, 2)) : null; svg.setPointerCapture(e.pointerId); });
  svg.addEventListener('pointermove', e => { const o = ptr.get(e.pointerId); if (!o) return; const dx = e.clientX - o[0], dy = e.clientY - o[1]; if (moved < 6 && (moved += Math.hypot(dx, dy)) < 6) return; ptr.set(e.pointerId, [e.clientX, e.clientY]);
    if (ptr.size === 2) { const [a, b] = [...ptr.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]), r = svg.getBoundingClientRect(); if (pinch) P.zoom(d / pinch, (a[0] + b[0]) / 2 - r.left, (a[1] + b[1]) / 2 - r.top); pinch = d; return; }
    if (drag) grab.move(drag, ...(rot ? [dy / v.s, -dx / v.s] : [dx / v.s, dy / v.s])); else P.pan(dx, dy); });
  const up = e => { if (!ptr.delete(e.pointerId)) return; const d = drag; drag = null; if (d && moved >= 6) return grab.end(d); if (moved < 6 && e.type === 'pointerup') { const b = P.at(e.clientX, e.clientY, e.pointerType === 'touch' ? 24 : 3); onpick?.(b?.id || null); } };
  svg.addEventListener('pointerup', up); svg.addEventListener('pointercancel', up);
  svg.addEventListener('wheel', e => { e.preventDefault(); const r = svg.getBoundingClientRect(); P.zoom(Math.exp(-e.deltaY * .0016), e.clientX - r.left, e.clientY - r.top); }, { passive: false });
  return P;
}
