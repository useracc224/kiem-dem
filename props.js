// What stands on the field and what each night asks for (rules in goals.js): braziers, altars, the kiln door, jars of oil,
// moonlight that wanders, and the arrow at the player's feet that points to it.
import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { ownShadow, ASSETS, COMMON, TAU, uniforms, paint, clamp, smooth, rand } from './shared.js'
import { BRAZIER, MOON, current } from './goals.js'
import { GOLD, EMBER, polar, nth, rubble, dust, gather, star } from './arts.js'

const PAINTED = { transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }
const SIZE = { brazier: 1.15, altar: 1.25, kiln: 1.2, jar: 0.62 }
const MOONLIGHT = [0.62, 0.78, 1.25], BLOODY = [1.3, 0.12, 0.05]
const FLAT = 'varying vec2 v; void main(){ v=position.xz; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }'

export function createProps(scene) {
  const flat = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), plate = (fragment, own, order = 2) => {
    const m = new THREE.Mesh(flat, new THREE.ShaderMaterial({ ...PAINTED, uniforms: uniforms(own), polygonOffset: true, polygonOffsetFactor: -2, vertexShader: FLAT, fragmentShader: COMMON + fragment }))
    m.renderOrder = order; m.visible = false; m.frustumCulled = false; scene.add(m); return m
  }
  // How far along it is: the rim fills round like the hand of a clock. uMoony: the whole disc is lit.
  const gauge = plate(`uniform float uK,uMoony,uIn; uniform vec3 uTint; varying vec2 v; void main(){ float r=length(v); if(r>1.) discard; float a=fract(atan(v.x,-v.y)/6.2832+1.), n=textureLod(uNoise,v*.35+uTime*.03,0.).r, w=textureLod(uNoise,v*.8-uTime*vec2(.05,.03),0.).b;
    float rim=smoothstep(.9,.93,r)*smoothstep(1.,.97,r), done=step(a,uK), tick=smoothstep(.86,.88,r)*smoothstep(.92,.9,r)*step(.8,fract(a*24.)); float m=rim*(.22+1.1*done)+tick*.3+smoothstep(.55,.98,r)*.1*(.5+n);
    m+=uMoony*(.09+.5*smoothstep(.4,.08,w)*n)*smoothstep(1.,.7,r)*(.7+.6*uIn); gl_FragColor=vec4(uTint*m,m*.22*(1.-uMoony)); }`, { uK: { value: 0 }, uMoony: { value: 0 }, uIn: { value: 0 }, uTint: { value: new THREE.Color() } })
  const arrow = plate(`uniform float uFar; uniform vec3 uTint; varying vec2 v; void main(){ float x=abs(v.x), a=0.; for(int i=0;i<3;i++){ float y=v.y+.62-float(i)*.5+x*.75, on=.35+.65*pow(max(0.,sin(uTime*5.-float(i)*.9)),2.); a+=smoothstep(.13,.07,abs(y))*smoothstep(.72,.62,x)*on; } a*=uFar; if(a<.01) discard; gl_FragColor=vec4(uTint*a*1.25,a*.55); }`, { uFar: { value: 0 }, uTint: { value: new THREE.Color() } }, 3)
  const warm = Array.from({ length: 3 }, () => plate('varying vec2 v; void main(){ float r=length(v); if(r>1.) discard; float n=textureLod(uNoise,vec2(uTime*.4,.3),0.).r; float m=exp(-r*r*4.)*(1.-r)*(.55+.35*n); gl_FragColor=vec4(vec3(1.2,.42,.08)*m,m*.1); }', {}, 1))
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 1, 1, 40, 1, true).translate(0, 0.5, 0), new THREE.ShaderMaterial({ ...PAINTED, uniforms: uniforms({ uIn: { value: 0 } }), vertexShader: 'varying vec2 v; varying vec3 n,e; void main(){ v=uv; vec4 p=modelViewMatrix*vec4(position,1.); n=normalize(normalMatrix*normal); e=normalize(-p.xyz); gl_Position=projectionMatrix*p; }',
    fragmentShader: COMMON + 'uniform float uIn; varying vec2 v; varying vec3 n,e; void main(){ float f=abs(dot(normalize(n),normalize(e))), s=textureLod(uNoise,vec2(v.x*3.+uTime*.02,v.y*.12-uTime*.02),0.).g; float m=(.05+.2*s*s)*smoothstep(0.,.7,f)*(1.-v.y)*(.6+.5*uIn); gl_FragColor=vec4(vec3(.62,.78,1.25)*m,0.); }' }))
  shaft.renderOrder = 4; shaft.visible = false; shaft.frustumCulled = false; scene.add(shaft)

  const hurt = { altar: { value: 0 }, kiln: { value: 0 } }, stands = { brazier: [], altar: [], kiln: [] }
  let jars = null
  const at = new THREE.Matrix4(), turn = new THREE.Quaternion(), size = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), spot = new THREE.Vector3()
  return {
    async load() {
      const { scene: file } = await new GLTFLoader().loadAsync(`${ASSETS}props.glb`), part = {}
      file.traverse((o) => { if (o.isMesh) part[o.material.name] = o })
      for (const kind in SIZE) {
        const hit = hurt[kind], mat = paint(part[kind].material, { rim: 0.55, extra: { key: 'prop' + kind, frag: `outgoingLight+=diffuseColor.rgb*vec3(.9,.8,.95)*(.4+.6*saturate(wn.y));${hit ? 'outgoingLight+=vec3(1.4,.8,.45)*uHit*(.15+fr);' : ''}`, patch(s) { if (hit) { s.uniforms.uHit = hit; s.fragmentShader = 'uniform float uHit;\n' + s.fragmentShader } } } })
        mat.emissiveIntensity = 1.6; if (kind === 'kiln') mat.color.setRGB(0.5, 0.42, 0.42)
        if (kind === 'jar') { jars = new THREE.InstancedMesh(part.jar.geometry, mat, 12); jars.count = 0; jars.frustumCulled = false; jars.castShadow = jars.receiveShadow = true; ownShadow(jars); scene.add(jars); continue }
        for (let i = 0; i < (kind === 'brazier' ? 3 : 1); i++) { const m = new THREE.Mesh(part[kind].geometry, mat); m.castShadow = m.receiveShadow = true; ownShadow(m); m.visible = false; m.scale.setScalar(SIZE[kind]); scene.add(m); stands[kind].push(m) }
      }
    },
    update(dt, g, fx) {
      if (!jars) return
      const p = g.player, G = g.goal, o = current(g), often = (k) => Math.random() < dt * k
      let n = 0
      for (const m of g.mobs) if (m.kind === 'jar' && n < 12) {
        // Its fuse is lit: it shakes and swells for the blink that is left.
        const u = m.state === 'die' ? clamp(m.t / 0.16) : 0, s = SIZE.jar * (1 + 0.25 * u) * (0.92 + 0.16 * m.seed)
        jars.setMatrixAt(n++, at.compose(spot.set(m.x + rand(0.05, -0.05) * u, 0, m.z), turn.setFromAxisAngle(up, m.seed * TAU), size.set(s, s, s)))
        if (often(1.2)) fx.spark(m.x, SIZE.jar * 1.35, m.z, rand(0.3, -0.3), rand(1, 0.4), rand(0.3, -0.3), 0.7, EMBER, -0.6)
      }
      jars.count = n; jars.visible = n > 0; jars.instanceMatrix.needsUpdate = true
      for (const kind in stands) stands[kind].forEach((mesh, i) => {
        const q = G?.kind === kind ? (kind === 'brazier' ? G.items[i] : G.items.find((x) => x.m?.state === 'stand')) : null
        mesh.visible = Boolean(q); if (kind === 'brazier') warm[i].visible = Boolean(q) && q.k > 0.02
        if (!q) return
        const rise = kind === 'brazier' ? 1 : smooth(0, 0.9, q.t)
        mesh.position.set(q.x, -3.4 * (1 - rise), q.z); mesh.rotation.y = q.a
        if (hurt[kind]) { hurt[kind].value = q.m.flash; mesh.position.x += q.m.flash * rand(0.05, -0.05); if (kind === 'kiln') mesh.material.emissiveIntensity = 1.4 + 3 * q.k + 0.5 * Math.sin(g.t * 6); else mesh.material.emissiveIntensity = 1.5 + 0.7 * Math.sin(g.t * 3) }
        if (rise < 1 && often(40)) { const [x, z] = polar(q.x, q.z, 1.6, rand(TAU)); fx.sprite('smoke', x, 0.3, z, 1, 0.7, [0.1, 0.08, 0.09], { grow: 1, vel: [0, 1, 0] }) }
        if (kind === 'altar' && often(5)) fx.sprite('smoke', q.x + rand(0.5, -0.5), 1.6, q.z + rand(0.4, -0.4), 0.8, 1.4, [0.14, 0.015, 0.012], { grow: 1, vel: [0, 1.5, 0] })
        if (kind === 'kiln' && often(7)) fx.spark(q.x + rand(0.3, -0.3), 3.4, q.z + rand(0.3, -0.3) - 0.3, rand(0.8, -0.8), rand(3, 1.4), rand(0.8, -0.8), 1.3, EMBER, -0.8)
        if (kind !== 'brazier' || q.k <= 0.02) return
        const k = q.on ? 1 : q.k * 0.75
        warm[i].position.set(q.x, 0.05, q.z); warm[i].scale.setScalar(5.5 * k)
        if (often(13)) fx.sprite('flame', q.x + rand(0.25, -0.25) * k, 1.25, q.z + rand(0.2, -0.2) * k, rand(2.6, 1.7) * k, rand(0.75, 0.5), [1.5, 0.4, 0.06])
        if (often(16 * k)) fx.spark(q.x + rand(0.4, -0.4), 1.7, q.z + rand(0.4, -0.4), rand(1, -1), rand(3.4, 1.4), rand(1, -1), 1.2, EMBER, -0.9)
      })
      const moony = o && G.kind === 'moon', ring = o && (G.kind === 'brazier' || moony)
      gauge.visible = Boolean(ring); shaft.visible = Boolean(moony)
      if (ring) {
        const q = gauge.material.uniforms, r = moony ? MOON.radius : BRAZIER.near
        gauge.position.set(o.x, 0.06, o.z); gauge.scale.setScalar(r); q.uK.value = o.k; q.uMoony.value = moony ? 1 : 0; q.uTint.value.set(...(moony ? MOONLIGHT : GOLD))
        q.uIn.value += ((o.inside ? 1 : 0) - q.uIn.value) * (1 - Math.exp(-dt * 6)); shaft.material.uniforms.uIn.value = q.uIn.value
        shaft.position.set(o.x, 0, o.z); shaft.scale.set(r, 15, r)
        if (moony && often(o.inside ? 26 : 9)) { const [x, z] = polar(o.x, o.z, r * Math.sqrt(Math.random()), rand(TAU)); fx.spark(x, rand(3, 0.1), z, 0, rand(1.4, 0.3), 0, 1.4, MOONLIGHT, -0.3) }
      }
      const far = o ? Math.hypot(o.x - p.x, o.z - p.z) : 0, seen = arrow.material.uniforms.uFar
      seen.value += ((far > 5 && !p.dead ? 1 : 0) - seen.value) * (1 - Math.exp(-dt * 8)); arrow.visible = seen.value > 0.02 && Boolean(o)
      if (arrow.visible) { const a = Math.atan2(o.x - p.x, o.z - p.z); arrow.position.set(p.x + Math.sin(a) * 2.1, 0.09, p.z + Math.cos(a) * 2.1); arrow.rotation.y = a; arrow.scale.set(0.5, 1, 0.62); arrow.material.uniforms.uTint.value.set(...{ brazier: GOLD, altar: BLOODY, kiln: EMBER, moon: MOONLIGHT }[G.kind]) }
    },
  }
}

// What each of these looks like the moment it happens.
export const HAPPEN = {
  goal(fx, e, { view }) {
    if (e.kind === 'moon') { fx.sprite('pillar', e.x, 0, e.z, 13, 1.2, MOONLIGHT); fx.sprite('ring', e.x, 0.08, e.z, MOON.radius + 1, 0.8, MOONLIGHT); return }
    if (e.kind === 'brazier') { fx.sprite('pillar', e.x, 0, e.z, 9, 1, GOLD); fx.sprite('drum', e.x, 0.07, e.z, 3.4, 1.6, GOLD); return }
    fx.sprite('portal', e.x, 0.05, e.z, 3.6, 2, BLOODY.map((v) => v * 0.6)); fx.sprite('crack', e.x, 0.05, e.z, 4.6, 4, BLOODY); fx.sprite('pillar', e.x, 0, e.z, 10, 1.1, BLOODY); rubble(fx, e.x, e.z, 22, 9, 1.2); dust(fx, e.x, e.z, 12, 7); fx.shock(e.x, e.z, 1.6); view.shake(0.45)
  },
  kindling(fx, e) { fx.burstSparks(e.x, 1.5, e.z, 26, 5, EMBER, { up: 1, life: 0.8, gravity: 0 }) },
  brazier(fx, e, { view }) {
    const { x, z, r } = e
    fx.sprite('blaze', x, 0.07, z, r + 1, 0.7, EMBER); fx.sprite('drum', x, 0.08, z, 5, 1.8, GOLD); fx.sprite('pillar', x, 0, z, 12, 0.9, GOLD); fx.dome(x, z, r * 0.8, 0.45, [0.7, 0.3, 0.06]); fx.burstSparks(x, 1.4, z, 170, 14, GOLD, { up: 0.9, life: 1.2 }); fx.light(1, x, 2.4, z, 17, [3, 1.4, 0.3], 1.1); fx.shock(x, z, 2); view.shake(0.55); view.punch(0.4)
    for (let i = 0; i < 10; i++) { const [a, b] = polar(x, z, r * rand(0.8, 0.4), i / 10 * TAU); fx.sprite('pillar', a, 0, b, rand(4, 2.4), rand(0.7, 0.4), i % 2 ? EMBER : GOLD, { delay: 0.05 + rand(0.1) }) }
  },
  moonburst(fx, e, { view }) {
    const { x, z, r } = e
    fx.sprite('ring', x, 0.08, z, r + 1, 0.6, MOONLIGHT); fx.sprite('pillar', x, 0, z, 14, 0.8, MOONLIGHT); fx.dome(x, z, r * 0.8, 0.45, [0.2, 0.3, 0.6]); star(fx, x, 1.6, z, 6, [1, 1.2, 1.6], 0.28); fx.burstSparks(x, 1, z, 150, 17, MOONLIGHT, { up: 0.5, life: 1.1, gravity: 0 }); fx.light(1, x, 3, z, 18, [1, 1.5, 2.8], 0.9); fx.shock(x, z, 2); view.shake(0.5); view.punch(0.5)
  },
  calling(fx, e) { fx.sprite('portal', e.x, 0.05, e.z, 3.4, 0.9, BLOODY.map((v) => v * 0.6)); gather(fx, e.x, e.z, 30, 6, BLOODY, 0.4) },
  batter(fx, e, { p }) {
    const n = nth('batter'), { x, z } = e, a = Math.atan2(p.x - x, p.z - z), [u, w] = polar(x, z, e.kind === 'kiln' ? 1.7 : 1, a)
    if (e.kind === 'altar' && n < 4) fx.number(e.m, e.n, false, n > 0, false)
    if (n < 4) { fx.sprite('cut', u, 1.3, w, 1.3, 0.16, [1.4, 0.8, 0.5]); fx.burstSparks(u, 1.3, w, 10, 8, n % 2 ? BLOODY : GOLD, { dir: a, cone: 1, up: 0.7, life: 0.5, gravity: 8 }) }
    if (n < 1) rubble(fx, u, w, e.kind === 'kiln' ? 14 : 3, 6, 0.6)
    if (e.kind === 'kiln') { fx.sprite('splash', u, 1.4, w, 2.6, 0.35, EMBER); fx.burstSparks(u, 1.4, w, 60, 13, EMBER, { dir: a, cone: 1, up: 0.6 }); fx.shock(x, z, 1.2) }
  },
  clang(fx, e, { p }) { if (nth('clang') > 2) return; const a = Math.atan2(p.x - e.x, p.z - e.z), [u, w] = polar(e.x, e.z, 1.7, a); fx.burstSparks(u, 1.2, w, 16, 9, GOLD, { dir: a, cone: 1, up: 0.5, life: 0.35, gravity: 8 }); fx.sprite('cut', u, 1.2, w, 1.4, 0.16, [1.4, 1, 0.5]) },
  crumble(fx, e, { view }) {
    const { x, z } = e, big = e.kind === 'kiln' ? 1.5 : 1
    fx.sprite('crack', x, 0.05, z, 5 * big, 6, [1.7, 0.4, 0.07]); fx.sprite('blaze', x, 0.07, z, 6 * big, 0.7, e.kind === 'kiln' ? EMBER : BLOODY); fx.dome(x, z, 4 * big, 0.5, [0.8, 0.15, 0.04]); rubble(fx, x, z, 60 * big, 13, 2, e.kind === 'kiln' ? [0.55, 0.26, 0.14] : [0.36, 0.33, 0.34]); rubble(fx, x, z, 24, 9, 1.4, [0.85, 0.78, 0.62]); dust(fx, x, z, 22, 8)
    fx.sprite('pillar', x, 0, z, 12 * big, 0.9, e.kind === 'kiln' ? EMBER : BLOODY); fx.burstSparks(x, 1.2, z, 190, 15, EMBER, { up: 0.9, life: 1.2 }); fx.light(1, x, 2, z, 18, [3, 0.9, 0.2], 1.1); fx.shock(x, z, 2.3); view.shake(0.8); view.punch(0.6); view.ink()
  },
  reached(fx, e, { p }) { fx.sprite('ring', p.x, 0.08, p.z, 3.4, 0.7, GOLD); fx.burstSparks(p.x, 0.4, p.z, 50, 5, GOLD, { up: 1.6, life: 1.1, gravity: -1 }) },
}
