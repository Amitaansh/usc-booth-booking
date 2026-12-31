// Renderer: PBR scene, skylight cookie, planar reflections, contact shadows,
// raymarched light shafts and the final composite.
import * as THREE from 'three';

export const PX = 33.3, CX = 1067, CY = 690;            // plan pixels per metre, plan centre
export const X = x => (x - CX) / PX, Z = y => (y - CY) / PX;
export const CEIL = 9.4;
export const SUN = new THREE.Vector3(.40, 1, .16).normalize();
// Triangular skylights over the atrium, as plan pixels.
export const SKY = [
  [[985, 560], [1120, 640], [1015, 690]], [[1185, 690], [1290, 590], [1330, 700]],
  [[1395, 620], [1500, 560], [1480, 690]], [[1130, 800], [1235, 770], [1215, 860]]];

const v2 = p => `vec2(${X(p[0]).toFixed(3)},${Z(p[1]).toFixed(3)})`;
const COOKIE = `
float eaTri(vec2 p,vec2 a,vec2 b,vec2 c){vec2 e0=b-a,e1=c-b,e2=a-c,v0=p-a,v1=p-b,v2=p-c;
 vec2 q0=v0-e0*clamp(dot(v0,e0)/dot(e0,e0),0.,1.),q1=v1-e1*clamp(dot(v1,e1)/dot(e1,e1),0.,1.),q2=v2-e2*clamp(dot(v2,e2)/dot(e2,e2),0.,1.);
 float s=sign(e0.x*e2.y-e0.y*e2.x);
 vec2 d=min(min(vec2(dot(q0,q0),s*(v0.x*e0.y-v0.y*e0.x)),vec2(dot(q1,q1),s*(v1.x*e1.y-v1.y*e1.x))),vec2(dot(q2,q2),s*(v2.x*e2.y-v2.y*e2.x)));
 return -sqrt(d.x)*sign(d.y);}
float eaCookie(vec3 w){float t=(${CEIL.toFixed(2)}-w.y)/${SUN.y.toFixed(4)};vec2 q=w.xz+vec2(${SUN.x.toFixed(4)},${SUN.z.toFixed(4)})*t;float s=1e3;
 ${SKY.map(t => `s=min(s,eaTri(q,${t.map(v2).join(',')}));`).join('\n ')}
 return smoothstep(.20,-.16,s)*step(-.5,w.y);}
`;

// Every lit material sees the skylight cookie and a soft darkening near the floor.
const C = THREE.ShaderChunk;
C.common += COOKIE;
C.lights_fragment_begin = `vec3 eaWorld = cameraPosition - transpose( mat3( viewMatrix ) ) * vViewPosition;\n` +
  C.lights_fragment_begin.replace('getDirectionalLightInfo( directionalLight, directLight );',
    `getDirectionalLightInfo( directionalLight, directLight );
		#if UNROLLED_LOOP_INDEX == 0
			directLight.color *= eaCookie( eaWorld );
		#endif`);
C.aomap_fragment += `
#ifdef STANDARD
	#ifdef EA_FLOOR
		float eaC = texture2D( tContact, ( eaWorld.xz - uRect.xy ) / uRect.zw ).r;
		reflectedLight.indirectDiffuse *= 1. - eaC * .82;
		reflectedLight.directDiffuse *= 1. - eaC * .30;
	#else
		reflectedLight.indirectDiffuse *= mix( .60, 1., smoothstep( 0., 1.5, eaWorld.y ) );
	#endif
#endif`;

const FS = `varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`;
const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), qScene = new THREE.Scene(), qCam = new THREE.Camera();
quad.frustumCulled = false; qScene.add(quad);
const pass = (fragmentShader, uniforms, extra) => new THREE.ShaderMaterial({ vertexShader: FS, fragmentShader, uniforms, depthTest: false, depthWrite: false, ...extra });

export class Engine {
  constructor(host) {
    const r = this.r = new THREE.WebGLRenderer({ antialias: false, alpha: false, powerPreference: 'high-performance' });
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.shadowMap.autoUpdate = false; r.info.autoReset = false;
    host.prepend(r.domElement);
    this.scene = new THREE.Scene();
    this.cam = new THREE.PerspectiveCamera(28, 1, 1, 260);
    this.day = 0; this.q = 2; this.dirty = 2; this.floors = [];
    this.bgNight = new THREE.Color(0x05081f); this.bgDay = new THREE.Color(0xffffff);

    // Light 0 is the sun through the skylights. Light 1 is the broad, soft light of the room.
    const sun = this.sun = new THREE.DirectionalLight(0xffffff, 1), key = this.key = new THREE.DirectionalLight(0xffffff, 1);
    sun.position.copy(SUN).multiplyScalar(40); key.position.set(-11, 34, 13);
    for (const [l, s] of [[sun, 2048], [key, 2048]]) {
      l.castShadow = true; l.shadow.mapSize.set(s, s); l.shadow.bias = -.0004; l.shadow.normalBias = .035;
      Object.assign(l.shadow.camera, { left: -31, right: 31, top: 24, bottom: -24, near: 4, far: 70 });
    }
    key.shadow.radius = 9; sun.shadow.radius = 1.6;
    this.hemi = new THREE.HemisphereLight(0xfff6ea, 0xb99a78, .4);
    this.scene.add(sun, key, this.hemi);

    const hf = { type: THREE.HalfFloatType };
    this.main = new THREE.WebGLRenderTarget(4, 4, { ...hf, samples: 4, depthTexture: new THREE.DepthTexture(4, 4) });
    this.vol = new THREE.WebGLRenderTarget(4, 4, hf);
    this.glow = new THREE.WebGLRenderTarget(4, 4, { ...hf, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
    this.refl = new THREE.WebGLRenderTarget(4, 4, { ...hf, samples: 0, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
    this.rcam = new THREE.PerspectiveCamera();
    this.fu = { tReflect: { value: this.refl.texture }, uRef: { value: new THREE.Matrix4() }, uRefOn: { value: 0 }, tContact: { value: null }, uRect: { value: new THREE.Vector4(-26, -18, 52, 36) } };

    // Contact shadows: a height image taken from under the floor, blurred twice.
    const ct = { type: THREE.UnsignedByteType }; this.c0 = new THREE.WebGLRenderTarget(1040, 720, ct); this.c1 = new THREE.WebGLRenderTarget(1040, 720, ct);
    this.ccam = new THREE.OrthographicCamera(-26, 26, 18, -18, 0, 1.5); this.ccam.position.set(0, -.01, 0); this.ccam.up.set(0, 0, 1); this.ccam.lookAt(0, 1, 0);
    this.cmat = new THREE.MeshDepthMaterial({ side: THREE.DoubleSide }); this.cmat.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace(/gl_FragColor = vec4\( vec3\( 1.0 - fragCoordZ \), opacity \);/, 'float k=1.-fragCoordZ;gl_FragColor=vec4(vec3(k*k*.9),1.);'); };
    this.blur = pass(`varying vec2 vUv;uniform sampler2D t;uniform vec2 d;void main(){float s=0.,w=0.;for(int i=-7;i<=7;i++){float g=exp(-float(i*i)/22.);s+=texture2D(t,vUv+d*float(i)).r*g;w+=g;}gl_FragColor=vec4(vec3(s/w),1.);}`, { t: { value: null }, d: { value: new THREE.Vector2() } });
    this.fu.tContact.value = this.c0.texture;

    this.pv = pass(`varying vec2 vUv;uniform sampler2D tD,tS;uniform mat4 uI,uS;uniform vec3 uC;uniform float uT,uN,uH;
      #include <common>
      #include <packing>
      float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);vec2 u=vec2(37.,17.)*i.z+i.xy;
        vec4 h=fract(sin(vec4(dot(u,vec2(127.1,311.7)),dot(u+vec2(1.,0.),vec2(127.1,311.7)),dot(u+vec2(0.,1.),vec2(127.1,311.7)),dot(u+1.,vec2(127.1,311.7))))*43758.5);
        vec2 v=u+vec2(37.,17.);vec4 g=fract(sin(vec4(dot(v,vec2(127.1,311.7)),dot(v+vec2(1.,0.),vec2(127.1,311.7)),dot(v+vec2(0.,1.),vec2(127.1,311.7)),dot(v+1.,vec2(127.1,311.7))))*43758.5);
        return mix(mix(mix(h.x,h.y,f.x),mix(h.z,h.w,f.x),f.y),mix(mix(g.x,g.y,f.x),mix(g.z,g.w,f.x),f.y),f.z);}
      void main(){float z=texture2D(tD,vUv).x;vec4 w=uI*vec4(vUv*2.-1.,z*2.-1.,1.);vec3 e=w.xyz/w.w,d=e-uC;float L=length(d);d/=L;
        vec3 a=(vec3(-6.,0.,-8.)-uC)/d,b=(vec3(24.,${CEIL.toFixed(1)},9.)-uC)/d,lo=min(a,b),hi=max(a,b);float t0=max(max(lo.x,lo.y),max(lo.z,0.)),t1=min(min(hi.x,hi.y),min(hi.z,L));
        if(t1<=t0){gl_FragColor=vec4(0.);return;}
        float st=(t1-t0)/uN,j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))),s=0.;
        for(float i=0.;i<32.;i++){if(i>=uN)break;vec3 p=uC+d*(t0+(i+j)*st);float c=eaCookie(p);
          if(c>.01){vec4 q=uS*vec4(p,1.);q.xyz/=q.w;c*=step(q.z-.004,unpackRGBAToDepth(texture2D(tS,q.xy)));s+=c*(.55+.9*n3(p*1.1+vec3(uT*.05,uT*.03,uT*.04)))*mix(1.25,.6,p.y/${CEIL.toFixed(1)});}}
        float mu=dot(d,vec3(${SUN.toArray().map(v => v.toFixed(3)).join(',')})),ph=.55+.75*pow(max(mu,0.),3.);gl_FragColor=vec4(vec3(s*st*ph),1.);}`,
      { tD: { value: this.main.depthTexture }, tS: { value: null }, uI: { value: new THREE.Matrix4() }, uS: { value: new THREE.Matrix4() }, uC: { value: new THREE.Vector3() }, uT: { value: 0 }, uN: { value: 22 }, uH: { value: 0 } });
    this.pg = pass(`varying vec2 vUv;uniform sampler2D t;void main(){vec3 c=texture2D(t,vUv).rgb;float l=max(c.r,max(c.g,c.b));gl_FragColor=vec4(c*smoothstep(1.,2.2,l),1.);}`, { t: { value: this.main.texture } });
    this.pc = pass(`varying vec2 vUv;uniform sampler2D tM,tV,tG;uniform vec3 uBg,uSun;uniform vec2 uP;uniform float uV,uG,uE,uNight;
      vec3 neutral(vec3 c){float x=min(c.r,min(c.g,c.b)),o=x<.08?x-6.25*x*x:.04;c-=o;float p=max(c.r,max(c.g,c.b));if(p<.76)return c;float d=.24,n=1.-d*d/(p+d-.76);c*=n/p;return mix(c,vec3(n),1.-1./(.15*(p-n)+1.));}
      vec3 s(vec3 c){return mix(c*12.92,1.055*pow(max(c,vec3(0.)),vec3(1./2.4))-.055,step(.0031308,c));}
      void main(){vec4 m=texture2D(tM,vUv);float v=0.;if(uV>0.){for(int i=0;i<8;i++){float a=float(i)*2.399,r=sqrt(float(i)+.5)*1.35;v+=texture2D(tV,vUv+vec2(cos(a),sin(a))*r*uP).r;}v/=8.;}
        vec3 g=vec3(0.);if(uG>0.)for(int i=1;i<6;i++)g+=textureLod(tG,vUv,float(i)).rgb/float(i+1);
        float k=mix(m.a,1.,uNight);vec3 c=(m.rgb+(uSun*v*uV+g*uG)*k)*uE;c=s(neutral(c))+s(uBg)*(1.-m.a);
        c+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5)-.5)/255.;gl_FragColor=vec4(c,1.);}`,
      { tM: { value: this.main.texture }, tV: { value: this.vol.texture }, tG: { value: this.glow.texture }, uBg: { value: new THREE.Color() }, uSun: { value: new THREE.Color() }, uP: { value: new THREE.Vector2() }, uV: { value: 1 }, uG: { value: .1 }, uE: { value: 1 }, uNight: { value: 1 } });
    this.ms = 16; this.slow = 0; this.auto = location.hash !== '#hq';
  }

  // Floor materials get planar reflections and the contact image.
  floorMaterial(m, { gloss = 1, lod = 5 } = {}) {
    m.defines = { ...m.defines, EA_FLOOR: '' };
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, this.fu, { uGloss: { value: gloss }, uLod: { value: lod } });
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform mat4 uRef;varying vec4 vRef;').replace('#include <project_vertex>', '#include <project_vertex>\nvRef=uRef*modelMatrix*vec4(transformed,1.);');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D tReflect,tContact;uniform vec4 uRect;uniform float uRefOn,uGloss,uLod;varying vec4 vRef;')
        .replace('#include <opaque_fragment>', `if(uRefOn>0.){vec3 nW=inverseTransformDirection(normal,viewMatrix);vec2 ru=vRef.xy/vRef.w+nW.xz*.035;
          float ct=saturate(dot(normal,normalize(vViewPosition))),F=.085+.915*pow(1.-ct,4.2);
          outgoingLight+=min(textureLod(tReflect,ru,roughnessFactor*uLod).rgb,vec3(1.7))*F*uGloss*uRefOn*(1.-roughnessFactor*.75);}
          #include <opaque_fragment>`);
    };
    return m;
  }

  setSize(w, h) {
    this.w = w; this.h = h; const dpr = Math.min(devicePixelRatio || 1, [1, 1.25, 1.75][this.q]);
    this.r.setPixelRatio(dpr); this.r.setSize(w, h, false); const W = Math.round(w * dpr), H = Math.round(h * dpr);
    this.main.setSize(W, H); this.vol.setSize(W >> 1, H >> 1); this.glow.setSize(W >> 2, H >> 2); this.refl.setSize(W >> 1, H >> 1);
    this.pc.uniforms.uP.value.set(2 / W, 2 / H); this.cam.aspect = w / h; this.dirty = 2;
  }
  setQuality(q) { if (q === this.q) return; this.q = q; this.main.samples = q === 0 ? 0 : 4; this.main.dispose(); this.setSize(this.w, this.h); this.shadows = true; }

  full(mat, target) { quad.material = mat; this.r.setRenderTarget(target); this.r.render(qScene, qCam); }

  contact(list) {
    const r = this.r, vis = []; this.scene.traverse(o => { if (o.isMesh || o.isInstancedMesh) { vis.push([o, o.visible]); if (!o.userData.contact) o.visible = false; } });
    const bg = this.scene.background; this.scene.overrideMaterial = this.cmat; r.setClearColor(0, 1); r.setRenderTarget(this.c0); r.clear(); r.render(this.scene, this.ccam); this.scene.overrideMaterial = null; this.scene.background = bg;
    for (const [o, v] of vis) o.visible = v;
    for (const k of [1, 2.2]) { const u = this.blur.uniforms; u.t.value = this.c0.texture; u.d.value.set(k / 1040, 0); this.full(this.blur, this.c1); u.t.value = this.c1.texture; u.d.value.set(0, k / 720); this.full(this.blur, this.c0); }
  }

  reflect() {
    const c = this.cam, v = this.rcam, p = c.position, rot = new THREE.Matrix4().extractRotation(c.matrixWorld);
    v.position.set(p.x, -p.y, p.z); const f = new THREE.Vector3(0, 0, -1).applyMatrix4(rot); v.up.set(0, 1, 0).applyMatrix4(rot); v.up.y *= -1;
    v.lookAt(p.x + f.x, -(p.y + f.y), p.z + f.z); v.near = c.near; v.far = c.far; v.updateMatrixWorld(); v.projectionMatrix.copy(c.projectionMatrix);
    this.fu.uRef.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(v.projectionMatrix).multiply(v.matrixWorldInverse);
    const pl = new THREE.Plane(new THREE.Vector3(0, 1, 0), -.01).applyMatrix4(v.matrixWorldInverse), cp = new THREE.Vector4(pl.normal.x, pl.normal.y, pl.normal.z, pl.constant), e = v.projectionMatrix.elements,
      q = new THREE.Vector4((Math.sign(cp.x) + e[8]) / e[0], (Math.sign(cp.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]); cp.multiplyScalar(2 / cp.dot(q)); e[2] = cp.x; e[6] = cp.y; e[10] = cp.z + 1; e[14] = cp.w;
    v.projectionMatrixInverse.copy(v.projectionMatrix).invert();
    for (const m of this.floors) m.visible = false; if (this.mirror) this.mirror.visible = true; this.fu.uRefOn.value = 0; this.r.setClearColor(0, 0); this.r.setRenderTarget(this.refl); this.r.clear(); this.r.render(this.scene, v); for (const m of this.floors) m.visible = true; if (this.mirror) this.mirror.visible = false;
  }

  // Called every frame. Draws only while something moves.
  frame(now, dt, tilt) {
    if (this.dirty <= 0) return false; this.dirty--; this.r.info.reset();
    const r = this.r, d = this.day, n = 1 - d, L = THREE.MathUtils.lerp;
    const flat = Math.max(0, Math.min(1, (tilt - .1) * 2)); // straight down, keep the map evenly lit
    this.sun.color.setRGB(1, L(.70, .93, d), L(.40, .80, d)); this.sun.intensity = L(5.0, 5.4, d) * L(.16, 1, flat);
    this.key.color.setRGB(1, L(.86, .975, d), L(.70, .94, d)); this.key.intensity = L(1.0, 2.2, d);
    this.hemi.intensity = L(.34, 1.05, d) + (1 - flat) * .35; this.scene.environmentIntensity = L(.42, .78, d);
    if (this.shadows) { r.shadowMap.needsUpdate = true; this.contact(); this.shadows = false; }
    const hi = this.q > 0, k = Math.max(0, Math.min(1, (tilt - .25) * 3));
    if (hi && k > 0) this.reflect(); this.fu.uRefOn.value = hi ? k : 0;
    r.setClearColor(0, 0); r.setRenderTarget(this.main); r.clear(); r.render(this.scene, this.cam);
    const u = this.pc.uniforms, V = hi ? k * L(.075, .034, d) : 0; u.uV.value = V;
    if (V > 0 && this.sun.shadow.map) { const v = this.pv.uniforms; v.tS.value = this.sun.shadow.map.texture; v.uS.value.copy(this.sun.shadow.matrix); v.uI.value.multiplyMatrices(this.cam.matrixWorld, this.cam.projectionMatrixInverse); v.uC.value.copy(this.cam.position); v.uT.value = now / 1000; v.uN.value = this.q === 2 ? 26 : 14; this.full(this.pv, this.vol); }
    if (hi) this.full(this.pg, this.glow); u.uG.value = hi ? L(.16, .07, d) : 0;
    u.uBg.value.copy(this.bgNight).lerp(this.bgDay, d * d); u.uSun.value.copy(this.sun.color).multiplyScalar(3); u.uE.value = L(1.05, 1, d); u.uNight.value = n * n;
    this.full(this.pc, null);
    // Step quality down on machines that can't keep up.
    if (this.auto && dt > 0) { this.ms += (Math.min(dt * 1000, 200) - this.ms) * .06; this.slow = this.ms > 36 ? this.slow + 1 : 0; if (this.slow > 45 && this.q > 0) { this.setQuality(this.q - 1); this.slow = 0; this.ms = 16; } }
    return true;
  }
}
