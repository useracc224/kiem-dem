// What the dragon-man leaves in the air: swords of light that circle him, claws of qi, fire from the throat, and the
// wall of flame that runs over the field when the golden dragon comes down.
import * as THREE from 'three'
import { U, COMMON, TAU, uniforms, clamp, smooth, rand } from './shared.js'
import { FANG, SWORDS, BLAZE, COMET, ARENA } from './combat.js'
import { GOLD, EMBER, polar, nth, rubble, dust, gather, star } from './arts.js'
import { isWyrm } from './wyrm.js'

export const SUNLIT = [1.3, 0.66, 0.14]
const WHITEHOT = [1.6, 1.1, 0.45]
const PAINTED = { transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }

function instanced(base, attrs, cap, material, order) {
  const g = new THREE.InstancedBufferGeometry().copy(base), A = {}
  for (const n of attrs) g.setAttribute(n, A[n] = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4).setUsage(THREE.DynamicDrawUsage))
  const mesh = new THREE.Mesh(g, material); mesh.frustumCulled = false; mesh.renderOrder = order
  let n = 0
  return { mesh, start() { n = 0 }, put(...rows) { if (n < cap) { attrs.forEach((k, i) => A[k].array.set(rows[i], n * 4)); n++ } }, done() { g.instanceCount = n; mesh.visible = n > 0; for (const k in A) A[k].needsUpdate = true } }
}

// A straight sword one metre long, point at +z: blade with a ridge, a guard of two curled horns, grip and pommel.
function swordGeometry() {
  const P = [], quad = (a, b, c, d) => P.push(...a, ...b, ...c, ...a, ...c, ...d)
  const body = (rows) => { for (let i = 1; i < rows.length; i++) { const [z0, w0, h0] = rows[i - 1], [z1, w1, h1] = rows[i], r = (z, w, h) => [[w, 0, z], [0, h, z], [-w, 0, z], [0, -h, z]], A = r(z0, w0, h0), B = r(z1, w1, h1); for (let k = 0; k < 4; k++) quad(A[k], A[(k + 1) % 4], B[(k + 1) % 4], B[k]) } }
  body([[-0.02, 0.03, 0.018], [0.03, 0.055, 0.02], [0.45, 0.042, 0.016], [0.72, 0.052, 0.014], [1, 0, 0]])
  body([[-0.26, 0.018, 0.018], [-0.04, 0.016, 0.016]]); body([[-0.31, 0, 0], [-0.285, 0.032, 0.032], [-0.26, 0, 0]])
  for (const s of [1, -1]) { const q = [[0, 0], [0.09, 0.0], [0.15, 0.05], [0.16, 0.12]]; for (let i = 1; i < q.length; i++) { const [x0, z0] = q[i - 1], [x1, z1] = q[i], h = 0.02 * (1.2 - i / 3), t = 0.026 * (1.25 - i / 3); for (const v of [1, -1]) quad([s * x0, v * h, z0 - t], [s * x1, v * h * 0.7, z1 - t * 0.6], [s * x1, 0, z1 + t * 0.6], [s * x0, 0, z0 + t]) } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.computeVertexNormals(); return g
}

export function createDrake(scene) {
  // iA: place, size; iB: yaw, pitch, roll, strength.
  const swords = instanced(swordGeometry(), ['iA', 'iB'], 24, new THREE.ShaderMaterial({
    ...PAINTED, depthWrite: true, uniforms: uniforms(),
    vertexShader: COMMON + `attribute vec4 iA,iB; varying vec3 n,e,o; varying float k; mat2 R(float a){ float c=cos(a),s=sin(a); return mat2(c,s,-s,c); }
      vec3 T(vec3 p){ p.xy=R(iB.z)*p.xy; p.yz=R(iB.y)*p.yz; p.xz=R(-iB.x)*p.xz; return p; }
      void main(){ k=iB.w; o=position; vec3 w=T(position*vec3(1.35,1.35,1.)*iA.w)+iA.xyz; n=normalize((viewMatrix*vec4(T(normal),0.)).xyz); vec4 p=viewMatrix*vec4(w,1.); e=normalize(-p.xyz); gl_Position=projectionMatrix*p; }`,
    fragmentShader: COMMON + 'varying vec3 n,e,o; varying float k; void main(){ float f=1.-abs(dot(normalize(n),e)), g=textureLod(uNoise,vec2(o.z*.7-uTime*1.3,o.x*2.),0.).g; vec3 steel=mix(vec3(.4,.15,.02),vec3(1.45,.9,.3),pow(1.-f,2.)); steel+=vec3(1.7,1.2,.5)*(pow(f,2.5)*.8+smoothstep(.55,.8,g)*.45)*step(0.,o.z); gl_FragColor=vec4(steel*k,.96*k); }',
  }), 6)
  // Two flat pictures lie in the air beside each other: the wake of each sword, and the claws of qi that run ahead.
  const flat = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2)
  const wake = instanced(flat, ['iA', 'iB'], 24, new THREE.ShaderMaterial({
    ...PAINTED, uniforms: uniforms(),
    // iB: yaw, width as a share of the length, kind (0 wake of a flying sword, 1 claws, 2 the wheel of eight), strength.
    vertexShader: COMMON + 'attribute vec4 iA,iB; varying vec2 v; varying vec2 k; varying float s0; void main(){ v=position.xz; k=iB.zw; s0=iA.x*.13+iA.z*.07; vec2 q=vec2(position.x*iB.y,position.z)*iA.w; float c=cos(iB.x),s=sin(iB.x); gl_Position=projectionMatrix*viewMatrix*vec4(iA.x+q.x*c+q.y*s,iA.y,iA.z-q.x*s+q.y*c,1.); }',
    fragmentShader: COMMON + `varying vec2 v; varying vec2 k; varying float s0;
      #define N(p) textureLod(uNoise,p,0.)
      void main(){ vec4 c=vec4(0.); float r=length(v);
        if(k.x<.5){ float y=v.y*.5+.5, x=abs(v.x), n=N(vec2(v.x*.4,y*.5-uTime*2.)).g; float w=smoothstep(1.,0.,x/(.25+.75*y))*smoothstep(0.,1.,y); c=vec4(mix(vec3(1.2,.45,.05),vec3(1.8,1.4,.7),pow(w,3.))*w*(.5+.7*n),w*.35); }
        else if(k.x<1.5){ // three claws bent forward, one behind the other, torn at the back
          float m=0., hot=0.; for(int i=0;i<3;i++){ float o=float(i); vec2 q=v-vec2((o-1.)*.34,-.12*abs(o-1.)-.05); float b=q.y-.42+1.1*q.x*q.x*2.2; float wide=.2*(1.-smoothstep(.0,.42,abs(q.x))); float n=N(vec2(q.x*.8+o*.3,q.y*.5+uTime*1.8)).g; float back=smoothstep(-1.25-.5*n,-.05,b)*smoothstep(.04,-.02,b)*smoothstep(.2-.12*smoothstep(0.,-1.,b),.02,abs(q.x)); m=max(m,back*(.35+.65*n)); hot=max(hot,smoothstep(-.32,-.02,b)*back); }
          c=vec4(mix(vec3(1.15,.4,.05),vec3(1.8,1.4,.65),hot)*m*1.25,m*.55); }
        else { // eight curved tails behind the points of the wheel
          float a=atan(v.x,v.y)/6.2832, q=fract(a*8.), n=N(vec2(a*4.+.3,r*1.2)).g; float ring=exp(-pow((r-.86+.05*(1.-q))*(17.+9.*q),2.)), tail=pow(q,1.7)*smoothstep(1.,.985,q); c=vec4(mix(vec3(1.1,.4,.05),vec3(1.7,1.25,.55),tail*ring)*ring*tail*(.2+.4*n)+vec3(1.,.4,.06)*exp(-abs(r-.86)*60.)*.1,ring*tail*.25); }
        c*=k.y; if(!(max(c.r,c.a)>.004)) discard; gl_FragColor=c; }`,
  }), 5)
  // Fire from the throat: puffs that are born at the teeth, spread and cool on their way. iB: age 0..1, seed, turn, strength.
  const fire = instanced(new THREE.PlaneGeometry(2, 2), ['iA', 'iB'], 150, new THREE.ShaderMaterial({
    ...PAINTED, uniforms: uniforms(),
    vertexShader: COMMON + 'attribute vec4 iA,iB; varying vec2 v; varying vec4 k; void main(){ k=iB; float c=cos(iB.z),s=sin(iB.z); v=position.xy; vec4 p=viewMatrix*vec4(iA.xyz,1.); p.xy+=mat2(c,s,-s,c)*position.xy*iA.w; gl_Position=projectionMatrix*p; }',
    fragmentShader: COMMON + 'varying vec2 v; varying vec4 k; void main(){ float r=length(v); if(r>1.) discard; float t=k.x, n=textureLod(uNoise,v*.22+k.y+vec2(0.,-uTime*.4),0.).r*.7+textureLod(uNoise,v*.5-k.y+vec2(uTime*.3,0.),0.).r*.3; float d=n*1.25-r*(.72+.25*t)-t*.22, m=smoothstep(.02,.2,d), h=smoothstep(.1+.25*t,.42+.4*t,d); vec3 c=mix(vec3(.16,.02,.01),vec3(1.15,.24,.03),smoothstep(.05,.3,d)); c=mix(c,vec3(1.35,.62,.12),smoothstep(.25,.5,d)*(1.-t*.6)); c=mix(c,vec3(1.6,1.2,.6),h*(1.-t)*(1.-t)); m*=smoothstep(1.,.75,t)*smoothstep(0.,.06,t)*k.w; gl_FragColor=vec4(c*m*.55,m*mix(.42,.6,t)); }',
  }), 6)
  // The wall of flame that leaves the crater.
  const wall = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 96, 1, true).translate(0, 0.5, 0), new THREE.ShaderMaterial({ ...PAINTED, uniforms: uniforms({ uR: { value: 1 } }),
    vertexShader: 'uniform float uR; varying vec2 v; varying float s; void main(){ v=uv; s=uR; vec3 p=position; float l=1.-.12*p.y; gl_Position=projectionMatrix*modelViewMatrix*vec4(p.x*l,p.y,p.z*l,1.); }',
    fragmentShader: COMMON + 'varying vec2 v; varying float s; void main(){ float u=v.x*max(4.,floor(s*.9)), n=texture2D(uNoise,vec2(u*.5,v.y*.45-uTime*1.5)).r*.6+texture2D(uNoise,vec2(u,v.y*.9-uTime*2.3)).g*.45; float d=n-v.y*.95; float o=smoothstep(.02,.12,d), m=smoothstep(.2,.32,d), h=smoothstep(.42,.6,d); float fade=smoothstep(34.,14.,s); gl_FragColor=vec4(mix(mix(vec3(.55,.06,.01),vec3(1.4,.45,.06),m),vec3(1.8,1.3,.55),h)*o,o*.5)*fade; }' }))
  wall.visible = false; wall.frustumCulled = false; wall.renderOrder = 6
  scene.add(swords.mesh, wake.mesh, fire.mesh, wall)

  const puffs = []
  let owed = 0, spread = 0, called = 0
  // One stream of fire: so many puffs a second from here, that way, reaching so far within its half angle.
  const pour = (dt, from, dir, reach, half, rate, size, drop) => { owed += dt * rate; for (; owed > 1; owed--) { const a = Math.atan2(dir.x, dir.z) + rand(half, -half) * Math.sqrt(Math.random()), life = rand(0.46, 0.34), v = reach / life * rand(1.05, 0.8); puffs.push({ x: from.x, y: from.y, z: from.z, vx: Math.sin(a) * v, vy: (drop - from.y) / life + rand(1.2, -0.4), vz: Math.cos(a) * v, t: Math.random() * dt, life, size: size * rand(1.2, 0.8), seed: Math.random(), turn: rand(TAU) }) } }
  return {
    clear() { puffs.length = 0; for (const q of [swords, wake, fire]) { q.start(); q.done() } wall.visible = false },
    update(dt, g, fx, hero) {
      const p = g.player, t = g.t, often = (k) => Math.random() < dt * k
      for (const q of [swords, wake, fire]) q.start()
      const E = g.swords
      if (E) {
        // They fly out of his back into the ring, and shake just before they leave.
        spread = Math.min(1, E.t / 0.35); const R = SWORDS.radius * smooth(0, 1, spread), end = smooth(SWORDS.life - 0.8, SWORDS.life, E.t), y = 1.05 + 0.5 * (1 - spread)
        wake.put([p.x, y - 0.05, p.z, SWORDS.radius / 0.86 * Math.max(0.05, smooth(0, 1, spread))], [E.a, 1, 2, spread * (1 - 0.7 * end)])
        for (let i = 0; i < SWORDS.count; i++) { const a = E.a + i * TAU / SWORDS.count, [x, z] = polar(p.x, p.z, R, a); swords.put([x, y + 0.12 * Math.sin(t * 5 + i * 1.7) + 0.05 * end * Math.sin(t * 60 + i), z, 1.55], [a + Math.PI / 2 - 0.42, -0.05, 0.7, 1 - 0.55 * end]); if (often(5)) fx.spark(x, y, z, rand(1, -1), rand(1.4, 0.2), rand(1, -1), 0.5, SUNLIT, 1) }
      } else spread = 0
      for (const f of g.flights) {
        const wait = f.wait > 0, rise = wait ? Math.min(1, f.wait * 3) : 0
        swords.put([f.x, 1.15 + rise * 0.5, f.z, 1.6], [f.a, 0, f.seed * 6 + t * (wait ? 0 : 14), 1]); if (wait) continue
        wake.put([f.x - Math.sin(f.a) * 1.5, 1.12, f.z - Math.cos(f.a) * 1.5, 1.9], [f.a, 0.13, 0, 1]); if (often(30)) fx.spark(f.x, 1.1, f.z, rand(2, -2), rand(1.5, 0), rand(2, -2), 0.4, SUNLIT, 2)
      }
      for (const f of g.fangs) {
        const k = f.far / FANG.range, w = FANG.width[0] + (FANG.width[1] - FANG.width[0]) * k
        wake.put([f.x, 0.75, f.z, w * 1.55], [f.a, 1, 1, Math.min(1, f.far) * (1 - smooth(0.75, 1, k))])
        if (often(46)) { const o = rand(w, -w), c = Math.cos(f.a), s = Math.sin(f.a); fx.spark(f.x + c * o, 0.3, f.z - s * o, s * 9, rand(3, 0.6), c * 9, 0.45, SUNLIT, 4) }
        if (f.far - (f.mark ?? 0) > 1.6) { f.mark = f.far; fx.sprite('crack', f.x, 0.05, f.z, w * 0.9, 1.3, [1.2, 0.45, 0.06]) }
      }
      const Y = g.breath, form = isWyrm(p)
      if (Y && Y.k > 0.05) {
        const reach = Y.reach * (0.35 + 0.65 * Y.k), from = { x: p.x + Math.sin(p.a) * 0.5, y: 1.62, z: p.z + Math.cos(p.a) * 0.5 }, dir = { x: Math.sin(p.a), z: Math.cos(p.a) }
        pour(dt, from, dir, reach, Y.half, Y.great ? 190 : 140, Y.great ? 1.75 : 1.3, 0.8)
        const [lx, lz] = polar(p.x, p.z, reach * 0.5, p.a); fx.hold(3, lx, 1.4, lz, reach * 0.95, [1.9, 0.72, 0.12])
        if (often(26)) { const [x, z] = polar(p.x, p.z, reach * rand(1, 0.5), p.a + rand(Y.half, -Y.half)); fx.spark(x, rand(1.4, 0.3), z, dir.x * 5 + rand(2, -2), rand(4, 1), dir.z * 5 + rand(2, -2), 0.8, EMBER, -1) }
      }
      if (p.move === 'blaze' && form && p.mt > BLAZE.from - 0.08 && p.mt < BLAZE.till) {
        const [x, z] = polar(p.x, p.z, BLAZE.ahead, p.a), m = hero.tip, d = { x: x - m.x + Math.sin(p.a) * 1.5, z: z - m.z + Math.cos(p.a) * 1.5 }
        pour(dt, m, d, Math.hypot(d.x, d.z) + 0.8, 0.42, 230, 1.75, 0.35); fx.hold(3, x, 1.6, z, 11, [2.4, 0.9, 0.15])
        if (often(20)) fx.sprite('crack', x + rand(1.6, -1.6), 0.05, z + rand(1.6, -1.6), rand(1.9, 1.2), 2.4, [1.5, 0.45, 0.06])
        if (often(24)) fx.sprite('pillar', x + rand(2, -2), 0, z + rand(2, -2), rand(4.5, 2.4), rand(0.6, 0.35), EMBER)
      }
      for (let i = puffs.length - 1; i >= 0; i--) {
        const f = puffs[i]; f.t += dt; if (f.t >= f.life) { puffs[i] = puffs[puffs.length - 1]; puffs.pop(); continue }
        const k = f.t / f.life, s = f.t * (1 - 0.32 * k)
        fire.put([f.x + f.vx * s, Math.max(0.25, f.y + f.vy * f.t), f.z + f.vz * s, f.size * (0.22 + 0.9 * k)], [k, f.seed, f.turn + k * 1.4, 1])
      }
      // The sky opens where he will come down.
      if (p.move === 'comet' && p.spot && p.mt < 1.7) {
        const [x, z] = p.spot; if (p.mt < dt * 1.5) called = 0
        if (p.mt > 0.2 && !called) { called = 1; fx.sprite('warn', x, 0.06, z, COMET.core[0], 1.45, [0.5, 0.2, 0.03]) }
        if (often(40) && hero.tip.y > 2) { const b = [hero.centre, ...(hero.wyrm?.wings ?? [])][Math.floor(rand(3))] ?? hero.centre; fx.sprite('smoke', b.x, b.y, b.z, 1.6, 0.6, [0.3, 0.1, 0.03], { grow: 0.8 }); for (let i = 0; i < 4; i++) fx.spark(b.x + rand(1, -1), b.y, b.z + rand(1, -1), rand(2, -2), rand(5, 1), rand(2, -2), 0.8, EMBER, -1) }
        if (p.mt > 1.2) { const k = smooth(1.2, 1.7, p.mt); fx.hold(3, x, 2.5, z, 16, [3 * k, 1.2 * k, 0.22 * k]) }
      }
      const K = g.comet
      wall.visible = Boolean(K && K.r > 1.5 && K.r < ARENA * 2)
      if (wall.visible) { wall.position.set(K.x, 0, K.z); wall.scale.set(K.r, 4.6 * smooth(0, 6, K.r), K.r); wall.material.uniforms.uR.value = K.r; for (let i = 0; i < 5; i++) { const [x, z] = polar(K.x, K.z, K.r, rand(TAU)); if (Math.hypot(x, z) < ARENA) fx.sprite('flame', x, 0, z, rand(2.6, 1.4), rand(0.9, 0.5), [1.45, 0.4, 0.06]) } }
      // The dragon sheds sparks from its wings and tail.
      if (form && !p.dead) { const W = hero.wyrm; for (let i = Math.floor(dt * 34 + Math.random()); i > 0; i--) { const b = [W.wings[0], W.wings[1], W.tail, W.chest][Math.floor(rand(4))]; fx.spark(b.x + rand(0.7, -0.7), Math.max(0.1, b.y + rand(0.5, -0.5)), b.z + rand(0.7, -0.7), rand(1, -1), rand(1.6, 0.2), rand(1, -1), 0.9, i % 3 ? SUNLIT : WHITEHOT, 0.4) } if (often(p.speed > 0.3 ? 9 : 2)) fx.sprite('smoke', p.x + rand(1.4, -1.4), 0.2, p.z + rand(1.4, -1.4), 1.2, 0.8, [0.12, 0.09, 0.08], { grow: 1 }) }
      for (const q of [swords, wake, fire]) q.done()
    },
  }
}

// ---------- the moments ----------
const claw = (fx, e, d, reach, gold) => { for (let i = 0; i < 3; i++) fx.arc(e.x, 1.7 - 0.45 * i, e.z, { yaw: e.a - 0.1 * d * i, radius: reach - 0.5 * i, span: 2.7, life: 0.3 + 0.04 * i, color: i === 1 ? WHITEHOT : gold, tilt: (0.3 - 0.14 * i) * d, dir: d, fat: 0.13, push: 0.7 }) }
export const DRAKE = {
  begin: {
    soar(fx, e, p) { fx.sprite('ring', p.x, 0.07, p.z, 2.8, 0.4, SUNLIT); dust(fx, p.x, p.z, 6, 6, [0.13, 0.1, 0.09]); fx.burstSparks(p.x, 0.4, p.z, 24, 7, SUNLIT, { dir: e.a + Math.PI, cone: 0.9, up: 0.4, life: 0.5 }) },
    dive(fx, e, p) { star(fx, p.x, 2.6, p.z, 2, WHITEHOT, 0.18) },
    swords(fx, e, p) { fx.sprite('drum', p.x, 0.07, p.z, 3.4, 1.1, SUNLIT.map((v) => v * 0.6)); gather(fx, p.x, p.z, 40, 5, SUNLIT, 0.25) },
    breath(fx, e, p) { gather(fx, p.x, p.z, 50, 5, EMBER, 0.3) },
    ascend(fx, e, p, f, view) { fx.sprite('drum', p.x, 0.07, p.z, 6, 1.6, SUNLIT.map((v) => v * 0.55)); fx.sprite('portal', p.x, 0.05, p.z, 5, 1.6, [0.7, 0.32, 0.06]); gather(fx, p.x, p.z, 170, 11, SUNLIT, 0.8); for (let i = 0; i < 7; i++) { const [x, z] = polar(p.x, p.z, 4.8, i / 7 * TAU); fx.sprite('pillar', x, 0, z, rand(8, 5), rand(0.7, 0.4), i % 2 ? GOLD : EMBER, { delay: 0.1 + i * 0.09 }) } view.shake(0.25) },
    maw3(fx, e, p) { dust(fx, p.x, p.z, 5, 4) },
    swoop(fx, e, p, f, view) { dust(fx, p.x, p.z, 10, 9); fx.sprite('ring', p.x, 0.07, p.z, 4.5, 0.4, SUNLIT); view.shake(0.2) },
    gale(fx, e, p) { gather(fx, p.x, p.z, 40, 9, SUNLIT, 0.25) },
    blaze(fx, e, p) { gather(fx, p.x, p.z, 60, 8, EMBER, 0.3) },
    comet(fx, e, p, f, view) { dust(fx, p.x, p.z, 18, 12); fx.sprite('ring', p.x, 0.07, p.z, 7, 0.6, SUNLIT); rubble(fx, p.x, p.z, 16, 9, 1); fx.shock(p.x, p.z, 1.6); view.shake(0.5) },
  },
  land: {
    fang1(fx, e) { fx.arc(e.x, 1.15, e.z, { yaw: e.a, radius: e.reach + 0.2, span: 3.2, life: 0.32, color: SUNLIT, tilt: 0.16, dir: 1, fat: 0.2, push: 0.4 }); fx.sprite('scar', e.x, 0.05, e.z, e.reach, 0.8, GOLD, { rot: -e.a }) },
    fang2(fx, e) { fx.arc(e.x, 1.15, e.z, { yaw: e.a, radius: e.reach + 0.2, span: 3.2, life: 0.32, color: SUNLIT, tilt: -0.2, dir: -1, fat: 0.2, push: 0.4 }); fx.sprite('scar', e.x, 0.05, e.z, e.reach, 0.8, GOLD, { rot: -e.a }) },
    fang3(fx, e, { view }) { const k = e.boost > 1 ? 1.4 : 1; fx.arc(e.x, 1.2, e.z, { yaw: e.a, radius: e.reach + 0.4, span: 6.1, life: 0.42, color: SUNLIT, tilt: 0.1, dir: 1, fat: 0.22, push: 0.4 }); fx.sprite('blaze', e.x, 0.07, e.z, e.reach + 0.6, 0.4, EMBER); fx.burstSparks(e.x, 0.9, e.z, 50, 13 * k, SUNLIT, { dir: e.a, cone: 1, up: 0.3, life: 0.5 }); fx.shock(e.x, e.z, 0.9 * k); view.shake(0.25 * k) },
    soar(fx, e) { fx.sprite('ring', e.x, 0.07, e.z, e.reach + 0.5, 0.35, SUNLIT); dust(fx, e.x, e.z, 7, 6, [0.13, 0.1, 0.09]) },
    dive(fx, e, { view }) { const r = e.reach; fx.sprite('crack', e.x, 0.05, e.z, r, 2.6, [1.6, 0.6, 0.09]); fx.sprite('blaze', e.x, 0.07, e.z, r + 0.5, 0.45, EMBER); fx.sprite('pillar', e.x, 0, e.z, 9, 0.5, SUNLIT); fx.dome(e.x, e.z, r * 0.8, 0.32, [0.8, 0.42, 0.08]); rubble(fx, e.x, e.z, 16, 9, 0.9); dust(fx, e.x, e.z, 9, 8); fx.burstSparks(e.x, 0.4, e.z, 80, 13, SUNLIT, { up: 0.7, life: 0.7 }); fx.light(1, e.x, 1.4, e.z, 11, [2.8, 1.4, 0.3], 0.4); fx.shock(e.x, e.z, 1.5); view.shake(0.5); view.punch(0.3) },
    swords(fx, e, { view }) { fx.sprite('ring', e.x, 0.08, e.z, SWORDS.radius + 1, 0.45, SUNLIT); fx.burstSparks(e.x, 1.1, e.z, 60, 11, SUNLIT, { up: 0.3, life: 0.5, gravity: 1 }); fx.shock(e.x, e.z, 0.7); view.shake(0.15) },
    // The man is gone in the light; when it clears the dragon stands up in it.
    ascend(fx, e, { view }) {
      const { x, z } = e
      fx.sprite('crack', x, 0.05, z, 9, 5, [0.9, 0.28, 0.04]); fx.sprite('blaze', x, 0.07, z, e.reach + 2, 0.8, EMBER); fx.sprite('drum', x, 0.08, z, 9, 1.5, SUNLIT.map((v) => v * 0.4)); fx.dome(x, z, 8, 0.6, [1, 0.5, 0.1]); star(fx, x, 3, z, 8, WHITEHOT, 0.3); rubble(fx, x, z, 34, 13, 1.5); dust(fx, x, z, 18, 12); fx.burstSparks(x, 1.6, z, 280, 22, SUNLIT, { up: 0.6, life: 1.3 }); fx.light(1, x, 3, z, 22, [3.6, 2, 0.5], 1.3); fx.shock(x, z, 2.5); view.shake(1); view.punch(1); view.ink()
      for (let i = 0; i < 3; i++) fx.sprite('ring', x, 0.09, z, 9 + 4 * i, 0.7, SUNLIT.map((v) => v * 0.45), { delay: 0.1 + 0.14 * i })
    },
    maw1(fx, e, { view }) { claw(fx, e, 1, e.reach + 0.8, SUNLIT); fx.sprite('scar', e.x, 0.05, e.z, e.reach, 1.4, EMBER, { rot: -e.a }); fx.shock(e.x, e.z, 0.7); view.shake(0.2) },
    maw2(fx, e, { view }) { claw(fx, e, -1, e.reach + 0.8, SUNLIT); fx.sprite('scar', e.x, 0.05, e.z, e.reach, 1.4, EMBER, { rot: -e.a }); fx.shock(e.x, e.z, 0.7); view.shake(0.2) },
    maw3(fx, e, { view }) { const r = e.reach; fx.arc(e.x, 0.9, e.z, { yaw: e.a + 2.2, radius: r + 0.6, span: 6.1, life: 0.42, color: SUNLIT, tilt: 0.05, dir: 1, fat: 0.24, push: 0 }); fx.sprite('ring', e.x, 0.07, e.z, r + 1, 0.45, SUNLIT); fx.sprite('crack', e.x, 0.05, e.z, r * 0.9, 2, [1.2, 0.45, 0.06]); dust(fx, e.x, e.z, 14, 11); rubble(fx, e.x, e.z, 14, 10, 0.9); fx.shock(e.x, e.z, 1.5); view.shake(0.45); view.punch(0.2) },
  },
  after: {
    volley(fx, e, { view }) { star(fx, e.x, 1.6, e.z, 3, WHITEHOT, 0.2); fx.sprite('ring', e.x, 0.08, e.z, SWORDS.radius + 1.4, 0.35, SUNLIT); fx.burstSparks(e.x, 1.2, e.z, 50, 14, SUNLIT, { dir: e.a, cone: 0.9, up: 0.2, life: 0.4, gravity: 1 }); view.shake(0.2); view.kick(e.a, 0.4) },
    pierce(fx, e, { view }) { const n = nth('pierce'); if (n > 6) return; fx.sprite('cut', e.x, 1.1, e.z, 2.1, 0.2, WHITEHOT); fx.burstSparks(e.x, 1.1, e.z, 14, 10, SUNLIT, { dir: e.a, cone: 0.5, up: 0.4, life: 0.45 }); if (!n) view.shake(0.16) },
    sheathe(fx, e) { for (let i = 0; i < SWORDS.count; i++) { const [x, z] = polar(e.x, e.z, SWORDS.radius, e.a + i * TAU / SWORDS.count); fx.burstSparks(x, 1.1, z, 8, 3, SUNLIT, { up: 1, life: 0.7, gravity: -0.5 }) } },
    breath(fx, e, { tip }) { fx.sprite('glow', tip.x, 1.6, tip.z, 1.4, 0.2, WHITEHOT); fx.shock(e.x + Math.sin(e.a) * 2, e.z + Math.cos(e.a) * 2, e.great ? 1.2 : 0.6) },
    roar(fx, e, { view }) { for (let i = 0; i < 4; i++) fx.sprite('ring', e.x, 0.08 + 0.01 * i, e.z, e.r + 1 - i * 0.8, 0.45, i % 2 ? SUNLIT : EMBER, { delay: i * 0.07 }); fx.dome(e.x, e.z, e.r * 0.9, 0.4, [0.8, 0.4, 0.08]); dust(fx, e.x, e.z, 12, 10); fx.light(1, e.x, 2, e.z, 13, [2.6, 1.3, 0.3], 0.6); fx.shock(e.x, e.z, 1.9); view.shake(0.6); view.punch(0.5) },
    gale(fx, e, { view }) {
      const { x, z, r } = e
      for (let i = 0; i < 3; i++) fx.sprite('ring', x, 0.08, z, r * (0.7 + 0.25 * i), 0.5, i ? SUNLIT : WHITEHOT, { delay: i * 0.06 })
      for (let i = 0; i < 26; i++) { const a = i / 26 * TAU + rand(0.2), s = rand(24, 15); fx.sprite('smoke', x + Math.sin(a) * 1.6, rand(1.2, 0.3), z + Math.cos(a) * 1.6, rand(1.9, 1), rand(1, 0.6), [0.17, 0.13, 0.1], { vel: [Math.sin(a) * s, rand(2, 0.4), Math.cos(a) * s], grow: 1.2 }) }
      for (let i = 0; i < 6; i++) fx.arc(x, 0.6 + 0.3 * i, z, { yaw: i * 1.05, radius: 3 + i * 0.8, span: 2.4, life: 0.4, color: SUNLIT.map((v) => v * 0.6), tilt: 0.1, dir: 1, fat: 0.14, push: 6 })
      fx.burstSparks(x, 0.8, z, 120, 21, SUNLIT, { up: 0.3, life: 0.8, gravity: 1 }); fx.dome(x, z, r * 0.8, 0.35, [0.6, 0.34, 0.08]); fx.shock(x, z, 2.3); view.shake(0.6); view.punch(0.4)
    },
    comet(fx, e, { view }) {
      const { x, z, r } = e
      fx.sprite('crack', x, 0.05, z, r * 1.4, 7, [1.1, 0.32, 0.04]); fx.sprite('blaze', x, 0.07, z, r * 2.2, 0.9, EMBER); fx.sprite('burst', x, 0.08, z, r * 1.7, 0.8, GOLD); fx.sprite('drum', x, 0.09, z, r * 1.2, 2.2, SUNLIT.map((v) => v * 0.4)); fx.dome(x, z, r * 1.3, 0.6, [0.6, 0.2, 0.03]); star(fx, x, 2, z, 10, WHITEHOT, 0.25)
      rubble(fx, x, z, 60, 16, 2.2, [0.2, 0.12, 0.09]); dust(fx, x, z, 26, 16, [0.12, 0.07, 0.055]); fx.burstSparks(x, 0.8, z, 420, 28, EMBER, { up: 0.8, life: 1.6 }); fx.light(1, x, 4, z, 26, [2.4, 0.95, 0.18], 1.6); fx.shock(x, z, 3); view.shake(1.3); view.punch(1); view.ink()
      for (let i = 0; i < 12; i++) { const [a, b] = polar(x, z, rand(r, r * 0.6), i / 12 * TAU); fx.sprite('pillar', a, 0, b, rand(10, 5), rand(0.8, 0.4), i % 3 ? EMBER : GOLD, { delay: 0.1 + rand(0.4) }) }
    },
  },
}
