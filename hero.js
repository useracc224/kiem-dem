import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { TAU, ASSETS, U, COMMON, GILT, uniforms, paint, canvasTexture, clamp, rand } from './shared.js'
import { MOVES } from './combat.js'
import { loadWyrm } from './wyrm.js'

const V = (x, y, z) => new THREE.Vector3(x, y, z)

// ---------- what is painted on each cape ----------
function crimsonCape(x, w, h) {
  const g = x.createLinearGradient(0, 0, 0, h)
  g.addColorStop(0, '#3a0a14'); g.addColorStop(0.45, '#5a0f1b'); g.addColorStop(1, '#1c0810')
  x.fillStyle = g
  x.beginPath(); x.moveTo(0, 0); x.lineTo(w, 0); x.lineTo(w, h * 0.8)
  let k = 0
  for (let a = w; a > 0; a -= 7 + Math.random() * 13) x.lineTo(a, h * (k++ % 2 ? 0.76 + Math.random() * 0.12 : 0.88 + Math.random() * 0.12))
  x.lineTo(0, h * 0.82); x.closePath(); x.fill()
  x.globalCompositeOperation = 'source-atop'
  for (let i = 0; i < 260; i++) { x.fillStyle = `rgba(${i % 3 ? '0,0,0' : '190,60,60'},${Math.random() * 0.1})`; x.fillRect(Math.random() * w, Math.random() * h, 1.5, 40 + Math.random() * 160) }
  // Worn gold thread, and under it a maw full of teeth painted in ash.
  x.strokeStyle = 'rgba(170,112,44,.6)'; x.lineWidth = 4; x.strokeRect(9, -10, w - 18, h * 2)
  x.fillStyle = 'rgba(214,196,164,.85)'
  for (const up of [1, -1]) for (let i = 0; i < 9; i++) { const u = (i + 0.5) / 9 * 2 - 1, c = w / 2 + u * w * 0.34, y = h * 0.42 + up * -46 * (1 - u * u) - 4 * up, l = (24 + 18 * (i % 2)) * (1.15 - u * u * 0.6); x.beginPath(); x.moveTo(c - 9, y); x.quadraticCurveTo(c - 3, y + up * l * 0.5, c + 2, y + up * l); x.quadraticCurveTo(c + 6, y + up * l * 0.5, c + 9, y); x.fill() }
  x.strokeStyle = 'rgba(120,24,20,.9)'; x.lineWidth = 7; for (const up of [1, -1]) { x.beginPath(); x.moveTo(w * 0.12, h * 0.42); x.quadraticCurveTo(w / 2, h * 0.42 - up * 100, w * 0.88, h * 0.42); x.stroke() }
  x.globalCompositeOperation = 'destination-out'
  for (let i = 0; i < 15; i++) { x.save(); x.translate(Math.random() * w, h * (0.5 + Math.random() * 0.45)); x.rotate(rand(0.4, -0.4)); x.beginPath(); x.ellipse(0, 0, 2 + Math.random() * 6, 8 + Math.random() * 26, 0, 0, TAU); x.fill(); x.restore() }
}
function nightVeil(x, w, h) {
  const g = x.createLinearGradient(0, 0, 0, h)
  g.addColorStop(0, '#dfe4fb'); g.addColorStop(0.3, '#8d97d8'); g.addColorStop(0.7, '#2a3180'); g.addColorStop(1, '#0d1036')
  x.fillStyle = g
  // Five long tongues of cloth.
  x.beginPath(); x.moveTo(0, 0); x.lineTo(w, 0)
  for (let i = 5; i > 0; i--) { const r = (i / 5) * w, l = ((i - 1) / 5) * w, m = (r + l) / 2, end = h * (i % 2 ? 0.97 : 0.82); x.lineTo(r, h * 0.55); x.quadraticCurveTo(r, end * 0.92, m, end); x.quadraticCurveTo(l, end * 0.92, l, h * 0.55) }
  x.closePath(); x.fill()
  x.globalCompositeOperation = 'source-atop'
  for (let i = 0; i < 200; i++) { x.fillStyle = `rgba(${i % 2 ? '8,10,40' : '200,214,255'},${Math.random() * 0.09})`; x.fillRect(Math.random() * w, Math.random() * h, 1.5, 40 + Math.random() * 160) }
  for (let i = 0; i < 90; i++) { x.fillStyle = `rgba(235,242,255,${0.3 + Math.random() * 0.7})`; x.beginPath(); x.arc(Math.random() * w, h * (0.35 + Math.random() * 0.6), 0.7 + Math.random() * 1.6, 0, TAU); x.fill() }
  x.strokeStyle = x.fillStyle = 'rgba(240,245,255,.9)'; x.lineWidth = 4
  x.beginPath(); x.arc(w / 2, h * 0.42, 44, 0.75, TAU - 0.75); x.arc(w / 2 + 19, h * 0.42, 34, TAU - 0.95, 0.95, true); x.closePath(); x.fill()
  for (const [y, r] of [[0.57, 9], [0.62, 6], [0.66, 4]]) { x.beginPath(); x.arc(w / 2, h * y, r, 0, TAU); x.fill() }
  x.lineWidth = 3; for (let i = 1; i < 5; i++) { x.beginPath(); x.moveTo((i / 5) * w, h * 0.5); x.lineTo((i / 5) * w, h); x.stroke() }
}

// Black silk torn into long strips, with clouds of mother-of-pearl running along the hem.
function inkCloak(x, w, h) {
  const g = x.createLinearGradient(0, 0, 0, h)
  g.addColorStop(0, '#0b0d11'); g.addColorStop(0.6, '#12171c'); g.addColorStop(1, '#071412'); x.fillStyle = g
  x.beginPath(); x.moveTo(0, 0); x.lineTo(w, 0)
  for (let i = 9; i > 0; i--) { const r = i / 9 * w, l = (i - 1) / 9 * w, end = h * (i % 2 ? 0.98 - Math.random() * 0.06 : 0.76 + Math.random() * 0.08); x.lineTo(r, h * 0.62); x.quadraticCurveTo(r - 2, end * 0.94, (r + l) / 2, end); x.quadraticCurveTo(l + 2, end * 0.94, l, h * 0.62) }
  x.closePath(); x.fill()
  x.globalCompositeOperation = 'source-atop'
  for (let i = 0; i < 160; i++) { x.fillStyle = `rgba(${i % 2 ? '0,0,0' : '110,150,150'},${Math.random() * 0.08})`; x.fillRect(Math.random() * w, Math.random() * h, 1.5, 40 + Math.random() * 160) }
  const shine = x.createLinearGradient(0, h * 0.3, w, h); for (let i = 0; i < 7; i++) shine.addColorStop(i / 6, i % 2 ? '#e58fc4' : '#63dccb')
  x.strokeStyle = shine; x.lineCap = 'round'
  for (let r = 0; r < 3; r++) for (let i = 0; i < 4; i++) { const c = (i + 0.5 * (r % 2) + 0.4) / 4 * w, y = h * (0.86 - r * 0.15), s = 26 - r * 6; x.globalAlpha = 0.85 - 0.25 * r; x.lineWidth = 3.2 - 0.6 * r; x.beginPath(); for (let k = 0; k < 40; k++) { const q = k / 39 * 9, d = s * (1 - k / 44); x.lineTo(c + Math.cos(q) * d, y + Math.sin(q) * d * 0.7) } x.stroke(); x.beginPath(); x.moveTo(c + s, y); x.quadraticCurveTo(c + s * 1.9, y + s * 0.7, c + s * 3, y - 2); x.stroke() }
  x.globalAlpha = 1
  for (let i = 0; i < 80; i++) { x.fillStyle = shine; x.globalAlpha = Math.random() * 0.8; x.fillRect(Math.random() * w, h * (0.3 + 0.7 * Math.random()), 2 + Math.random() * 3, 2 + Math.random() * 2) }
  x.globalAlpha = 1
}

// Everything that sets the fighters apart to the eye. trail: when the weapon leaves a ribbon; tint: its colour.
const BLUE = [0.35, 0.7, 1.4]
const LOOKS = {
  knight: {
    file: 'hero', weapon: 'greatsword', tip: 1.48, inner: 0.55, lift: '1.7,1.4,1.35', dark: 0.93, burn: [1.5, 0.12, 0.05], tint: { all: [1.6, 0.15, 0.2], full: [1.6, 0.15, 0.2] }, ghost: [1.5, 0.3, 0.1],
    trail: { world: [0.8, 0.95] },
    cape: { half: 0.235, y: 1.535, z: -0.15, length: 1.22, top: 0.47, flare: 0.55, paint: crimsonCape },
  },
  mage: {
    file: 'mage', tip: 0.16, inner: 0.1, shade: 0.55, lift: '.2,.22,.36', dark: 0, burn: [0.4, 0.75, 1.5], tint: { all: BLUE, full: [0.8, 1.1, 1.6] }, ghost: [0.5, 0.75, 1.6],
    trail: {},
    cape: { half: 0.15, y: 1.43, z: -0.2, length: 1.12, top: 0.3, flare: 0.5, paint: nightVeil, rough: 0.6 },
  },
  shade: {
    file: 'shade', weapon: 'inkblade', seams: 1.1, tip: 1.37, inner: 0.35, shade: 0.62, lift: '1.3,1.3,1.4', dark: 0, burn: [0.25, 1.2, 1.05], tint: { all: [0.3, 1.15, 1], full: [0.8, 1.5, 1.4] }, ghost: [0.12, 0.6, 0.55],
    trail: { edge1: [0.06, 0.2], edge2: [0.06, 0.2], edge3: [0.12, 0.44], ray: [0.48, 0.6], pillar: [0.2, 0.4], zero: [1.68, 1.86] },
    cape: { half: 0.19, y: 1.47, z: -0.17, length: 1.2, top: 0.38, flare: 0.5, paint: inkCloak, rough: 0.5 },
  },
  // No cloth: wings and a tail, which move by themselves.
  drake: {
    file: 'drake', weapon: 'goldblade', seams: 2.2, tip: 1.3, inner: 0.35, gilt: true, shade: 0.8, lift: '.05,.03,.02', dark: 0, burn: [1.5, 0.8, 0.18], tint: { all: [1.4, 0.8, 0.2], full: [1.7, 1.25, 0.6] }, ghost: [1.1, 0.55, 0.1],
    trail: { fang1: [0.05, 0.2], fang2: [0.05, 0.2], fang3: [0.18, 0.5], dive: [0.08, 0.36], volley: [0.06, 0.26] },
  },
}

// While a move lasts: when the body is only smoke or light, and when it leaves pictures of itself behind.
const GONE = { blink: [0.05, 0.13], fade: [0.07, 0.21] }
const GHOST = { dash: [0, 0.27], blink: [0, 0.08], fade: [0, 0.07], edge1: [0.09, 0.13], edge2: [0.09, 0.13], edge3: [0.14, 0.32], soar: [0.04, 0.34], dive: [0.04, 0.26], fang3: [0.24, 0.4] }
const LEGS = /^(hips|thigh|shin|foot|toe)/
const within = (table, p) => { const w = table[p.move]; return Boolean(w && p.mt > w[0] && p.mt < w[1]) }

// The awakened state shows on everything worn: a coloured rim, the weapon of the knight black, and the hem of the
// cloth coming apart in flame, moonlight or sparks.
const awakened = (look, burn, tint, part) => ({
  key: `awake${look.file}${part}`,
  frag: `{ float q=uBurn; ${part === 'weapon' && look.dark ? `outgoingLight*=1.-${look.dark}*q;` : ''} outgoingLight+=uTintB*pow(fr,${part === 'weapon' ? '.75' : '.8'})*q*${part === 'weapon' ? '1.9' : '.55'};
    ${part === 'cape' ? 'float y=1.-vMapUv.y, n=texture2D(uNoise,vec2(vMapUv.x*1.1,y*.55-uTime*.55)).g*.65+texture2D(uNoise,vec2(vMapUv.x*2.3+.4,y*.8-uTime*.9)).r*.45; float e=n-(y-.18)*1.05; if(q>.3&&e<.04) discard; vec3 hot=mix(uTintB*1.15,vec3(1.6,1.2,.75)+uTintB*.3,smoothstep(.16,.05,e)); outgoingLight=mix(outgoingLight,hot*(.35+n),q*smoothstep(.55,.08,e));' : ''} }`,
  patch(s) { s.uniforms.uBurn = burn; s.uniforms.uTintB = tint; s.fragmentShader = 'uniform float uBurn; uniform vec3 uTintB;\n' + s.fragmentShader },
})

// ---------- cape: verlet cloth pinned to the shoulders ----------
const COLS = 11, ROWS = 15
function createCape(chestRest, { half, y, z, length: LENGTH, top, flare, paint: draw, rough = 0.85 }, extra) {
  const n = COLS * ROWS, pos = new Float32Array(n * 3), old = new Float32Array(n * 3), uv = [], idx = [], pins = [], links = []
  const inv = chestRest.clone().invert()
  for (let c = 0; c < COLS; c++) { const s = (c / (COLS - 1)) * 2 - 1; pins.push(V(s * half, y - 0.05 * s * s, z + 0.1 * s * s).applyMatrix4(inv)) }
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    uv.push(c / (COLS - 1), 1 - r / (ROWS - 1))
    const i = r * COLS + c, w = (top + flare * (r / (ROWS - 1))) / (COLS - 1), h = LENGTH / (ROWS - 1)
    if (c) links.push([i, i - 1, w])
    if (r) links.push([i, i - COLS, h])
    if (r > 1) links.push([i, i - 2 * COLS, h * 2])
    if (r && c) links.push([i, i - COLS - 1, Math.hypot(w, h)], [i - 1, i - COLS, Math.hypot(w, h)])
    if (r && c) idx.push(i - COLS - 1, i - 1, i - COLS, i - COLS, i - 1, i)
  }
  const map = canvasTexture(256, 512, draw)
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage))
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals()
  const mesh = new THREE.Mesh(geo, paint(new THREE.MeshStandardMaterial({ map, alphaTest: 0.5, side: THREE.DoubleSide, roughness: rough }), { rim: 0.7, extra }))
  mesh.frustumCulled = false; mesh.castShadow = mesh.receiveShadow = true
  const p = V(0, 0, 0)
  let ready = false
  const place = (chest) => { for (let i = 0; i < n; i++) { p.copy(pins[i % COLS]).applyMatrix4(chest); p.y -= Math.floor(i / COLS) * LENGTH / (ROWS - 1); p.toArray(pos, i * 3); p.toArray(old, i * 3) } }
  return {
    mesh,
    step(dt, chest, balls, back, spine) {
      const jump = p.copy(pins[5]).applyMatrix4(chest).distanceTo(V(pos[15], pos[16], pos[17]))
      if (!ready || jump > 3) { place(chest); ready = true }
      if (dt <= 0) return
      const steps = 3, h = Math.min(dt, 1 / 30) / steps, keep = Math.exp(-h * 2.4), from = pos.slice(0, COLS * 3), t = U.uTime.value
      for (let s = 1; s <= steps; s++) {
        for (let c = 0; c < COLS; c++) { p.copy(pins[c]).applyMatrix4(chest); for (let k = 0; k < 3; k++) { const i = c * 3 + k; pos[i] = old[i] = from[i] + (p.getComponent(k) - from[i]) * (s / steps) } }
        for (let i = COLS; i < n; i++) {
          const j = i * 3, r = Math.floor(i / COLS) / ROWS, gust = Math.sin(t * 2.1 + r * 5 + (i % COLS) * 0.5) * 2.2 + Math.sin(t * 5.3 + r * 9) * 1.3
          const a = [back.x * 2 + gust * 0.7 * r, -8.5 + gust * 0.3, back.z * 2 + gust * 0.8 * r]
          for (let k = 0; k < 3; k++) { const v = (pos[j + k] - old[j + k]) * keep; old[j + k] = pos[j + k]; pos[j + k] += clamp(v, -0.12, 0.12) + a[k] * h * h }
        }
        for (let it = 0; it < 7; it++) {
          for (const [a, b, len] of links) {
            const i = a * 3, j = b * 3, dx = pos[i] - pos[j], dy = pos[i + 1] - pos[j + 1], dz = pos[i + 2] - pos[j + 2], d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-5
            const wa = a < COLS ? 0 : 1, wb = b < COLS ? 0 : 1, f = wa + wb ? (d - len) / d / (wa + wb) : 0
            pos[i] -= dx * f * wa; pos[i + 1] -= dy * f * wa; pos[i + 2] -= dz * f * wa
            pos[j] += dx * f * wb; pos[j + 1] += dy * f * wb; pos[j + 2] += dz * f * wb
          }
          if (it % 3 === 0) for (let i = COLS; i < n; i++) {
            const j = i * 3
            for (const b of balls) {
              const dx = pos[j] - b.x, dy = (pos[j + 1] - b.y) * b.flat, dz = pos[j + 2] - b.z, d = Math.sqrt(dx * dx + dy * dy + dz * dz)
              if (d < b.r) { const f = (b.r - d) / (d + 1e-5); pos[j] += dx * f; pos[j + 1] += dy * f; pos[j + 2] += dz * f }
            }
            // Never let it swing round to the chest: stay behind the line from hips to shoulders.
            const f = clamp((pos[j + 1] - spine.y0) / (spine.y1 - spine.y0)), ahead = (pos[j] - spine.x) * spine.fx + (pos[j + 2] - spine.z) * spine.fz - (spine.a0 + (spine.a1 - spine.a0) * f) + 0.13
            if (ahead > 0) { pos[j] -= spine.fx * ahead; pos[j + 2] -= spine.fz * ahead }
            if (pos[j + 1] < 0.04) pos[j + 1] = 0.04
          }
        }
      }
      geo.attributes.position.needsUpdate = true
      geo.computeVertexNormals()
    },
  }
}

// ---------- the ribbon the real blade leaves behind ----------
function createRibbon(tip, inner) {
  const MAX = 160, data = new Float32Array(MAX * 2 * 3), info = new Float32Array(MAX * 2 * 2), idx = []
  for (let i = 1; i < MAX; i++) idx.push(i * 2 - 2, i * 2, i * 2 - 1, i * 2 - 1, i * 2, i * 2 + 1)
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.BufferAttribute(data, 3).setUsage(THREE.DynamicDrawUsage)); geo.setAttribute('aInfo', new THREE.BufferAttribute(info, 2).setUsage(THREE.DynamicDrawUsage)); geo.setIndex(idx)
  const mat = new THREE.ShaderMaterial({
    uniforms: uniforms({ uTint: { value: new THREE.Color(0.7, 0.85, 1.3) } }), transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: 'attribute vec2 aInfo; varying vec2 v; void main(){ v=aInfo; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }',
    fragmentShader: COMMON + `uniform vec3 uTint; varying vec2 v; void main(){ float n=texture2D(uNoise,vec2(uTime*.4-v.x*.9,v.y*.55)).g; float a=smoothstep(v.x*1.05-.12,v.x*1.05+.2,n*.75+.2*v.y)*(1.-v.x); float core=smoothstep(.55,1.,v.y);
      a*=smoothstep(.1,.9,v.y)*.8; gl_FragColor=vec4((uTint*(.25+.5*core)+vec3(.55)*core*core)*a,a*.5); }`,
  })
  const mesh = new THREE.Mesh(geo, mat)
  mesh.frustumCulled = false; mesh.renderOrder = 6
  let pts = [], last = null
  const LIFE = 0.17
  return {
    mesh, tint: mat.uniforms.uTint.value,
    push(hand, dir, on) {
      const now = U.uTime.value
      if (on && last && now > last.t) {
        const q = new THREE.Quaternion().setFromUnitVectors(last.dir, dir), id = new THREE.Quaternion(), steps = Math.ceil(clamp(last.dir.angleTo(dir) / 0.09, 1, 14))
        for (let i = 1; i <= steps; i++) { const k = i / steps, d = last.dir.clone().applyQuaternion(id.identity().slerp(q, k)); pts.push({ h: last.hand.clone().lerp(hand, k), d, t: last.t + (now - last.t) * k }) }
      } else if (on) pts = [{ h: hand.clone(), d: dir.clone(), t: now }]
      last = on ? { hand: hand.clone(), dir: dir.clone(), t: now } : null
      pts = pts.filter((p) => now - p.t < LIFE).slice(-MAX)
      pts.forEach((p, i) => {
        const a = (now - p.t) / LIFE
        for (const [k, l] of [[0, inner + 0.35 * a * (tip - inner)], [1, tip * 1.03]]) { const j = (i * 2 + k) * 3; data[j] = p.h.x + p.d.x * l; data[j + 1] = p.h.y + p.d.y * l; data[j + 2] = p.h.z + p.d.z * l; info[(i * 2 + k) * 2] = a; info[(i * 2 + k) * 2 + 1] = k }
      })
      geo.setDrawRange(0, Math.max(0, pts.length - 1) * 6)
      geo.attributes.position.needsUpdate = geo.attributes.aInfo.needsUpdate = true
    },
  }
}

// ---------- afterimages: frozen poses that burn away ----------
function createGhosts(scene, skins, count = 5) {
  const pool = Array.from({ length: count }, () => {
    const mat = new THREE.ShaderMaterial({
      uniforms: uniforms({ uAge: { value: 1 }, uTint: { value: new THREE.Color() } }), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `#include <common>
        #include <skinning_pars_vertex>
        varying vec3 n; varying vec3 w; varying vec3 e;
        void main(){
        #include <beginnormal_vertex>
        #include <skinbase_vertex>
        #include <skinnormal_vertex>
        #include <begin_vertex>
        #include <skinning_vertex>
        n=normalize(normalMatrix*objectNormal); w=transformed; vec4 q=viewMatrix*vec4(transformed,1.); e=-q.xyz; gl_Position=projectionMatrix*q; }`,
      fragmentShader: COMMON + `uniform float uAge; uniform vec3 uTint; varying vec3 n,w,e; void main(){ float f=max(0.,1.-abs(dot(normalize(n),normalize(e)))); float k=texture2D(uNoise,vec2(w.y*.3,w.x*.25+w.z*.25)).g; if(k<uAge*.95-.1) discard; gl_FragColor=vec4(uTint*(pow(f,2.2)*1.3+.045)*(1.-uAge),1.); }`,
    })
    const bones = skins[0].skeleton.bones, sk = new THREE.Skeleton(bones, skins[0].skeleton.boneInverses)
    sk.computeBoneTexture()
    sk.update = () => {}
    const meshes = skins.map((s) => { const m = new THREE.SkinnedMesh(s.geometry, mat); m.bind(sk, s.bindMatrix); m.frustumCulled = false; m.visible = false; m.renderOrder = 5; scene.add(m); return m })
    return { mat, sk, meshes, t: 9, life: 0.4 }
  })
  let next = 0
  return {
    drop(color, life = 0.4) {
      const g = pool[next++ % count]
      skins[0].skeleton.update()
      g.sk.boneMatrices.set(skins[0].skeleton.boneMatrices); g.sk.boneTexture.needsUpdate = true
      g.mat.uniforms.uTint.value.set(...color); g.t = 0; g.life = life
    },
    update(dt) { for (const g of pool) { g.t += dt; const a = g.t / g.life; for (const m of g.meshes) m.visible = a < 1; g.mat.uniforms.uAge.value = Math.min(1, a) } },
  }
}

// ---------- wings and tail: driven by hand, so that every move can carry them ----------
function createWings(bone, folded) {
  const shut = {}, open = {}, FINGERS = Object.keys(bone).filter((n) => /^(w\d|f\d)[LR]$/.test(n)), tail = [1, 2, 3, 4, 5].map((i) => bone['tail' + i]), still = tail.map((b) => b.quaternion.clone())
  for (const t of folded.tracks) if (t.name.endsWith('.quaternion')) shut[t.name.split('.')[0]] = new THREE.Quaternion().fromArray(t.values)
  for (const n of FINGERS) open[n] = bone[n].quaternion.clone()
  const q = new THREE.Quaternion(), X = V(1, 0, 0), Z = V(0, 0, 1), bends = tail.map(() => 0)
  let spread = 0, beat = 0, clock = 0, way = 0, drag = 0
  return (dt, p) => {
    clock += dt
    const t = p.mt, far = p.dead ? 0.2 : { soar: 1, dive: t < 0.26 ? 1 : 0.45, ascend: 1, breath: 0.8, swords: 0.55, volley: 0.4, fang3: t > 0.12 && t < 0.55 ? 0.6 : 0.2, comet: t < 2 ? 0.9 : 0.1 }[p.move] ?? (p.boost > 0 ? 0.4 : p.speed > 0.3 ? 0.14 : 0.05 + 0.04 * Math.sin(clock * 1.7))
    const up = p.move === 'soar' ? (t < 0.08 ? 0.75 : t < 0.2 ? -0.7 : 0.15) : p.move === 'dive' ? (t < 0.26 ? 0.8 : -0.5) : p.move === 'ascend' ? 0.7 * Math.sin(t * 15) : p.move === 'breath' ? 0.12 * Math.sin(clock * 24) : 0.05 * Math.sin(clock * 1.7)
    spread += (far - spread) * (1 - Math.exp(-dt * (far > spread ? 20 : 8))); beat += (up - beat) * (1 - Math.exp(-dt * 22))
    // The arm opens first and the fingers fan out after it.
    for (const n of FINGERS) { const late = n[0] === 'f' ? 0.12 * Number(n[1]) : 0; bone[n].quaternion.slerpQuaternions(shut[n], open[n], clamp(spread * (1 + late) - late)) }
    for (const s of ['L', 'R']) bone['w1' + s].quaternion.premultiply(q.setFromAxisAngle(Z, (s === 'L' ? 1 : -1) * beat * (0.35 + 0.65 * spread)))
    const swing = dt > 0 ? clamp(Math.atan2(Math.sin(p.a - way), Math.cos(p.a - way)) / dt, -14, 14) : 0; way = p.a; drag += (swing - drag) * (1 - Math.exp(-dt * 9))
    const high = (p.move === 'soar' || p.move === 'dive' ? 0.16 : p.speed > 0.3 ? 0.1 : 0) + 0.02 * Math.sin(clock * 1.3)
    tail.forEach((b, i) => {
      const want = clamp(-drag * 0.035, -0.4, 0.4) + (0.07 + 0.02 * i) * Math.sin(clock * (p.speed > 0.3 ? 8 : 1.9) - i * 0.85)
      bends[i] += (want - bends[i]) * (1 - Math.exp(-dt * (15 - 2 * i))); b.quaternion.copy(still[i]).multiply(q.setFromAxisAngle(Z, bends[i])).multiply(q.setFromAxisAngle(X, high))
    })
  }
}

export async function loadHero(scene, who) {
  const look = LOOKS[who], burn = { value: 0 }, tint = { value: new THREE.Color(...look.burn) }
  const glow = (part) => { const a = awakened(look, burn, tint, part); return { ...a, key: 'hero' + who + a.key, frag: `outgoingLight+=diffuseColor.rgb*vec3(${look.lift})*(.35+.65*saturate(wn.y*.6+wn.z*.5));` + (look.gilt ? GILT(0.36) : '') + a.frag } }
  const { scene: rig, animations } = await new GLTFLoader().loadAsync(`${ASSETS}${look.file}.glb`)
  const root = new THREE.Group()
  root.add(rig); scene.add(root)
  const skins = [], bone = {}
  rig.traverse((o) => { if (o.isSkinnedMesh) skins.push(o); if (o.isBone) bone[o.name] = o })
  const mats = {}
  for (const s of skins) {
    s.frustumCulled = false; s.castShadow = s.receiveShadow = true
    const m = mats[s.material.name] = paint(s.material, { rim: look.gilt ? 0.35 : 0.75, extra: glow(s.material.name === look.weapon ? 'weapon' : 'body') })
    if (look.shade && s.material.name !== look.weapon) m.color.setScalar(look.shade) // pale cloth would burn out under the moon
    m.side = THREE.FrontSide
    m.emissiveIntensity = look.seams ?? 2.6
  }
  root.updateMatrixWorld(true)
  // The same fighter once more, over the effects: whatever goes off around them, their shape stays readable.
  const over = skins.map((s) => {
    const m = new THREE.SkinnedMesh(s.geometry, mats[s.material.name].clone())
    paint(m.material, { rim: 1.6, extra: glow(s.material.name === look.weapon ? 'weapon' : 'body') })
    m.material.transparent = true; m.material.depthWrite = false; m.material.opacity = 0
    m.bind(s.skeleton, s.bindMatrix); m.frustumCulled = false; m.renderOrder = 8; m.visible = false
    s.parent.add(m)
    return m
  })
  let veil = 0
  const wings = bone.w1L ? createWings(bone, animations.find((c) => c.name === 'folded')) : null, wyrm = who === 'drake' ? await loadWyrm(scene) : null
  const cape = look.cape ? createCape(bone.chest.matrixWorld, look.cape, awakened(look, burn, tint, 'cape')) : null, ribbon = createRibbon(look.tip, look.inner), ghosts = createGhosts(scene, skins)
  if (cape) scene.add(cape.mesh)
  scene.add(ribbon.mesh)
  const mixer = new THREE.AnimationMixer(rig), acts = {}
  // Every clip in two halves, arms and legs, so somebody can run one way and strike another.
  for (const c of animations) if (c.name !== 'folded') acts[c.name] = [false, true].map((legs) => {
    const a = mixer.clipAction(new THREE.AnimationClip(c.name + (legs ? ' legs' : ''), c.duration, c.tracks.filter((t) => LEGS.test(t.name) === legs)))
    a.play(); a.setEffectiveWeight(0); a.paused = true; if (c.name !== 'idle' && c.name !== 'run') { a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true }
    return a
  })
  const w = [{}, {}], twist = new THREE.Quaternion(), up = V(0, 1, 0), hand = V(0, 0, 0), dir = V(0, 0, 0), balls = Array.from({ length: 8 }, () => ({ x: 0, y: 0, z: 0, r: 0.1, flat: 1 })), tmp = V(0, 0, 0)
  let current = 'idle', run = 0, idle = 0, ghostT = 0, turn = 0, back = 1
  const ball = (i, name, r, flat, x = 0, y = 0, z = 0) => { tmp.set(x, y, z).applyMatrix4(bone[name].matrixWorld); Object.assign(balls[i], { x: tmp.x, y: tmp.y, z: tmp.z, r, flat }) }
  return {
    root, bone, over, skins, hand, dir, ribbon, ghosts,
    tip: V(0, 0, 0),
    palm: V(0, 0, 0),
    centre: V(0, 0, 0),
    wyrm,
    show(on) { root.visible = ribbon.mesh.visible = on; if (cape) cape.mesh.visible = on; if (wyrm && !on) wyrm.root.visible = false; if (!on) ghosts.update(9) },
    // cover: 0..1, how much of the scene the spells are hiding
    update(dt, p, cover = 0) {
      veil += (cover - veil) * (1 - Math.exp(-dt * 14))
      for (const m of over) { m.visible = veil > 0.03; m.material.opacity = veil * 0.88 }
      // Striking on the move: the legs go where he walks, forward or backward, and the waist turns the rest to the aim.
      const stride = Boolean(p.move && MOVES[p.move].walk && p.speed > 0.3), off = stride ? Math.atan2(Math.sin(p.way - p.a), Math.cos(p.way - p.a)) : 0
      if (!stride) back = 1; else if (Math.abs(off) > (back > 0 ? 1.85 : 1.4)) back = -1; else back = 1
      const want = back < 0 ? off - Math.sign(off) * Math.PI : off
      turn += (want - turn) * (1 - Math.exp(-dt * 16))
      root.position.set(p.x, 0, p.z); root.rotation.y = p.a + turn
      // Halfway through a blink there is only mist.
      root.visible = !within(GONE, p); if (cape) cape.mesh.visible = root.visible
      // The dragon stands where he stood; whatever is drawn at his sword or his hand is drawn at its mouth or its claw.
      if (wyrm?.update(dt, p)) {
        root.visible = false
        hand.copy(wyrm.chest); dir.copy(wyrm.look); this.tip.copy(wyrm.mouth); this.palm.copy(wyrm.claw); this.centre.copy(wyrm.chest)
        U.uHero.value.set(p.x, Math.max(0, wyrm.hips.y - 1.9), p.z); ribbon.push(hand, dir, false); ghosts.update(dt)
        return MOVES[p.move]
      }
      idle += dt; run += dt * Math.max(0.4, p.speed / 5.9) * back
      const name = p.dead ? 'fall' : p.move && acts[p.move] ? p.move : p.move ? 'idle' : (p.speed > 0.3 ? 'run' : 'idle')
      const swap = name !== current || (p.move && p.mt < dt * 1.5)
      if (swap && name === current && p.move) w[0][name] = Math.min(w[0][name], 0.5)
      current = name
      const rate = 1 - Math.exp(-dt * (p.move ? 34 : name === 'fall' ? 20 : 13))
      for (const half of [0, 1]) {
        const W = w[half], to = half && stride ? 'run' : name
        let sum = 0
        for (const k in acts) { W[k] = (W[k] ?? (k === 'idle' ? 1 : 0)) + ((k === to ? 1 : 0) - (W[k] ?? 0)) * rate; if (W[k] < 0.004) W[k] = 0; sum += W[k] }
        for (const k in acts) {
          const a = acts[k][half], d = a.getClip().duration
          a.enabled = true; a.setEffectiveWeight(W[k] / sum)
          if (k === 'idle') a.time = idle % d
          else if (k === 'run') a.time = ((run % d) + d) % d
          else if (k === name) a.time = Math.min(d - 1e-4, k === 'fall' ? p.deadT : p.mt)
        }
      }
      mixer.update(0); wings?.(dt, p)
      if (Math.abs(turn) > 0.01) for (const part of ['spine', 'chest']) {
        bone[part].parent.updateWorldMatrix(true, false)
        bone[part].quaternion.premultiply(twist.setFromAxisAngle(tmp.copy(up).applyQuaternion(bone[part].parent.getWorldQuaternion(twist).invert()), -turn / 2))
      }
      root.updateMatrixWorld(true)
      hand.setFromMatrixPosition(bone.sword.matrixWorld)
      dir.setFromMatrixColumn(bone.sword.matrixWorld, 1).normalize()
      this.tip.copy(hand).addScaledVector(dir, look.tip)
      this.palm.setFromMatrixPosition(bone.handL.matrixWorld)
      this.centre.setFromMatrixPosition(bone.spine.matrixWorld)
      U.uHero.value.set(p.x, Math.max(0, bone.hips.getWorldPosition(tmp).y - 1.02), p.z)
      ball(0, 'chest', 0.25, 0.8, 0, 0.06, 0); ball(1, 'spine', 0.21, 0.8); ball(2, 'hips', 0.23, 0.9)
      ball(3, 'thighL', 0.14, 0.7, 0, 0.22, 0); ball(4, 'thighR', 0.14, 0.7, 0, 0.22, 0); ball(5, 'shinL', 0.12, 0.6, 0, 0.12, 0); ball(6, 'shinR', 0.12, 0.6, 0, 0.12, 0); ball(7, 'neck', 0.13, 1)
      const m = bone.chest.matrixWorld.elements, fl = Math.hypot(m[8], m[10]) || 1, fx = m[8] / fl, fz = m[10] / fl, hp = bone.hips.matrixWorld.elements, nk = bone.neck.matrixWorld.elements
      cape?.step(dt, bone.chest.matrixWorld, balls, { x: -fx, z: -fz }, { fx, fz, x: hp[12], z: hp[14], y0: hp[13], y1: Math.max(nk[13], hp[13] + 0.1), a0: 0, a1: (nk[12] - hp[12]) * fx + (nk[14] - hp[14]) * fz })
      const tr = p.move && look.trail[p.move]
      ribbon.push(hand, dir, Boolean(tr && p.mt > tr[0] && p.mt < tr[1]))
      ribbon.tint.set(...(p.awake > 0 || p.boost > 1 ? look.tint.full : look.tint[p.move] ?? look.tint.all))
      ghostT -= dt
      if (within(GHOST, p) && ghostT <= 0) { ghosts.drop(look.ghost); ghostT = 0.055 }
      ghosts.update(dt)
      // It flares up as the state begins and gutters in its last two seconds.
      const alight = p.awake > 0 ? (p.awake < 2 ? 0.75 + 0.25 * Math.sin(idle * 22) : 1) : 0
      burn.value += (alight - burn.value) * (1 - Math.exp(-dt * 8))
      const heat = (p.move ? 5.5 : 2.6 + 0.8 * Math.sin(idle * 2.4)) + p.power * 0.05 + (p.awake > 0 ? 5 : 0)
      const weapon = mats[look.weapon]
      if (weapon) weapon.emissiveIntensity += (heat - weapon.emissiveIntensity) * (1 - Math.exp(-dt * 9))
      return MOVES[p.move]
    },
  }
}
