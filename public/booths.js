// The instanced booths, built from the saved layout.
import * as THREE from 'three';
import { X, Z, PX } from './engine.js';
import { chairGeometry, legsGeometry, merge, varied } from './hall.js';

export const TIER = { gold: 0xe3a72c, silver: 0x9ba7bf, standard: 0x2c45e6, usc: 0x0b1140, off: 0xb9bdc6, mine: 0xff8000 };
let AR = 6; const AC = 8, CW = 160, CH = 352, O = new THREE.Object3D(), M4 = new THREE.Matrix4(), c0 = new THREE.Color();

export class Booths {
  constructor(engine, T, logo, layout) {
    this.engine = engine; this.logo = logo; this.T = T;
    const B = this.list = layout.map(({ id, x, y, a, f, tier, w, h }, i) => { const r = a * Math.PI / 180; return { i, id, x, y, a, f, tier, w, h, wx: X(x), wz: Z(y), nx: -Math.sin(r) * f, nz: Math.cos(r) * f, yaw: -r + (f < 0 ? Math.PI : 0), n: w > 120 ? 2 : 1, up: 0, uv: 0, prop: 1, pv: 0, y0: 0, yv: 0, at: 0, k: 1, col: new THREE.Color(TIER[tier]), fixed: tier === 'usc' }; });
    AR = Math.max(6, Math.ceil(B.length / AC));
    // Banner artwork: one atlas, one cell per booth, drawn in the brochure's own layout.
    const cv = this.cv = document.createElement('canvas'); cv.width = AC * CW; cv.height = AR * CH; this.tex = new THREE.CanvasTexture(cv); this.tex.colorSpace = THREE.SRGBColorSpace; this.tex.anisotropy = 8; B.forEach(b => this.art(b));
    const std = o => new THREE.MeshStandardMaterial(o), P = this.parts = [], S = this.group = new THREE.Group(); engine.scene.add(S);
    // Each part: geometry, material, and where it sits in one booth (x across, z towards the visitor).
    const part = (geo, mat, spots, o = {}) => { const list = []; for (const b of B) for (const s of spots(b)) list.push({ b, ...s }); if (o.uv) { geo = geo.clone(); const a = new Float32Array(list.length * 4); list.forEach((l, i) => a.set(l.uv, i * 4)); geo.setAttribute('aUv', new THREE.InstancedBufferAttribute(a, 4)); }
      const m = new THREE.InstancedMesh(geo, mat, list.length); m.castShadow = o.cast !== false; m.receiveShadow = true; m.frustumCulled = false; m.userData.contact = !!o.contact; if (o.tint) list.forEach((l, i) => m.setColorAt(i, l.c !== undefined ? c0.set(l.c) : l.b.col)); S.add(m); P.push({ m, list, tint: o.tint, rise: o.rise !== false, prop: o.prop, deep: o.deep || 1 }); return m; };
    const W = b => b.w / PX - .1, D = b => b.h / PX - .08, each = (b, f) => [...Array(b.n).keys()].flatMap(i => f((i - (b.n - 1) / 2) * W(b) / b.n, i));
    const box = new THREE.BoxGeometry(1, 1, 1).translate(0, .5, 0);
    const fab = std({ map: T.cloth_c, normalMap: T.cloth_n, roughness: .95, normalScale: new THREE.Vector2(.9, .9) }), rug = std({ map: T.carpet_c, normalMap: T.carpet_n, roughness: 1, normalScale: new THREE.Vector2(1.2, 1.2) });
    varied(fab); varied(rug); const alu = std({ color: 0xd3d6da, metalness: 1, roughness: .32 }), white = std({ color: 0xf3f2ef, roughness: .45 }), oak = std({ color: 0xc79a63, roughness: .6 });
    // Booth boundary: carpet tile with an aluminium edge.
    part(box, rug, b => [{ p: [0, .006, 0], s: [W(b) - .04, .018, D(b) - .04], uv: [W(b) * 1.1, D(b) * 1.1, 0, 0] }], { uv: 1, tint: 1, rise: false, cast: false });
    part(box, alu, b => [[0, D(b) / 2, W(b), .022], [0, -D(b) / 2, W(b), .022]].map(([x, z, w]) => ({ p: [x, .004, z], s: [w, .028, .024] })).concat([-1, 1].map(s => ({ p: [s * W(b) / 2, .004, 0], s: [.024, .028, D(b)] }))), { rise: false, cast: false });
    // Low partition: fabric panel in a metal frame.
    part(box, fab, b => each(b, x => [{ p: [x, .07, -D(b) / 2 + .05], s: [W(b) / b.n - .09, .93, .028], uv: [2, 1, 0, 0] }]), { uv: 1, tint: 1, contact: 1, deep: .30 });
    part(box, alu, b => [...Array(b.n + 1).keys()].map(i => ({ p: [(i / b.n - .5) * (W(b) - .03), 0, -D(b) / 2 + .05], s: [.036, 1.04, .036] })).concat([.05, 1.0].map(y => ({ p: [0, y, -D(b) / 2 + .05], s: [W(b) - .03, .032, .036] }))));
    // Table under a fitted cloth, with a slight flare so it hangs like fabric.
    const cloth = new THREE.BoxGeometry(1, 1, 1, 26, 6, 12).translate(0, .5, 0), cp = cloth.attributes.position; for (let i = 0; i < cp.count; i++) { const x = cp.getX(i), y = cp.getY(i), z = cp.getZ(i), dn = 1 - y, wv = Math.sin(x * 34 + z * 5) * .010 + Math.sin(z * 46 + x * 7) * .008; if (y < .999) { if (Math.abs(x) > .499) cp.setX(i, x + Math.sign(x) * (.012 * dn + wv * dn)); if (Math.abs(z) > .499) cp.setZ(i, z + Math.sign(z) * (.03 * dn + wv * 2 * dn)); } } cloth.computeVertexNormals();
    part(cloth, fab, b => each(b, x => [{ p: [x + .16, .02, D(b) * .17], s: [1.22, .73, .60], uv: [2.4, 1.6, 0, 0] }]), { uv: 1, tint: 1, contact: 1, prop: 1, deep: .42 });
    // Roll-up banner.
    const ban = new THREE.PlaneGeometry(.78, 1.86).translate(0, 1.0, 0), bm = std({ map: this.tex, roughness: .55 }); varied(bm); part(new THREE.PlaneGeometry(.78, 1.86).rotateY(Math.PI).translate(0, 1.0, -.004), std({ color: 0xe9e7e2, roughness: .6 }), b => each(b, x => [{ p: [x - W(b) / b.n / 2 + .46, 0, -D(b) / 2 + .17] }]), { prop: 1, cast: false });
    part(ban, bm, b => each(b, x => [{ p: [x - W(b) / b.n / 2 + .46, 0, -D(b) / 2 + .17], uv: [1 / AC, 1 / AR, (b.i % AC) / AC, 1 - (Math.floor(b.i / AC) + 1) / AR] }]), { uv: 1, prop: 1 });
    part(merge([new THREE.BoxGeometry(.84, .075, .17).translate(0, .038, 0), new THREE.BoxGeometry(.80, .022, .022).translate(0, 1.935, 0), new THREE.CylinderGeometry(.008, .008, 1.9, 6).translate(0, .97, -.02)]), alu, b => each(b, x => [{ p: [x - W(b) / b.n / 2 + .46, 0, -D(b) / 2 + .165] }]), { contact: 1, prop: 1 });
    // Chairs, laptop, brochures.
    const ch = b => each(b, x => [{ p: [x + .30, 0, -.19], r: .06 }, { p: [x + .84, 0, -.20], r: -.10 }]);
    part(chairGeometry(false), white, ch, { prop: 1 }); part(legsGeometry(), oak, ch, { contact: 1, prop: 1 });
    const lap = merge([new THREE.BoxGeometry(.34, .016, .23), new THREE.BoxGeometry(.34, .22, .010).rotateX(.35).translate(0, .11, .145)]); part(lap, std({ color: 0x9da2a8, metalness: .8, roughness: .35 }), b => each(b, (x, i) => [{ p: [x + .30, .76, D(b) * .13], r: .12 }]), { prop: 1 });
    part(new THREE.BoxGeometry(.21, .03, .29), std({ color: 0xffffff, roughness: .6 }), b => each(b, x => [{ p: [x - .22, .765, D(b) * .22], r: .1, c: 0xfff3ea }, { p: [x + .02, .765, D(b) * .24], r: -.12, c: 0xff8000 }]), { tint: 1, prop: 1 });
    // USC area: carpet and a printed backdrop.
    const usc = new THREE.Group(); usc.position.set(X(621), 0, Z(956)); usc.rotation.y = -Math.PI / 4; const rg = new THREE.Mesh(new THREE.BoxGeometry(9.3, .02, 3.6), std({ normalMap: T.carpet_n, color: 0x0b1140, roughness: 1 })); rg.position.y = .012; rg.receiveShadow = true;
    const bd = document.createElement('canvas'); bd.width = 2048; bd.height = 768; this.backdrop = bd; this.bdTex = new THREE.CanvasTexture(bd); this.bdTex.colorSpace = THREE.SRGBColorSpace; this.bdTex.anisotropy = 8; this.drawBackdrop();
    const bk = new THREE.Mesh(new THREE.BoxGeometry(6.4, 2.4, .08), [alu, alu, alu, alu, std({ color: 0x0b1140 }), std({ map: this.bdTex, roughness: .7 })]); bk.position.set(0, 1.22, 1.55); bk.castShadow = bk.receiveShadow = true; bk.userData.contact = true; usc.add(rg, bk); S.add(usc);
  }
  remove() { this.engine.scene.remove(this.group); this.group.traverse(o => { if (o.isMesh) { o.geometry.dispose(); for (const m of [o.material].flat()) m.dispose(); o.dispose?.(); } }); this.tex.dispose(); this.bdTex.dispose(); }
  art(b, name) {
    const g = this.cv.getContext('2d'), x = (b.i % AC) * CW, y = Math.floor(b.i / AC) * CH, w = CW, h = CH; g.save(); g.translate(x, y); g.beginPath(); g.rect(0, 0, w, h); g.clip(); g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.textBaseline = 'alphabetic';
    g.fillStyle = '#d7263d'; g.font = 'italic 15px "ICF Serif"'; g.fillText('Internship &', 14, 34); g.fillText('Career Fair 2027', 14, 52); g.fillStyle = '#ff8000'; g.letterSpacing = '-3px';
    const t = name || (b.fixed ? 'Register' : b.id); let s = 78; do g.font = `700 ${s}px "ICF Heros"`; while (g.measureText(t).width > w - 26 && s-- > 16); g.fillText(t, 12, 66 + s * .86); g.letterSpacing = '0px'; g.fillStyle = '#d7263d'; g.fillRect(14, 158, w - 28, 2); g.fillStyle = '#fff2e8'; g.fillRect(14, 176, w - 28, 96); g.fillStyle = '#ff8000'; g.fillRect(14, 176, 5, 96); g.fillStyle = '#0b1140'; g.fillRect(28, 194, 92, 5); g.fillRect(28, 210, 108, 5); g.fillRect(28, 226, 74, 5); g.fillRect(28, 242, 98, 5); g.fillStyle = '#05081f'; g.fillRect(0, h - 58, w, 58); if (this.logo?.width) g.drawImage(this.logo, w - 106, h - 46, 92, 92 * this.logo.height / this.logo.width); g.restore(); this.tex.needsUpdate = true;
  }
  drawBackdrop() { const g = this.backdrop.getContext('2d'); g.fillStyle = '#0a1036'; g.fillRect(0, 0, 2048, 768); g.fillStyle = '#ff8000'; g.letterSpacing = '-9px'; g.font = '700 210px "ICF Heros"'; g.fillText('Internship &', 90, 290); g.fillText('Career Fair', 90, 482); g.letterSpacing = '-1px'; g.fillStyle = '#fff'; g.font = 'italic 74px "ICF Serif"'; g.fillText('NUS Electrical and Computer Engineering, 2027', 96, 610); g.fillStyle = '#ff8000'; g.fillRect(0, 700, 2048, 68); if (this.logo?.width) g.drawImage(this.logo, 1500, 90, 440, 440 * this.logo.height / this.logo.width); this.bdTex.needsUpdate = true; }
  // Place every instance of a booth from its animated state. Only called while something is moving.
  sync() {
    for (const b of this.list) this.base(b);
    for (const { m, list, tint, rise, prop, deep } of this.parts) {
      list.forEach((l, i) => { const b = l.b, s = l.s || [1, 1, 1], k = prop ? Math.max(.0001, b.prop) : rise ? Math.max(.001, b.up) : 1, f = prop ? Math.min(1, k * 1.6) : 1; O.position.set(l.p[0], l.p[1] * k, l.p[2]); O.rotation.set(0, l.r || 0, 0); O.scale.set(s[0] * f, s[1] * k, s[2] * f); O.updateMatrix(); m.setMatrixAt(i, M4.multiplyMatrices(b.mat, O.matrix)); if (tint && l.c === undefined) m.setColorAt(i, c0.copy(b.col).multiplyScalar(b.hot ? 1 : deep)); });
      m.instanceMatrix.needsUpdate = true; if (tint) m.instanceColor.needsUpdate = true;
    }
  }
  base(b) { O.position.set(b.wx, Math.max(-.02, b.y0), b.wz); O.rotation.set(0, b.yaw, 0); O.scale.set(1, 1, 1); O.updateMatrix(); (b.mat ||= new THREE.Matrix4()).copy(O.matrix); }
}
