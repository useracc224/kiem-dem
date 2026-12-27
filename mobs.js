import * as THREE from 'three'
import { U, LITE, ASSETS, paint, clamp, smooth } from './shared.js'
import { MAX_MOBS, HEAVY, FOES, BOOM, BOSS, GIANT } from './combat.js'

// Vertex animation: every frame of every clip sits in one half-float texture, so each kind of monster is one draw call.
// Some phones allow no texture wider than 4096, so a frame is folded over uRows rows of that width.
const WIDE = 4096
const VAT = /* glsl */`
uniform sampler2D uVat; uniform int uRows; uniform float uWaist; attribute vec4 iPos; attribute vec4 iAnim; attribute vec4 iFx; attribute vec4 iMore; varying vec4 vFx,vMore; varying vec3 vOwn; varying float vSide;
vec3 vat(float frame,int part){ int i=gl_VertexID*2+part; return texelFetch(uVat,ivec2(i%${WIDE},int(frame+.5)*uRows+i/${WIDE}),0).xyz; }
// iMore: lean in x and z (its length is the angle), how far the void holds it 0..1 (below zero: electric charge, below -1.5: burnt to ash, -3 by fire, -4 by purple), seconds since the body was cut in two.
vec3 tilt(vec3 p){ float a=length(iMore.xy); if(a<.001) return p; vec3 k=vec3(iMore.y,0.,-iMore.x)/a; return p*cos(a)+cross(k,p)*sin(a)+k*dot(k,p)*(1.-cos(a)); }
vec3 turn(vec3 p){ float c=cos(iAnim.w),s=sin(iAnim.w); return vec3(p.x*c+p.z*s,p.y,-p.x*s+p.z*c); }
`
const BEGIN = /* glsl */`
vOwn=mix(vat(iAnim.x,0),vat(iAnim.y,0),iAnim.z); vFx=iFx; vMore=iMore; vSide=step(0.,vOwn.y+vOwn.x*.4-uWaist);
vec3 own=vOwn; if(iMore.w>0.){ float t=iMore.w; vec2 r;
  if(vSide>.5){ float a=min(t*3.6,1.5); own.y-=uWaist+.15; own.xy=mat2(cos(a),-sin(a),sin(a),cos(a))*own.xy; own+=vec3(-1.5*min(t,.7),uWaist+.15+max(2.6*t-6.5*t*t,.03-uWaist),0.); }
  else { float a=min(t*t*3.,1.45); own.yz=mat2(cos(a),-sin(a),sin(a),cos(a))*own.yz; } }
if(iMore.z<-1.5) own.x+=sin(uTime*95.+own.y*23.)*.035; vec3 transformed=tilt(turn(own))*iPos.w+iPos.xyz; transformed.xz+=vec2(sin(uTime*60.+iFx.z*40.),cos(uTime*53.+iFx.z*30.))*iFx.x*.05;`
const DISSOLVE = /* glsl */`
if(vMore.w>0. && vSide>.02 && vSide<.98) discard;
float gone=vFx.y; float dn=texture2D(uNoise,vec2(vOwn.x*.5+vFx.z,vOwn.y*.45+vOwn.z*.4)).r*.8+texture2D(uNoise,vOwn.xy*1.3+vFx.z).a*.2; if(gone>.001 && dn<gone*1.15-.06) discard;`

// Anything right against the lens melts away, so a close camera never ends up inside a ghoul.
const NEAR = ' { float lens=1./gl_FragCoord.w, grain=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))); if(smoothstep(2.4,3.8,lens)<grain) discard; }\n'

// waist: where a body is cut in two; hot: how its own light changes while it winds up.
const LOOK = { ghoul: { waist: 0.95, hot: [3.5, 0.35, 0.12] }, hound: { waist: 0.74, hot: [3, 0.6, 0.3] }, shaman: { waist: 1.05, hot: [1.6, 3, 1.6] }, bloat: { waist: 0.7, hot: [4, 3, 2] }, guard: { waist: 1.05, hot: [4, 0.8, 0.3] }, general: { waist: 1.05, hot: [6, 2.4, 1.1] }, giant: { waist: 1.05, hot: [2.6, 1.6, 1] } }

// The online version packs its tables (thu/dang.py): places in 16 bits between lo and hi, normals in 8.
function unpack(buf, at, { frames, verts, lo, hi }, out, line) {
  const n = frames * verts, half = THREE.DataUtils.toHalfFloat, one = half(1)
  const spot = new Uint16Array(buf, at, n * 3), normal = new Uint8Array(buf, at + n * 6, n * 3)
  const S = lo.map((l, k) => Uint16Array.from({ length: 65536 }, (_, i) => half(l + (hi[k] - l) * i / 65535))), N = Uint16Array.from({ length: 256 }, (_, i) => half((i << 24 >> 24) / 127))
  for (let i = 0, a = 0; i < n; i++, a += 3) { const o = Math.floor(i / verts) * line + (i % verts) * 8; for (let k = 0; k < 3; k++) { out[o + k] = S[k][spot[a + k]]; out[o + 4 + k] = N[normal[a + k]] } out[o + 3] = out[o + 7] = one }
}

export async function loadMobs(scene) {
  const read = async (file) => {
    const buf = await (await fetch(file)).arrayBuffer(), size = new Uint32Array(buf, 0, 1)[0], head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, size)))
    let at = 4 + size
    const uv = new Float32Array(buf, at, head.verts * 2); at += uv.byteLength
    const index = new Uint32Array(buf, at, head.indices); at += index.byteLength
    const rows = Math.ceil(head.verts * 2 / WIDE), line = rows * WIDE * 4, table = new Uint16Array(line * head.frames)
    if (head.lo) unpack(buf, at, head, table, line); else for (let f = 0, n = head.verts * 8; f < head.frames; f++) table.set(new Uint16Array(buf, at + f * n * 2, n), f * line)
    const vat = new THREE.DataTexture(table, WIDE, rows * head.frames, THREE.RGBAFormat, THREE.HalfFloatType)
    vat.needsUpdate = true
    for (let i = 1; i < uv.length; i += 2) uv[i] = 1 - uv[i] // Blender's UVs start at the bottom
    const geo = new THREE.InstancedBufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(head.verts * 3), 3))
    geo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(head.verts * 3), 3))
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); geo.setIndex(new THREE.BufferAttribute(index, 1))
    return { geo, vat: { value: vat }, rows: { value: rows }, clips: head.clips, verts: head.verts, line }
  }
  const tex = async (kind, n, srgb) => { const t = await new THREE.TextureLoader().loadAsync(`${ASSETS}${kind}_${n}.webp`); t.flipY = false; t.anisotropy = 4; t.wrapS = t.wrapT = THREE.RepeatWrapping; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t }
  const inst = (n, size = MAX_MOBS) => new THREE.InstancedBufferAttribute(new Float32Array(size * n), n).setUsage(THREE.DynamicDrawUsage)
  // One kind: its textures, and one mesh per file, all fed by the same per-body numbers.
  const herd = async (kind, files) => {
  const [map, normalMap, orm, emissiveMap, ...bodies] = await Promise.all([tex(kind, 'color', true), tex(kind, 'normal'), tex(kind, 'orm'), tex(kind, 'glow', true), ...files.map((f) => read(`${ASSETS}${f}.bin`))])
  const size = kind === 'ghoul' ? MAX_MOBS : !FOES[kind] || FOES[kind].boss ? 2 : 48, iPos = inst(4, size), iAnim = inst(4, size), iFx = inst(4, size), iMore = inst(4, size), own = { uWaist: { value: LOOK[kind].waist }, uHot: { value: new THREE.Color(...LOOK[kind].hot) } }
  const meshes = bodies.map(({ geo, vat: vatU, rows: uRows }) => {
  geo.setAttribute('iPos', iPos); geo.setAttribute('iAnim', iAnim); geo.setAttribute('iFx', iFx); geo.setAttribute('iMore', iMore)
  const mat = paint(new THREE.MeshStandardMaterial({ map, normalMap, roughnessMap: orm, metalnessMap: orm, emissiveMap, emissive: '#ffffff', emissiveIntensity: 3, roughness: 1, metalness: 1, side: THREE.DoubleSide }), {
    rim: 1.7,
    extra: { key: 'horde', patch(s) {
      Object.assign(s.uniforms, own, { uVat: vatU, uRows })
      s.vertexShader = 'uniform float uTime;\n' + VAT + s.vertexShader.replace('#include <beginnormal_vertex>', 'vec3 objectNormal=tilt(turn(normalize(mix(vat(iAnim.x,1),vat(iAnim.y,1),iAnim.z)+vec3(0.,1e-4,0.))));').replace('#include <begin_vertex>', BEGIN)
      s.fragmentShader = 'uniform float uWaist; uniform vec3 uHot; varying vec4 vFx,vMore; varying vec3 vOwn; varying float vSide;\n' + s.fragmentShader
        .replace('#include <map_fragment>', '#include <map_fragment>\n if(!gl_FrontFacing && vMore.w<=0.) discard;\n' + NEAR + DISSOLVE + ' diffuseColor.rgb*=mix(vec3(.62,.6,.7),vec3(1.,.72,.68),vFx.z);')
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance*=mix(vec3(1.),uHot,vFx.w)*(1.-gone)*(1.-.8*max(0.,vMore.z));')
    }, frag: `outgoingLight=mix(outgoingLight,vMore.z<-.01?vec3(.07,.025,.17):vec3(.8,.6,.56),vFx.x*vFx.x*(vMore.z<-.01?.85:.6));
      outgoingLight+=vec3(3.4,.9,.18)*(1.-smoothstep(0.,.1,dn-(gone*1.15-.06)))*step(.001,gone);
      outgoingLight+=vec3(.5,.1,.9)*smoothstep(.55,.0,vWorld.y)*smoothstep(-.01,-.4,vFx.y);
      if(vMore.z>.001){ float f=1.-abs(dot(wn,normalize(cameraPosition-vWorld))), l=dot(outgoingLight,vec3(.3,.5,.2)), k=texture2D(uNoise,vOwn.xy*.9+vFx.z).g; vec3 ice=mix(vec3(.05,.2,.6),vec3(.5,.95,1.35),clamp(l*1.6+k*.45,0.,1.))+vec3(.6,.9,1.2)*f*f*.8; outgoingLight=mix(outgoingLight,ice,vMore.z*.9); }
      if(vMore.z<-.01){ float z=floor(uTime*18.)*.37+vFx.z*9., vein=abs(texture2D(uNoise,vOwn.xy*vec2(.55,.4)+vOwn.z*.3+z).r-.5), line=smoothstep(.035,.004,vein); if(vMore.z<-1.5){ float crack=smoothstep(.05,.005,abs(texture2D(uNoise,vOwn.xy*1.1+vOwn.z).r-.5)); outgoingLight=vec3(.012,.01,.016)+outgoingLight*.05+(vMore.z<-3.5?vec3(1.1,.25,2.1):vMore.z<-2.5?vec3(2.,.5,.06):vec3(1.9,1.15,.3))*crack*(1.2-gone)+(vMore.z<-3.5?vec3(.5,.35,1.5):vMore.z<-2.5?vec3(1.2,.25,.03):vec3(1.6,1.5,1.3))*line*(1.-gone); } else { float f=1.-abs(dot(wn,normalize(cameraPosition-vWorld))); outgoingLight+=(vec3(1.7,1.25,.45)*line+vec3(.5,.22,1.1)*f*f*.5)*min(1.,-vMore.z*1.3+.2); } }
      if(vMore.w>0.){ float hot=exp(-vMore.w*2.2), edge=smoothstep(.09,.0,abs(vOwn.y+vOwn.x*.4-uWaist)); outgoingLight=gl_FrontFacing?outgoingLight+vec3(2.2,.5,.12)*edge*hot:vec3(.1,.004,.008)+vec3(1.5,.32,.06)*hot*edge; }` },
  })
  const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking })
  depth.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U, own, { uVat: vatU, uRows })
    s.vertexShader = 'uniform float uTime;\n' + VAT + s.vertexShader.replace('#include <begin_vertex>', BEGIN)
    s.fragmentShader = 'varying vec4 vFx,vMore; varying vec3 vOwn; varying float vSide; uniform sampler2D uNoise;\n' + s.fragmentShader.replace('#include <map_fragment>', DISSOLVE)
  }
  const mesh = new THREE.Mesh(geo, mat)
  mesh.customDepthMaterial = depth; mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false
  scene.add(mesh)
  return mesh
  })
  return { meshes, clips: bodies[0].clips, body: bodies[0], n: 0, size, iPos, iAnim, iFx, iMore }
  }
  // Ghouls have two meshes: the light one serves the usual camera, the full one appears when the player zooms in.
  const kinds = [...Object.keys(FOES), 'giant'], herds = Object.fromEntries(await Promise.all(kinds.map(async (k) => [k, await herd(k, k === 'ghoul' ? (LITE ? ['ghoul_far'] : ['ghoul', 'ghoul_far']) : [k])])))
  const [full, light = full] = herds.ghoul.meshes
  // Thin health bars, only over wounded ones.
  const bg = new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(1, 1)), iBar = inst(4), iHp = inst(2)
  bg.setAttribute('iBar', iBar); bg.setAttribute('iHp', iHp)
  const bars = new THREE.Mesh(bg, new THREE.ShaderMaterial({
    transparent: true, depthTest: false, depthWrite: false,
    vertexShader: 'attribute vec4 iBar; attribute vec2 iHp; varying vec2 v; varying vec2 h; void main(){ v=uv; h=iHp; vec4 p=viewMatrix*vec4(iBar.xyz,1.); p.xy+=position.xy*vec2(iBar.w,.075+.02*iBar.w)*clamp(-p.z/15.,1.,1.5); gl_Position=projectionMatrix*p; }',
    fragmentShader: 'varying vec2 v,h; void main(){ float e=step(.06,v.x)*step(v.x,.94)*step(.24,v.y)*step(v.y,.76); float x=(v.x-.06)/.88; vec3 c=x<h.x?mix(vec3(.55,.015,.03),vec3(1.1,.12,.1),v.y):x<h.y?vec3(1.2,.8,.5):vec3(.03,.01,.02); gl_FragColor=vec4(mix(vec3(.01,.008,.015),c,e),.88); }',
  }))
  bars.frustumCulled = false; bars.renderOrder = 8
  scene.add(bars)
  // The drum follows the giant's head: the vertex nearest to where that is in the first frame is read back from the table.
  const { vat: { value: table }, verts, line } = herds.giant.body, read3 = (frame, i) => [0, 1, 2].map((k) => THREE.DataUtils.fromHalfFloat(table.image.data[frame * line + i * 8 + k])), head = [0, 4, 0]
  let skull = 0
  for (let i = 0, low = 9; i < verts; i++) { const [x, y, z] = read3(0, i), d = Math.hypot(x, y - 1.93, z - 0.12); if (d < low) { low = d; skull = i } }
  const lagging = new WeakMap(), poses = new WeakMap()
  return {
    full, light, head,
    update(g, dt, distance = 99) {
      let b = 0
      for (const k of kinds) herds[k].n = 0
      for (const m of g.mobs) {
        // Altars and doors are drawn by props.js; here they only get their bar.
        if (m.prop) { if (m.kind !== 'jar' && m.state === 'stand') { const h = m.hp / m.max, l = Math.max(h, (lagging.get(m) ?? 1) - dt * 0.8); lagging.set(m, l); iBar.setXYZW(b, m.x, m.tall + 0.9, m.z, 2.4); iHp.setXY(b, h, l); b++ } continue }
        const H = herds[m.kind], C = H.clips, { iPos, iAnim, iFx, iMore } = H, n = H.n
        if (n >= H.size || m.gone) continue
        let c = C.run, k = 0, y = m.y, cut = 0, lx = 0, lz = 0, gone = 0, charge = 0, swell = 1, yaw = m.a, px = m.x, pz = m.z
        if (m.boss) {
          // The general plays the clip of whatever he is doing; without his shield the kiln fire shows in every crack.
          charge = m.bare ? 0.36 + 0.1 * Math.sin(g.t * 5) : 0
          if (m.state === 'rise') { const u = clamp(m.t / BOSS.rise); k = 0.1; y = -2.4 * m.scale * (1 - u) ** 2; gone = -(1 - u) }
          else if (m.state === 'die') { c = C.die; k = m.t / c.seconds; gone = clamp((m.t - 2.7) / 1.5); charge *= 1 - clamp(m.t / 2.5) }
          else if (m.act) {
            const next = BOSS[m.act].hits[m.hit]
            c = C[m.act]; k = m.at / c.seconds
            if (next) charge = Math.max(charge, smooth(next[0] - 0.7, next[0], m.at))
            if (m.act === 'pounce') y += 2.6 * Math.sin(Math.PI * clamp((m.at - 0.5) / 0.65))
            if (m.act === 'whirl') { const u = clamp((m.at - 0.7) / 1.55); yaw += Math.PI * 6 * (u < 0.15 ? u * u / 0.3 : u - 0.075) / 0.925 }
            if (m.act === 'break' && m.at > 0.2 && m.at < 3) charge = 0.9 * (1 - smooth(0.2, 2.4, m.at)) + 0.2
          } else { c = m.bare ? C.run2 : C.run; k = (m.gait = (m.gait ?? 0) + dt / c.seconds) }
        }
        else if (m.state === 'attack') { const t = m.t / (m.big ? HEAVY : 1); c = C.attack; k = t / c.seconds; charge = smooth(0.05, 0.4, t) * (1 - smooth(0.46, 0.6, t))
          if (m.kind === 'bloat') { const u = clamp(t / FOES.bloat.windup); charge = u * (0.55 + 0.45 * Math.sin(u * u * 40)); swell = 1 + 0.2 * u * u + 0.03 * Math.sin(u * u * 40) }
          if (m.kind === 'hound' && m.leap) y += 0.55 * Math.sin(Math.PI * clamp((t - 0.36) / 0.3)) }
        else if (m.state === 'die') {
          gone = clamp((m.t - 0.35) / 1.0)
          if (m.fuse) { charge = clamp(m.t / BOOM.fuse); swell = 1 + 0.3 * charge; gone = 0 }
          const held = poses.get(m)
          if (m.how === 'fall' || !held) { c = C.die; k = m.t / c.seconds } else {
            [c, k] = held
            if (m.how === 'sunk') { const u = clamp(m.t / 0.34); swell = Math.max(0.001, 1 - u * u); y += 1.2 * u; yaw += u * u * 9; if (m.to) { px += (m.to[0] - m.x) * u * u; pz += (m.to[1] - m.z) * u * u } }
            else if (m.how === 'ash') gone = clamp((m.t - 0.2) / 0.6)
            else if (m.how === 'split') { cut = Math.max(0.001, m.t); gone = clamp((m.t - 0.6) / 0.7) }
            else { const a = Math.min(Math.PI / 2, m.t * 4.5), l = m.fall ??= Math.atan2(m.kx, m.kz); lx = Math.sin(l) * a; lz = Math.cos(l) * a }
          }
        }
        else if (m.state === 'rise') { const u = clamp(m.t / 0.8); c = C.attack; k = 0.42 * u; y = -2.1 * m.scale * (1 - u) ** 2; gone = -(1 - u) }
        else k = (g.t * (0.95 + m.seed * 0.3) + m.seed * 7) / c.seconds
        if (m.state !== 'die' && !(m.boss && m.state === 'rise')) {
          // Struck or frozen bodies hold the pose they were caught in and lean away from the blow.
          if ((m.stun > 0 || m.still > 0) && poses.has(m)) { [c, k] = poses.get(m); charge = 0 } else if (m.state !== 'rise') poses.set(m, [c, k])
          const v = Math.hypot(m.kx, m.kz), a = v > 0.3 ? Math.min(0.75, v * 0.085) / v : 0
          lx = m.kx * a; lz = m.kz * a
          if (m.broken > 0) { lx += Math.sin(g.t * 9 + m.seed * 9) * 0.13; lz += Math.cos(g.t * 7) * 0.16 }
        }
        const last = c.frames - (c.loop ? 0 : 1), f = c.loop ? (k % 1) * last : clamp(k) * last, a = Math.min(Math.floor(f), c.frames - 1), z = c.loop ? (a + 1) % c.frames : Math.min(a + 1, c.frames - 1)
        iPos.setXYZW(n, px, y, pz, m.scale * swell); iAnim.setXYZW(n, c.start + a, c.start + z, f - a, yaw); iFx.setXYZW(n, m.flash, gone, m.seed, charge)
        iMore.setXYZW(n, lx, lz, m.how === 'ash' ? [-2, -3, -4][m.tone] : m.still > 0 || (g.void && m.stun > 0) ? 0.42 : 0, cut)
        H.n++
        const hp = Math.max(0, m.hp / m.max)
        if (hp < 1 && m.state !== 'die' && !m.boss) { const l = Math.max(hp, (lagging.get(m) ?? 1) - dt * 0.8); lagging.set(m, l); iBar.setXYZW(b, m.x, FOES[m.kind].tall * m.scale + 0.12 + m.y, m.z, m.big ? 1.5 : 0.78); iHp.setXY(b, hp, l); b++ }
      }
      const B = g.beast
      if (B) {
        const H = herds.giant, C = H.clips, S = GIANT.size; let c = B.pace > 0.5 ? C.run : C.stand, k, y = B.y, gone = 0
        if (B.act) { c = C[B.act]; k = B.at / c.seconds; if (B.act === 'rise') { const u = clamp(B.at / 0.62); y = -2.3 * S * (1 - u) ** 2; gone = 0.95 * (1 - u) } if (B.act === 'out') { gone = smooth(0.25, 1, B.at); y = -0.5 * B.at * B.at } } else k = (B.gait = (B.gait ?? 0) + dt / c.seconds * (B.pace > 0.5 ? B.pace / 8.5 : 1))
        const last = c.frames - (c.loop ? 0 : 1), f = c.loop ? (k % 1) * last : clamp(k) * last, a = Math.min(Math.floor(f), c.frames - 1), z = c.loop ? (a + 1) % c.frames : Math.min(a + 1, c.frames - 1), swing = B.act && GIANT[B.act].hits ? 0.5 : 0
        B.flash = Math.max(0, (B.flash ?? 0) - dt * 3)
        H.iPos.setXYZW(0, B.x, y, B.z, S); H.iAnim.setXYZW(0, c.start + a, c.start + z, f - a, B.a); H.iFx.setXYZW(0, B.flash, gone, 0.3, clamp(0.2 * B.turns + swing)); H.iMore.setXYZW(0, 0, 0, 0, 0); H.n = 1
        const h0 = read3(c.start + a, skull), h1 = read3(c.start + z, skull), [hx, hy, hz] = h0.map((v, i) => (v + (h1[i] - v) * (f - a)) * S), s = Math.sin(B.a), q = Math.cos(B.a)
        head[0] = B.x + hx * q + hz * s; head[1] = y + hy; head[2] = B.z - hx * s + hz * q
      }
      for (const k of kinds) { const H = herds[k]; for (const o of H.meshes) { o.geometry.instanceCount = H.n; o.visible = H.n > 0 } for (const a of [H.iPos, H.iAnim, H.iFx, H.iMore]) a.needsUpdate = true }
      bg.instanceCount = b; iBar.needsUpdate = iHp.needsUpdate = true
      if (full !== light) { full.visible &&= distance < 11; light.visible &&= !full.visible } bars.visible = b > 0
    },
  }
}
