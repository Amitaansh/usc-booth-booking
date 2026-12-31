// Visitors and booth representatives: rigged Microsoft Rocketbox avatars (MIT licence) with walk, talk and listen motion.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';

const CAST = [['Male_Adult_10', 'm'], ['Female_Adult_12', 'f'], ['Male_Adult_17', 'm'], ['Female_Adult_05', 'f'], ['Male_Adult_09', 'm'], ['Female_Adult_03', 'f'], ['Male_Adult_16', 'm'], ['Female_Adult_08', 'f'], ['Male_Adult_08', 'm'], ['Female_Adult_14', 'f']];
const SPEED = { m: 1.01, f: 1.21 };

export class People {
  constructor(engine) { this.engine = engine; this.all = []; this.src = []; this.clips = {}; }
  async load(progress) {
    const L = new GLTFLoader(); L.register(q => { q.textureLoader = new THREE.TextureLoader(q.options.manager); return { name: 'plain-images' }; }); const g = async f => { const r = await fetch(`models/${f}.json`); if (!r.ok) throw Error(f + ' ' + r.status); return L.parseAsync(Uint8Array.from(atob((await r.json()).glb), c => c.charCodeAt(0)).buffer, ''); }; (await g('clips')).animations.forEach(c => this.clips[c.name] = c);
    await Promise.all(CAST.map(async ([f, s], i) => { const o = (await g(f)).scene; o.traverse(m => { if (m.isMesh) { m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.userData.contact = true; m.material.envMapIntensity = .8; if (m.material.name === 'opacity') m.castShadow = false; } }); this.src[i] = { o, s }; progress?.(); }));
    this.ready = true;
  }
  spawn(k, x, z, yaw, pose) {
    const { o, s } = this.src[k % this.src.length], root = clone(o), mix = new THREE.AnimationMixer(root), h = .95 + (k * 37 % 10) / 110, p = { root, s, mix, act: {}, x, z, y: 0, yaw, cur: null, h, pace: SPEED[s] * h * (.94 + (k * 53 % 10) / 70) }; root.scale.multiplyScalar(h);
    for (const n of ['walk', 'idle', 'talk', 'listen']) p.act[n] = mix.clipAction(this.clips[`${s}_${n}`]);
    p.legs = ['L', 'R'].map(d => { const [hip, knee, foot] = ['Thigh', 'Calf', 'Foot'].map(b => root.getObjectByName(`Bip01_${d}_${b}`)); return { hip, knee, foot, g: null, q: [hip, knee, foot].map(b => b?.quaternion.clone()) }; });
    root.position.set(x, 0, z); root.rotation.y = yaw; this.engine.scene.add(root); this.all.push(p); this.play(p, pose, 0); p.act[pose].time = (k * 1.7) % p.act[pose].getClip().duration; return p;
  }
  play(p, n, fade = .35) { if (p.cur === n) return; const a = p.act[n]; a.reset().play(); if (p.cur) a.crossFadeFrom(p.act[p.cur], fade, false); p.cur = n; if (n !== 'walk') a.time = Math.random() * 4; }
  clear() { for (const p of this.all) { p.mix.stopAllAction(); this.engine.scene.remove(p.root); } this.all = []; }
  show(v) { for (const p of this.all) p.root.visible = v; }
  update(dt, nav) {
    let any = false;
    for (const p of this.all) { if (!p.root.visible) continue; any = true; const ground = p.ground || 0;
      // The walk plays exactly as fast as the person moves, so feet do not slide.
      if (p.v > .16) { this.play(p, 'walk', .28); p.act.walk.timeScale = Math.max(.5, p.v / (SPEED[p.s] * p.h)); } else if (p.pose && (p.v < .08 || p.cur !== 'walk')) this.play(p, p.pose);
      if (p.bent) { for (const l of p.legs) { l.hip.quaternion.copy(l.q[0]); l.knee.quaternion.copy(l.q[1]); l.foot.quaternion.copy(l.q[2]); } p.bent = false; }
      if (p.set === undefined) { p.y = ground; p.set = 1; } p.root.rotation.y = p.yaw; p.mix.update(dt); p.root.position.set(p.x, p.y, p.z);
      if (nav && !p.floor && (Math.abs(p.y - ground) > .004 || nav.sloped(p.x, p.z) || this.edge(p, nav))) this.step(p, dt, nav); else { p.y = ground; p.root.position.y = ground; for (const l of p.legs) l.g = null; }
    }
    return any;
  }
  edge(p, nav) { const g = p.ground || 0; for (const [x, z] of [[.3, 0], [-.3, 0], [0, .3], [0, -.3]]) if (Math.abs(nav.height(p.x + x, p.z + z) - g) > .01) return true; return false; }
  // On steps each foot lands on the tread under it: the body follows the feet and the knees bend to reach.
  step(p, dt, nav) {
    p.root.updateMatrixWorld(true); const fx = Math.sin(p.yaw), fz = Math.cos(p.yaw), near = h => Math.abs(h - p.y) < .5; let lo = 9, hi = -9;
    for (const l of p.legs) { if (!l.foot) return; l.foot.getWorldPosition(F); let h = -9; for (const o of [-.07, .05, .16]) { const v = nav.height(F.x + fx * o, F.z + fz * o); if (near(v) && v > h) h = v; } if (h < -1) h = p.ground || 0; l.g = l.g === null ? h : l.g + (h - l.g) * Math.min(1, dt * 15); lo = Math.min(lo, l.g); hi = Math.max(hi, l.g); }
    p.y += (lo + (hi - lo) * .32 - p.y) * Math.min(1, dt * 9); p.root.position.y = p.y; p.root.updateMatrixWorld(true); p.bent = true;
    for (const l of p.legs) {
      l.q[0].copy(l.hip.quaternion); l.q[1].copy(l.knee.quaternion); l.q[2].copy(l.foot.quaternion); l.hip.getWorldPosition(A); l.knee.getWorldPosition(K); l.foot.getWorldPosition(F); l.foot.getWorldQuaternion(QF);
      T.copy(F); T.y += l.g - p.y; const a = A.distanceTo(K), b = K.distanceTo(F); N.subVectors(T, A); let d = N.length(); N.divideScalar(d); d = Math.min(d, (a + b) * .998); T.copy(A).addScaledVector(N, d);
      PO.subVectors(K, A); PO.addScaledVector(N, -PO.dot(N)); PO.x += fx * .02; PO.z += fz * .02; PO.addScaledVector(N, -PO.dot(N)); PO.normalize(); const c = Math.max(-1, Math.min(1, (a * a + d * d - b * b) / (2 * a * d))); K2.copy(A).addScaledVector(N, a * c).addScaledVector(PO, a * Math.sqrt(1 - c * c));
      this.aim(l.hip, K.sub(A).normalize(), D.subVectors(K2, A).normalize()); l.knee.getWorldPosition(K); l.foot.getWorldPosition(F); this.aim(l.knee, F.sub(K).normalize(), D.subVectors(T, K).normalize());
      l.knee.getWorldQuaternion(QP); l.foot.quaternion.copy(QP.invert().multiply(QF)); l.foot.updateMatrixWorld(true);
    }
  }
  aim(bone, from, to) { QR.setFromUnitVectors(from, to); bone.getWorldQuaternion(QW).premultiply(QR); bone.parent.getWorldQuaternion(QP).invert(); bone.quaternion.copy(QP.multiply(QW)); bone.updateMatrixWorld(true); }
}
const [A, K, K2, F, T, N, D, PO] = Array.from({ length: 8 }, () => new THREE.Vector3()), [QF, QP, QR, QW] = Array.from({ length: 4 }, () => new THREE.Quaternion());
