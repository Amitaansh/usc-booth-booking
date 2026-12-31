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
  spawn(k, x, z, yaw, act) {
    const { o, s } = this.src[k % this.src.length], root = clone(o), mix = new THREE.AnimationMixer(root), p = { root, s, mix, act: {}, x, z, yaw, cur: null, path: null }; const h = .95 + (k * 37 % 10) / 110; root.scale.multiplyScalar(h); p.h = h;
    for (const n of ['walk', 'idle', 'talk', 'listen']) { p.act[n] = mix.clipAction(this.clips[`${s}_${n}`]); }
    root.position.set(x, 0, z); root.rotation.y = yaw; this.engine.scene.add(root); this.all.push(p); this.play(p, act, 0); p.act[act].time = (k * 1.7) % p.act[act].getClip().duration; return p;
  }
  play(p, n, fade = .35) { if (p.cur === n) return; const a = p.act[n]; a.reset().play(); if (p.cur) { a.crossFadeFrom(p.act[p.cur], fade, false); } p.cur = n; if (n === 'walk') a.timeScale = 1.06; else a.time = Math.random() * 4; }
  // Walk through points, then turn to face yaw and carry on with an action.
  go(p, pts, yaw, then, loop) { p.path = pts.map(q => [...q]); p.endYaw = yaw; p.then = then; p.loop = loop ? pts : null; this.play(p, 'walk'); }
  clear() { for (const p of this.all) { p.mix.stopAllAction(); this.engine.scene.remove(p.root); } this.all = []; }
  show(v) { for (const p of this.all) p.root.visible = v; }
  update(dt) {
    let any = false;
    for (const p of this.all) { if (!p.root.visible) continue; any = true;
      if (p.wait > 0) { p.wait -= dt; if (p.wait <= 0) this.go(p, ...p.next); }
      if (p.path) { const [tx, tz] = p.path[0], dx = tx - p.x, dz = tz - p.z, d = Math.hypot(dx, dz), v = SPEED[p.s] * p.h * 1.06 * dt, want = Math.atan2(dx, dz); p.yaw += Math.atan2(Math.sin(want - p.yaw), Math.cos(want - p.yaw)) * Math.min(1, dt * 7);
        if (d < Math.max(.06, v)) { p.path.shift(); if (!p.path.length) { if (p.loop) p.path = p.loop.map(q => [...q]); else { p.path = null; this.play(p, p.then); } } } else { p.x += dx / d * v; p.z += dz / d * v; } }
      else if (p.endYaw !== undefined) p.yaw += Math.atan2(Math.sin(p.endYaw - p.yaw), Math.cos(p.endYaw - p.yaw)) * Math.min(1, dt * 5);
      p.root.position.set(p.x, 0, p.z); p.root.rotation.y = p.yaw; p.mix.update(dt);
    }
    return any;
  }
}
