import * as THREE from 'three'
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'
import { TAU, U, LITE, COMMON, uniforms, paint, canvasTexture, clamp } from './shared.js'
import { ARENA } from './combat.js'

let seed = 23
const R = (a = 1, b = 0) => b + ((seed = (seed * 16807) % 2147483647) / 2147483647) * (a - b)
const V = (x, y, z) => new THREE.Vector3(x, y, z)
const o = new THREE.Object3D()

// ---------- ground ----------
const GROUND = /* glsl */`
float road(vec2 p){ float x=p.x-3.2*sin(p.y*.11)-1.5*sin(p.y*.23+1.); return abs(x)-1.9; }
float slabs(vec2 p){ vec2 q=p*.1+(texture2D(uNoise,p*.05).rg-.5)*.05; return smoothstep(.66,.5,texture2D(uNoise,q).b+(texture2D(uNoise,p*.31).a-.5)*.16); }
vec4 soil(vec2 p){ // rgb, bare earth amount
  float big=texture2D(uNoise,p*.017).r, mid=texture2D(uNoise,p*.06+.3).r, fine=texture2D(uNoise,mat2(.8,.6,-.6,.8)*p*.19).r, grit=texture2D(uNoise,p*.23).a;
  float bare=smoothstep(.55,-.6,road(p)+(mid-.5)*3.2);
  bare=max(bare,smoothstep(3.6,2.2,length(p)+(mid-.5)*2.));
  bare=max(bare,smoothstep(.66,.78,big+(mid-.5)*.35));
  vec3 grass=mix(vec3(.008,.02,.028),vec3(.018,.048,.052),smoothstep(.3,.7,fine));
  grass=mix(grass,vec3(.034,.024,.052),smoothstep(.55,.75,texture2D(uNoise,p*.031+.7).r)*.7);
  vec3 mud=mix(vec3(.016,.013,.02),vec3(.062,.05,.058),smoothstep(.25,.85,fine*.6+grit*.5));
  float stone=slabs(p)*smoothstep(.45,.8,bare+(mid-.5)*.6);
  vec3 rock=mix(vec3(.05,.052,.075),vec3(.13,.125,.15),smoothstep(.2,.8,texture2D(uNoise,p*.11+.2).r*.6+grit*.45))*(.75+.5*fine);
  rock=mix(rock,vec3(.022,.05,.042),smoothstep(.55,.72,texture2D(uNoise,p*.09+.6).r)*.8);
  mud=mix(mud,rock,stone);
  return vec4(mix(grass,mud,bare),bare);
}`
function ground() {
  const m = paint(new THREE.MeshStandardMaterial({ roughness: 0.93, metalness: 0 }), {
    rim: 0, extra: { key: 'ground', patch(s) {
      s.fragmentShader = s.fragmentShader.replace('void main() {', GROUND + 'void main() {')
        .replace('#include <color_fragment>', 'vec4 so=soil(vWorld.xz); diffuseColor.rgb=so.rgb;').replace('#include <roughnessmap_fragment>', 'float wet=smoothstep(.55,.72,texture2D(uNoise,vWorld.xz*.05+.51).r)*so.a; float roughnessFactor=mix(.92,.38,wet); diffuseColor.rgb*=1.-.45*wet;')
        .replace('#include <normal_fragment_maps>', `{ 
          #define HH(k) (slabs(k)*.10*so.a+texture2D(uNoise,(k)*.19).r*.16+texture2D(uNoise,(k)*.5).a*.035)
          vec2 q0=vWorld.xz; float a0=HH(q0),a1=HH(q0+vec2(.07,0.)),a2=HH(q0+vec2(0.,.07)); vec3 wn0=normalize(vec3((a0-a1)*8.,1.,(a0-a2)*8.)); normal=normalize((viewMatrix*vec4(wn0,0.)).xyz); }`)
    } },
  })
  const g = new THREE.Mesh(new THREE.PlaneGeometry(150, 150).rotateX(-Math.PI / 2), m)
  g.receiveShadow = true
  g.renderOrder = 1 // after everything that stands on it, so hidden ground is never shaded
  return g
}

// ---------- grass: a patch that follows the hero, wrapping so blades keep their place in the world ----------
// Laid out like the camera's footprint: wider than deep, and further ahead than behind.
const SPAN = [48, 38], AHEAD = -5
function grass(count) {
  const pos = [], idx = [], bend = []
  for (let b = 0; b < 5; b++) {
    const a = (b / 5) * TAU + 0.4 * b, r = 0.1 + 0.05 * (b % 3), h = 0.32 + 0.12 * ((b * 7) % 4), w = 0.036, lean = 0.12 + 0.07 * (b % 3)
    const cx = Math.cos(a) * r, cz = Math.sin(a) * r, dx = -Math.sin(a), dz = Math.cos(a)
    for (let j = 0; j < 4; j++) {
      const t = j / 3, k = w * (1 - t ** 1.6), n = pos.length / 3
      for (const s of j < 3 ? [-1, 1] : [0]) { pos.push(cx + dx * k * s + Math.cos(a) * lean * t * t, h * t, cz + dz * k * s + Math.sin(a) * lean * t * t); bend.push(t) }
      if (j < 2) idx.push(n, n + 1, n + 2, n + 1, n + 3, n + 2)
      if (j === 2) idx.push(n, n + 1, n + 2)
    }
  }
  const g = new THREE.InstancedBufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('aT', new THREE.Float32BufferAttribute(bend, 1))
  g.setIndex(idx)
  g.setAttribute('aSeat', new THREE.InstancedBufferAttribute(Float32Array.from({ length: count * 4 }, (_, i) => (i % 4 < 2 ? R(SPAN[i % 4]) : R())), 4))
  g.instanceCount = count
  const m = new THREE.ShaderMaterial({
    uniforms: uniforms(), side: THREE.DoubleSide,
    vertexShader: COMMON + GROUND + /* glsl */`
      attribute float aT; attribute vec4 aSeat; varying vec3 vC; varying float vT;
      void main(){
        const vec2 span=vec2(${SPAN[0].toFixed(1)},${SPAN[1].toFixed(1)}); vec2 mid=uHero.xz+vec2(0.,${AHEAD.toFixed(1)}), c=mod(aSeat.xy-mid+span*.5,span)-span*.5+mid;
        vec4 so=soil(c); float clump=texture2D(uNoise,c*.045+.2).r;
        float s=(1.-smoothstep(.15,.55,so.a))*(.45+1.25*smoothstep(.3,.75,clump))*(.7+.6*aSeat.z);
        vec2 ed=abs(c-mid)/(span*.5); float edge=max(ed.x,ed.y); s*=smoothstep(1.,.9,edge);
        float a=aSeat.w*6.283; vec3 p=position*s; p.xz=mat2(cos(a),sin(a),-sin(a),cos(a))*p.xz;
        float k=aT*aT*s;
        float lamp; float gust=texture2D(uNoise,c*.02+uTime*vec2(.045,.03)).r-.4;
        p.xz+=vec2(.5,.35)*gust*k*.7+.03*sin(uTime*3.+c.x*2.+c.y)*k;
        vec2 d=c-uHero.xz; float near=exp(-dot(d,d)*1.6)*(1.-smoothstep(.3,1.2,uHero.y)); p.xz+=normalize(d+.001)*near*.45*aT; p.y*=1.-near*.6;
        for(int i=0;i<3;i++){ vec2 q=c-uShock[i].xy; float L=length(q),t=uTime-uShock[i].z; float w=exp(-pow((L-t*17.)*.75,2.))*exp(-t*2.6)*uShock[i].w; p.xz+=q/(L+.01)*w*k*1.5; p.y*=1.-.5*min(1.,w)*aT; }
        p.y*=1.-.97*uLake.w*smoothstep(1.,.93,distance(c,uLake.xy)/uLake.z);
        vec3 wp=vec3(c.x+p.x,p.y,c.y+p.z); { vec2 hd=c-uHero.xz; lamp=exp(-dot(hd,hd)*.13); }
        vec3 tip=mix(vec3(.018,.075,.075),vec3(.055,.14,.15),smoothstep(.4,.8,clump+.3*aSeat.z)); tip=mix(tip,vec3(.085,.045,.12),step(.82,aSeat.z)*.8);
        vec3 col=mix(so.rgb*.55,tip,aT*aT);
        vC=col*(uAmbient*2.2+uMoonColor*(.35+.9*aT*max(0.,gust+.3)))+col*fxLight(wp,vec3(0.,1.,0.))+col*vec3(2.1,1.35,.85)*lamp*aT;
        vC*=1.-uEclipse*.45; vT=aT;
        gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
      }`,
    fragmentShader: 'varying vec3 vC; varying float vT; void main(){ gl_FragColor=vec4(vC,1.); }',
  })
  const mesh = new THREE.Mesh(g, m)
  mesh.frustumCulled = false
  return mesh
}

// ---------- trees ----------
function limb(path, radii, sides = 7) {
  const g = new THREE.BufferGeometry(), pos = [], uv = [], idx = [], n = path.length
  let up = V(0.3, 0.1, 1).normalize()
  path.forEach((p, i) => {
    const d = path[Math.min(i + 1, n - 1)].clone().sub(path[Math.max(i - 1, 0)]).normalize(), s = d.clone().cross(up).normalize()
    up = s.clone().cross(d).normalize()
    for (let k = 0; k <= sides; k++) {
      const a = (k / sides) * TAU, knot = 1 + 0.16 * Math.sin(k * 2.7 + i * 1.9)
      const q = p.clone().addScaledVector(s, Math.cos(a) * radii[i] * knot).addScaledVector(up, Math.sin(a) * radii[i] * knot)
      pos.push(q.x, q.y, q.z); uv.push((k / sides) * 2, i * 0.7)
      if (i && k) { const b = i * (sides + 1) + k, c = b - sides - 1; idx.push(c - 1, c, b, c - 1, b, b - 1) }
    }
  })
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx)
  g.computeVertexNormals()
  return g
}
function growTree(height, girth) {
  const wood = [], tips = []
  const branch = (from, dir, len, r, depth) => {
    const path = [from.clone()], radii = [r], n = depth === 0 ? 9 : 6
    let p = from.clone(), d = dir.clone()
    for (let i = 1; i < n; i++) {
      d.add(V(R(0.5, -0.5), R(0.35, -0.2), R(0.5, -0.5)).multiplyScalar(depth ? 0.75 : 0.42)).normalize()
      p = p.clone().addScaledVector(d, len / (n - 1))
      path.push(p); radii.push(r * (1 - (i / (n - 1)) * (depth === 0 ? 0.55 : 0.85)))
      if (depth < 2 && i > (depth ? 1 : 3)) branch(p, d.clone().add(V(R(1.6, -1.6), R(0.7, -0.1), R(1.6, -1.6))).normalize(), len * R(0.62, 0.42), radii[i] * 0.72, depth + 1)
    }
    wood.push(limb(path, radii, depth === 0 ? 10 : depth === 1 ? 6 : 4))
    if (depth) tips.push([p, depth])
  }
  branch(V(0, -0.2, 0), V(R(0.25, -0.25), 1, R(0.25, -0.25)).normalize(), height, girth, 0)
  for (let i = 0; i < 6; i++) { // buttress roots
    const a = (i / 6) * TAU + R(0.5), d = V(Math.cos(a), 0, Math.sin(a))
    wood.push(limb([V(0, 0.75, 0).addScaledVector(d, girth * 0.5), V(0, 0.32, 0).addScaledVector(d, girth * 1.6), V(0, 0.02, 0).addScaledVector(d, girth * R(4, 2.8)), V(0, -0.2, 0).addScaledVector(d, girth * 4.6)], [girth * 0.5, girth * 0.42, girth * 0.24, 0.02], 6))
  }
  return { wood: mergeGeometries(wood), tips }
}
const leafDabs = () => canvasTexture(256, 256, (c, w) => {
  for (let i = 0; i < 95; i++) {
    const a = R(TAU), r = Math.sqrt(R()) * w * 0.4, x = w / 2 + Math.cos(a) * r, y = w / 2 + Math.sin(a) * r
    c.save(); c.translate(x, y); c.rotate(a + R(1.4, -1.4))
    const v = 110 + R(145) * (1 - (y / w) * 0.45)
    c.fillStyle = `rgb(${v},${v},${v})`
    c.beginPath(); c.ellipse(0, 0, R(24, 11), R(9, 4), 0, 0, TAU); c.fill(); c.restore()
  }
})
function forest() {
  const group = new THREE.Group()
  const bark = paint(new THREE.MeshStandardMaterial({ color: '#2a2434', roughness: 0.95 }), { rim: 0.5, fade: 'all', extra: { key: 'bark', patch(s) {
    s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', `float bk=texture2D(uNoise,vec2(atan(vWorld.x,vWorld.z)*3.+vWorld.x,vWorld.y*.16).yx).g; diffuseColor.rgb*=.35+1.5*bk; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.03,.08,.08),smoothstep(.55,.75,texture2D(uNoise,vWorld.xy*.2+vWorld.z*.1).r)*.7);`)
  } } })
  const kinds = Array.from({ length: 4 }, (_, i) => growTree([7.5, 6, 8.5, 5][i], [0.42, 0.34, 0.5, 0.28][i]))
  const spots = []
  for (let i = 0; i < 46; i++) {
    const a = (i / 46) * TAU + R(0.1, -0.1), r = ARENA + 2.5 + (i % 3) * 4.2 + R(2)
    spots.push([Math.cos(a) * r, Math.sin(a) * r, i % 4, R(1.35, 0.85), R(TAU)])
  }
  for (const [x, z] of [[-13, -7], [12, -12], [15, 6], [-10, 12]]) spots.push([x, z, 3, R(0.95, 0.75), R(TAU)])
  for (const [x, z, n, s] of spots) blocks.push([x, z, [0.42, 0.34, 0.5, 0.28][n] * s * 1.3])
  const leaves = []
  kinds.forEach((k, n) => {
    const own = spots.filter((s) => s[2] === n), m = new THREE.InstancedMesh(k.wood, bark, own.length)
    own.forEach(([x, z, , s, a], i) => {
      o.position.set(x, 0, z); o.rotation.set(0, a, 0); o.scale.setScalar(s); o.updateMatrix(); m.setMatrixAt(i, o.matrix)
      if (n !== 3) for (const [p, d] of k.tips) for (let j = 0; j < (d === 1 ? 2 : 1); j++) {
        const q = p.clone().add(V(R(0.7, -0.7), R(0.5, -0.4), R(0.7, -0.7))).applyMatrix4(o.matrix)
        leaves.push([q, R(2.5, 1.4) * s, R(), n])
      }
    })
    m.castShadow = m.receiveShadow = true
    m.computeBoundingSphere()
    group.add(m)
  })
  const mat = paint(new THREE.MeshStandardMaterial({ map: leafDabs(), alphaTest: 0.5, side: THREE.DoubleSide, roughness: 1 }), { rim: 0, fade: 'all', extra: { key: 'leaf', patch(s) {
    s.vertexShader = 'uniform float uTime; varying float vTop;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vTop=normal.y; transformed.x+=sin(uTime*1.3+instanceMatrix[3].x*2.)*.04; transformed.y+=cos(uTime*1.1+instanceMatrix[3].z*2.)*.03;`)
    s.fragmentShader = 'varying float vTop;\n' + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      diffuseColor.rgb*=mix(vec3(.02,.03,.055),vec3(.11,.09,.2),texture2D(uNoise,vWorld.xz*.03).r)*(.5+1.3*smoothstep(2.,8.,vWorld.y));`)
  } } })
  const foliage = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), mat, leaves.length)
  leaves.forEach(([q, s, k], i) => { o.position.copy(q); o.rotation.set(R(0.9, -1.4), R(TAU), R(TAU)); o.scale.setScalar(s); o.updateMatrix(); foliage.setMatrixAt(i, o.matrix); foliage.setColorAt(i, new THREE.Color().setScalar(0.7 + 0.6 * k)) })
  foliage.computeBoundingSphere()
  group.add(foliage)
  return group
}

// ---------- stone: boulders, graves, a broken moon gate ----------
function chipped(g, amt, freq = 2.3) {
  const p = g.attributes.position, v = V()
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i)
    const cut = (a) => Math.round(a * 1.6) / 1.6, n = cut(Math.sin(v.x * freq * 1.7 + v.y * 3.1) * Math.sin(v.y * freq + v.z * 2.3 + 1) * 1.3) + 0.5 * Math.sin(v.z * freq * 3 + v.x * 4) + 0.16 * Math.sin(v.x * 17 + v.y * 23) * Math.sin(v.z * 19 + v.y * 11)
    p.setXYZ(i, v.x * (1 + n * amt), v.y * (1 + n * amt * 0.7), v.z * (1 + n * amt))
  }
  g.deleteAttribute('uv'); g.deleteAttribute('normal')
  g = mergeVertices(g, 1e-3)
  g.computeVertexNormals()
  return g
}
const blocks = []
function ruins() {
  const group = new THREE.Group()
  const rock = paint(new THREE.MeshStandardMaterial({ color: '#4c4f63', roughness: 0.9 }), { rim: 0.7, fade: true, extra: { key: 'rock', patch(s) {
    s.fragmentShader = s.fragmentShader.replace('void main() {', `float HR(vec3 p){ return texture2D(uNoise,p.xz*.33+p.y*.27).r*.11+texture2D(uNoise,p.xy*.3+p.z*.21).r*.11+texture2D(uNoise,vec2(p.x+p.z,p.y)*.8).a*.035; }
      void main() {`).replace('#include <color_fragment>', `float rk=texture2D(uNoise,vWorld.xz*.21+vWorld.y*.17).g, gr=texture2D(uNoise,vWorld.xy*.5+vWorld.z*.3).a;
      diffuseColor.rgb*=.4+.9*rk+.35*gr; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.02,.075,.07),smoothstep(.5,.7,texture2D(uNoise,vWorld.xz*.13+.4).r+.25*(1.-vWorld.y*.6)-.1)*.75);`)
      .replace('#include <normal_fragment_maps>', `{ vec3 g0=vec3(HR(vWorld+vec3(.03,0.,0.)),HR(vWorld+vec3(0.,.03,0.)),HR(vWorld+vec3(0.,0.,.03)))-HR(vWorld);
        vec3 nw=inverseTransformDirection(normal,viewMatrix); g0-=nw*dot(g0,nw); normal=normalize((viewMatrix*vec4(normalize(nw-g0*9.),0.)).xyz); }`)
  } } })
  const add = (g, x, y, z, s = 1, ry = 0, rx = 0, rz = 0) => { const m = new THREE.Mesh(g, rock); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); Array.isArray(s) ? m.scale.set(...s) : m.scale.setScalar(s); m.castShadow = m.receiveShadow = true; group.add(m); return m }
  const boulders = [0, 1, 2].map((i) => chipped(new THREE.IcosahedronGeometry(1, 9), 0.13 + i * 0.03, 1.6 + i * 0.7))
  for (let i = 0; i < 44; i++) {
    const inner = i < 12, a = R(TAU), r = inner ? R(19, 7) : ARENA + R(7, 0.5), s = inner ? R(0.75, 0.3) : R(1.9, 0.7)
    blocks.push([Math.cos(a) * r, Math.sin(a) * r, s * 0.95])
    add(boulders[i % 3], Math.cos(a) * r, s * 0.25, Math.sin(a) * r, [s * R(1.3, 0.8), s * R(1, 0.6), s], R(TAU))
  }
  const slab = chipped(new THREE.BoxGeometry(0.75, 1.5, 0.2, 12, 22, 4), 0.05, 3)
  for (let i = 0; i < 17; i++) { const a = R(TAU), r = R(21, 9); add(slab, Math.cos(a) * r, R(0.62, 0.3), Math.sin(a) * r, R(1.05, 0.65), R(0.8, -0.8), R(0.3, -0.3), R(0.35, -0.35)) }
  const drum = chipped(new THREE.CylinderGeometry(0.62, 0.68, 1, 28, 9), 0.035, 4)
  // shortcut: graves and fallen drums do not block, add them here if walking through them bothers players
  for (const [x, z, n] of [[-9.5, -13.5, 4], [9.5, -13.5, 2], [-15.5, 2, 1], [16.5, -3.5, 3], [7, 15.5, 1]]) {
    blocks.push([x, z, 0.7])
    for (let k = 0; k < n; k++) add(drum, x + R(0.05, -0.05), 0.45 + k * 0.96, z, 1, R(TAU))
    add(drum, x + R(2.2, 1.2), 0.45, z + R(1.4, -1.4), 0.95, R(TAU), 0, Math.PI / 2)
  }
  // The gate: a ring of carved blocks, its crown fallen, violet light still caught inside.
  const gate = new THREE.Group()
  const block = chipped(new THREE.BoxGeometry(1.35, 0.98, 1.1, 10, 8, 8), 0.045, 3)
  for (let i = 0; i < 22; i++) {
    const a = (i / 22) * TAU + Math.PI / 2
    if (i < 2 || i === 20 || i === 21) continue
    const m = add(block, 0, 0, 0); gate.add(m)
    m.position.set(Math.cos(a) * 3.7, 3.3 + Math.sin(a) * 3.7, 0); m.rotation.z = a
  }
  for (const [x, z, r] of [[-2.8, 2.4, 0.4], [1.8, 2.9, 1.2], [3.6, 1.6, 2.2]]) { const m = add(block, 0, 0, 0); gate.add(m); m.position.set(x, 0.35, z); m.rotation.set(0.2, r, 0.3) }
  const veil = new THREE.Mesh(new THREE.CircleGeometry(3.25, 48), new THREE.ShaderMaterial({
    uniforms: uniforms(), transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: 'varying vec2 v; void main(){ v=uv-.5; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: COMMON + `varying vec2 v; void main(){ float r=length(v)*2., a=atan(v.y,v.x); float n=texture2D(uNoise,vec2(a/6.283*2.+r*.8-uTime*.03,r*.7-uTime*.08)).g, m=texture2D(uNoise,v*1.4+uTime*.02).r;
      float k=smoothstep(.2,1.,r)*smoothstep(.35,.75,n)+.55*smoothstep(.5,.8,m)*(1.-r); vec3 c=mix(vec3(.12,.02,.3),vec3(.75,.25,1.3),k*k); gl_FragColor=vec4(c*k*1.5,k*.75)*smoothstep(1.,.93,r); gl_FragColor.rgb*=gl_FragColor.a; }`,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  }))
  veil.position.set(0, 3.3, 0); gate.add(veil)
  gate.position.set(0, 0, -ARENA - 1.5)
  group.add(gate)
  // None of it ever moves: one mesh instead of eighty, in the picture and in the shadow map.
  group.updateMatrixWorld(true)
  const stones = [], gone = []
  group.traverse((m) => { if (m.material === rock) { stones.push(m.geometry.clone().applyMatrix4(m.matrixWorld)); gone.push(m) } })
  gone.forEach((m) => m.removeFromParent())
  const all = new THREE.Mesh(mergeGeometries(stones), rock)
  all.castShadow = all.receiveShadow = true
  group.add(all)
  return group
}

// ---------- air: drifting ground mist, fireflies ----------
function mist() {
  const g = new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)), n = 26
  g.setAttribute('aS', new THREE.InstancedBufferAttribute(Float32Array.from({ length: n * 4 }, (_, i) => (i % 4 < 2 ? R(60) : R())), 4))
  g.instanceCount = n
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: uniforms(), transparent: true, depthWrite: false,
    vertexShader: COMMON + `attribute vec4 aS; varying vec2 v; varying float s; varying vec3 w; void main(){ v=uv; s=aS.z; vec2 c=mod(aS.xy+uTime*vec2(.35,.2)-uHero.xz+30.,60.)-30.+uHero.xz; float a=aS.w*6.283; vec2 p=mat2(cos(a),sin(a),-sin(a),cos(a))*position.xz*(15.+9.*aS.z); w=vec3(c.x+p.x,.35+aS.z*.9,c.y+p.y); gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`,
    fragmentShader: COMMON + `varying vec2 v; varying float s; varying vec3 w; void main(){ float r=length(v-.5)*2.; float n=texture2D(uNoise,w.xz*.035+uTime*.008+s).r, k=texture2D(uNoise,w.xz*.09-uTime*.012).r; float a=smoothstep(1.,.2,r)*smoothstep(.42,.85,n*.7+k*.4)*.27; vec3 c=mix(vec3(.03,.035,.075),vec3(.075,.1,.16),n)*(1.-.5*uEclipse)+fxLight(w,vec3(0.,1.,0.))*.06; gl_FragColor=vec4(c,a); }`,
  }))
  m.frustumCulled = false; m.renderOrder = 3
  return m
}
function motes() {
  const n = 170, g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(Array.from({ length: n * 3 }, () => R(40)), 3)); g.setAttribute('s', new THREE.Float32BufferAttribute(Array.from({ length: n }, () => R()), 1))
  const m = new THREE.Points(g, new THREE.ShaderMaterial({
    uniforms: uniforms({ uPx: { value: 1 } }), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: COMMON + `uniform float uPx; attribute float s; varying float k; varying float h; void main(){ vec3 p=position; p.xz=mod(p.xz+vec2(sin(uTime*.3+s*40.),cos(uTime*.23+s*30.))*1.6-uHero.xz+20.,40.)-20.+uHero.xz; p.y=.3+mod(p.y*.12+uTime*(.05+.12*s),4.5); k=.5+.5*sin(uTime*(1.+2.*s)+s*50.); h=s; vec4 q=viewMatrix*vec4(p,1.); gl_Position=projectionMatrix*q; gl_PointSize=uPx*(26.+40.*s)/-q.z; }`,
    fragmentShader: 'varying float k,h; void main(){ float r=length(gl_PointCoord-.5)*2.; vec3 c=h>.7?vec3(1.6,.5,.2):vec3(.45,.95,1.4); gl_FragColor=vec4(c*(smoothstep(1.,0.,r)*.25+smoothstep(.35,.1,r)*1.6)*k,1.); }',
  }))
  m.frustumCulled = false
  return m
}

export function createWorld(scene, renderer) {
  scene.background = new THREE.Color('#070812')
  scene.fog = new THREE.Fog('#090b1a', 24, 62)
  const moon = new THREE.DirectionalLight('#a9b8f0', 2.3)
  moon.castShadow = true
  moon.shadow.mapSize.setScalar(LITE ? 1024 : 2048)
  Object.assign(moon.shadow.camera, { left: -23, right: 23, top: 22, bottom: -20, near: 1, far: 70 })
  moon.shadow.bias = -0.0006; moon.shadow.normalBias = 0.035; moon.shadow.radius = 3
  const fill = new THREE.HemisphereLight('#46498c', '#23121f', 0.95)
  scene.add(moon, moon.target, fill)
  // Reflections for the armour: a cold sky, a violet horizon and two soft lamps.
  const env = new THREE.Scene(), dome = new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, vertexShader: 'varying vec3 d; void main(){ d=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: 'varying vec3 d; void main(){ vec3 n=normalize(d); vec3 c=mix(vec3(.02,.015,.035),vec3(.10,.15,.33),smoothstep(-.1,.9,n.y)); c+=vec3(.25,.12,.42)*exp(-pow(n.y*4.,2.)); c+=vec3(3.2,4.2,6.)*smoothstep(.9,.98,dot(n,normalize(vec3(-.45,.7,-.5)))); c+=vec3(1.8,.75,.3)*smoothstep(.9,.99,dot(n,normalize(vec3(.8,.15,.6)))); gl_FragColor=vec4(c,1.); }' }))
  env.add(dome)
  const pm = new THREE.PMREMGenerator(renderer)
  scene.environment = pm.fromScene(env, 0.03).texture
  scene.environmentIntensity = 0.75
  const turf = grass(LITE ? 6000 : 15000), points = motes()
  scene.add(ground(), turf, forest(), ruins(), mist(), points)
  return {
    moon, fill, turf, blocks: blocks.filter(([x, z, r]) => Math.hypot(x, z) - r < ARENA + 1),
    follow(p) {
      moon.target.position.set(p.x, 0, p.z)
      moon.position.copy(moon.target.position).addScaledVector(U.uMoon.value, 32)
      const e = U.uEclipse.value
      moon.intensity = 2.3 * (1 - e * 0.75); fill.intensity = 0.95 * (1 - e * 0.5)
      scene.environmentIntensity = 0.75 * (1 - e * 0.4)
    },
    pixel(h) { points.material.uniforms.uPx.value = h / 1080 },
  }
}
