// What the swordsman of the dark leaves in the air and on the ground: blades of lacquer that come up or fall, the ray,
// the column, and the black sun that lies under him by night and at the end swallows the field.
import * as THREE from 'three'
import { U, COMMON, uniforms, clamp, smooth, rand, TAU } from './shared.js'
import { RAY, RAIN, PILLAR, THORNS, ARENA } from './combat.js'

const PAINTED = { transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }
// Mother-of-pearl: sea green that turns to rose as the light moves over it.
export const PEARL = [0.2, 0.86, 0.76], ROSE = [0.95, 0.32, 0.64], INK = [0.012, 0.016, 0.02]
const SHEEN = /* glsl */`
#define T(p) textureLod(uNoise,p,0.)
vec3 pearl(float x){ return mix(vec3(.18,1.05,.9),vec3(1.15,.42,.8),smoothstep(.35,.75,.5+.5*sin(x*6.2832))); }`
const BLADES = 220

// One long splinter with six faces, foot at the origin. rise: comes up out of the ground; otherwise it falls and stays stuck.
function blades() {
  const base = new THREE.CylinderGeometry(0, 1, 1, 6, 4).translate(0, 0.5, 0).toNonIndexed(); base.computeVertexNormals()
  const geo = new THREE.InstancedBufferGeometry().copy(base), A = {}
  for (const n of ['iA', 'iB']) geo.setAttribute(n, A[n] = new THREE.InstancedBufferAttribute(new Float32Array(BLADES * 4).fill(-99), 4).setUsage(THREE.DynamicDrawUsage))
  geo.instanceCount = BLADES
  const mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({
    ...PAINTED, depthWrite: true, uniforms: uniforms(),
    // iA: place, birth, seed; iB: lean x, lean z, length (below 0: it falls), life.
    vertexShader: COMMON + /* glsl */`attribute vec4 iA,iB; varying vec3 n,w; varying float h,k,seed;
      void main(){ float t=uTime-iA.z, life=iB.w; k=t/life; seed=iA.w; h=position.y; if(k<0.||k>=1.){ gl_Position=vec4(2.,2.,2.,1.); return; }
        float len=abs(iB.z), up=1.; vec3 p=position; float wide=len*(iB.z>0.?.075:.05)*(.7+.6*fract(seed*7.3)); p.xz*=wide; vec3 N=normalize(vec3(normal.x,.12,normal.z)); float y=0.;
        if(iB.z>0.){ up=min(1.,t/.07); up=1.-pow(1.-up,3.); up*=1.+.12*exp(-t*9.)*sin(t*40.); p.y*=len*up; }
        else { float q=position.y; p.y=len*(1.-q); float w2=q<.2?.014:q<.3?.062:.046*(1.-smoothstep(.7,1.,q)); p.xz=normalize(position.xz+1e-5)*len*w2*vec2(1.35,.4); y=max(0.,(${RAIN.fall.toFixed(2)}-t))*34.-len*.18; }
        p.xz+=iB.xy*(iB.z>0.?p.y:-(p.y+y)*.35); w=vec3(iA.x,y,iA.y)+p; n=N; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`,
    fragmentShader: COMMON + SHEEN + /* glsl */`varying vec3 n,w; varying float h,k,seed;
      void main(){ float g=T(vec2(w.x*.9+seed,w.y*.6)).b, gone=smoothstep(.72,1.,k); if(g<gone*1.1-.02) discard; vec3 e=normalize(cameraPosition-w), N=normalize(n); float f=1.-abs(dot(N,e)), l=max(0.,dot(N,uMoon)), chip=smoothstep(.6,.72,T(w.xy*.5+w.z*.4+seed).a);
        vec3 p=pearl(w.y*.22+seed+f*.5); vec3 c=vec3(.012,.014,.018)+vec3(.05,.055,.07)*l+p*pow(f,2.4)*.8+p*chip*(.1+.5*l)+p*exp(-k*14.)*.55+fxLight(w,N)*.05; c+=p*smoothstep(.12,.0,g-(gone*1.1-.02))*step(.001,gone)*1.4; gl_FragColor=vec4(c,1.); }`,
  }))
  mesh.frustumCulled = false; mesh.renderOrder = 3
  let next = 0
  return { mesh, put(x, z, len, life, lean = 0.35, delay = 0, a = rand(TAU)) { const i = next++ % BLADES; A.iA.array.set([x, z, U.uTime.value + delay, Math.random()], i * 4); A.iB.array.set([Math.sin(a) * lean, Math.cos(a) * lean, len, life], i * 4); A.iA.needsUpdate = A.iB.needsUpdate = true }, clear() { A.iA.array.fill(-99); A.iB.array.fill(-99); A.iA.needsUpdate = A.iB.needsUpdate = true } }
}

// The ray, seen from above: nothing in the middle, light along both edges. x across, y along, 0..1.
const beam = () => new THREE.Mesh(new THREE.PlaneGeometry(1, 1, 1, 24).translate(0, 0.5, 0).rotateX(Math.PI / 2), new THREE.ShaderMaterial({
  ...PAINTED, uniforms: uniforms({ uAge: { value: 1 }, uK: { value: 0 }, uLine: { value: 0 } }),
  vertexShader: 'varying vec2 v; void main(){ v=uv; v.y=position.z; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: COMMON + SHEEN + /* glsl */`uniform float uAge,uK,uLine; varying vec2 v;
    void main(){ float x=abs(v.x-.5)*2., y=v.y*${RAY.length.toFixed(1)}; vec3 p=pearl(y*.07-uTime*1.3+uK*.2);
      if(uLine>0.){ float d=smoothstep(.09,.0,abs(x-.92))*(.35+.65*step(.45,fract(y*.55-uTime*2.2)))+.05*uK; float a=d*uLine*smoothstep(1.,.75,v.y)*smoothstep(.0,.06,v.y); if(a<.004) discard; gl_FragColor=vec4(p*a*.55,a*.2); return; }
      float n=T(vec2(y*.05-uTime*2.6,v.x*.6)).g, m=T(vec2(y*.16-uTime*4.,v.x*1.4)).r, open=smoothstep(0.,.06,uAge)*pow(1.-uAge,.75); if(v.y>uAge*16.) discard;
      float W=open*(.62+.12*m)*mix(.8,1.,smoothstep(0.,.05,v.y))*smoothstep(1.02,.9,v.y), e=x-W; float core=smoothstep(.03,-.03,e), rim=exp(-abs(e)*mix(16.,9.,uK)), wisp=smoothstep(.45,.8,n)*smoothstep(1.,.3,x)*step(0.,e)*open;
      vec3 c=p*rim*1.7*open+vec3(1.2,1.3,1.25)*exp(-abs(e)*60.)*open+p*wisp*.6; c+=p*core*smoothstep(.62,.85,n)*.35; float a=max(core*.96*step(.02,open),rim*.35*open); if(max(a,max(c.r,c.g))<.005) discard; gl_FragColor=vec4(min(c,vec3(2.2)),a); }`,
}))

// A black disc with a burning rim, lying on the ground. uR: its radius in metres; the sheet is a little larger.
const sun = () => new THREE.Mesh(new THREE.CircleGeometry(1, 96).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
  ...PAINTED, polygonOffset: true, polygonOffsetFactor: -4, uniforms: uniforms({ uOn: { value: 0 }, uR: { value: 5 }, uFar: { value: 9 }, uDeep: { value: 0.9 } }),
  vertexShader: 'varying vec2 v; varying vec3 w; void main(){ v=position.xz; vec4 p=modelMatrix*vec4(position,1.); w=p.xyz; gl_Position=projectionMatrix*viewMatrix*p; }',
  fragmentShader: COMMON + SHEEN + /* glsl */`uniform float uOn,uR,uFar,uDeep; varying vec2 v; varying vec3 w;
    void main(){ float r=length(v)*uFar, a=atan(v.y,v.x+1e-5)/6.2832, e=r-uR; float f=T(vec2(a*3.,e*.09-uTime*.16)).g, g=T(vec2(a*7.+.3,e*.2-uTime*.3)).r, ray=pow(T(vec2(a*4.+uTime*.012,.37)).g,2.);
      float reach=max(.4,uFar-uR), out1=step(0.,e)*smoothstep(1.,.2,e/reach); vec3 p=pearl(a*2.+f*.4+uTime*.05); float ep=max(e,0.), corona=out1*(exp(-ep*2.6)*(.12+.8*f*g*2.)+ray*exp(-ep*.7)*.45), rim=exp(-abs(e)*15.);
      // Under his feet it is water: rings that run outward and small lights far below.
      float wave=smoothstep(.93,1.,sin(r*3.1-uTime*3.+f*3.))*.1, star=smoothstep(.78,.9,T(w.xz*.21+.3).a)*(.25+.35*T(w.xz*.05+uTime*.02).r); float in1=smoothstep(.06,-.06,e);
      vec3 c=p*corona*.55+(p*.55+vec3(.4))*rim*.8+p*(wave+star*.5)*in1*uDeep; c*=uOn; float al=uOn*max(in1*uDeep,corona*.35); if(max(al,max(c.r,c.g))<.005) discard; gl_FragColor=vec4(min(c,vec3(2.)),al); }`,
}))

// The same sun as a wall that comes at you: only its rim is seen.
const wall = () => new THREE.Mesh(new THREE.SphereGeometry(1, 56, 20, 0, TAU, 0, Math.PI / 2), new THREE.ShaderMaterial({
  ...PAINTED, uniforms: uniforms({ uOn: { value: 0 } }),
  vertexShader: 'varying vec3 n,e,o; void main(){ o=position; vec4 p=modelViewMatrix*vec4(position,1.); n=normalize(normalMatrix*normal); e=normalize(-p.xyz); gl_Position=projectionMatrix*p; }',
  fragmentShader: COMMON + SHEEN + /* glsl */`uniform float uOn; varying vec3 n,e,o;
    void main(){ float f=1.-abs(dot(normalize(n),normalize(e))), a=atan(o.x,o.z+1e-5)/6.2832, g=T(vec2(a*3.,o.y*.6-uTime*.7)).g; vec3 p=pearl(a*3.+o.y+uTime*.2); float r=pow(f,4.)*(.5+.9*g); gl_FragColor=vec4((p*r*1.3+vec3(1.)*pow(f,14.)*.6)*uOn,uOn*(.12+.62*smoothstep(1.,.2,f))); }`,
}))

// The column over the drawn-in crowd: black inside, pearl at the edges.
const column = () => new THREE.Mesh(new THREE.CylinderGeometry(0.62, 1.1, 1, 40, 1, true).translate(0, 0.5, 0), new THREE.ShaderMaterial({
  ...PAINTED, uniforms: uniforms({ uAge: { value: 1 } }),
  vertexShader: 'varying vec3 n,e; varying vec2 v; void main(){ v=uv; vec4 p=modelViewMatrix*vec4(position,1.); n=normalize(normalMatrix*normal); e=normalize(-p.xyz); gl_Position=projectionMatrix*p; }',
  fragmentShader: COMMON + SHEEN + /* glsl */`uniform float uAge; varying vec3 n,e; varying vec2 v;
    void main(){ float f=1.-abs(dot(normalize(n),normalize(e))), g=T(vec2(v.x*3.,v.y*.5-uTime*1.9)).g, m=T(vec2(v.x*6.,v.y*1.1-uTime*3.1)).r, top=smoothstep(1.,.35,v.y+.25*(g-.5)); if(g*.6+m*.4<uAge*1.05-.12) discard; vec3 p=pearl(v.x*2.+v.y*.7-uTime*.8);
      float line=smoothstep(.58,.8,g); vec3 c=p*(pow(f,2.6)*.65+line*.3)+vec3(.7)*pow(f,12.); float a=(.72+.2*(1.-f))*top; gl_FragColor=vec4(min(c,vec3(1.8))*top*(1.-uAge*.6),a*(1.-uAge*.5)); }`,
}))

export function createShade(scene) {
  const B = blades(), shot = beam(), sight = beam(), night = sun(), end = sun(), shell = wall(), shaft = column()
  shot.position.y = 1.05; sight.position.y = 0.09; night.position.y = 0.06; end.position.y = 0.075; shot.renderOrder = 7; shell.renderOrder = shaft.renderOrder = 6; night.renderOrder = 1; end.renderOrder = 2
  sight.material.polygonOffset = true; sight.material.polygonOffsetFactor = -4
  const all = [shot, sight, night, end, shell, shaft]
  for (const m of all) { m.visible = false; m.frustumCulled = false }
  scene.add(B.mesh, ...all)
  let shotT = 9, dark = 0, line = 0, endT = 9, shaftT = 9, last = null
  return {
    meshes: all,
    clear() { B.clear(); shotT = endT = shaftT = 9; dark = line = 0; last = null; for (const m of all) m.visible = false },
    // A thicket: tall in the middle, leaning outward.
    thicket(x, z, r, life) { for (let i = 0; i < 54; i++) { const a = i * 2.4 + rand(0.5), d = r * Math.sqrt((i + 0.5) / 54); B.put(x + Math.sin(a) * d, z + Math.cos(a) * d, rand(3.6, 2) * (1.15 - 0.6 * d / r), life * rand(1.05, 0.95), rand(0.4, 0.1), d / r * 0.12 + rand(0.03), a) } },
    fall(x, z) { B.put(x, z, -rand(2.7, 2), RAIN.fall + rand(1.1, 0.7), 0.3, 0, 0.5) },
    ray(x, z, a, w, k) { shot.position.x = x + Math.sin(a) * 0.7; shot.position.z = z + Math.cos(a) * 0.7; shot.rotation.y = a; shot.scale.set(w * 3.4, 1, RAY.length); shot.material.uniforms.uK.value = k; shotT = 0 },
    column(x, z) { shaft.position.set(x, 0, z); shaftT = 0 },
    update(dt, g, fx) {
      const p = g.player, own = p.who === 'shade', often = (k) => Math.random() < dt * k
      shotT += dt; const life = 0.42 + 0.2 * shot.material.uniforms.uK.value; shot.visible = shotT < life; shot.material.uniforms.uAge.value = clamp(shotT / life)
      // While he gathers, the ground shows where the light will go and how wide.
      line += ((g.ray && p.mt > 0.1 ? 1 : 0) - line) * (1 - Math.exp(-dt * 16)); sight.visible = line > 0.02
      if (sight.visible) { const k = g.ray?.k ?? 1; sight.position.x = p.x; sight.position.z = p.z; sight.rotation.y = p.a; sight.scale.set(2 * (RAY.width[0] + (RAY.width[1] - RAY.width[0]) * k) + 0.4, 1, RAY.length); sight.material.uniforms.uLine.value = line; sight.material.uniforms.uK.value = k }
      // Night: the sun lies under him and goes where he goes.
      const on = own && (p.awake > 0 || (p.move === 'zero' && p.hit === 0) || (p.move === 'nightfall' && p.mt > 0.7)) ? 1 : 0, still = p.move === 'zero' ? smooth(0.2, 1.7, p.mt) : 0
      dark += (on - dark) * (1 - Math.exp(-dt * (on ? 5 : 9))); night.visible = dark > 0.01
      if (night.visible) { const r = 4.6 * dark * (1 - 0.72 * still); night.position.x = p.x; night.position.z = p.z; night.scale.setScalar(r + 4.6); const u = night.material.uniforms; u.uOn.value = Math.min(1, dark * 1.4); u.uR.value = r; u.uFar.value = r + 4.6 }
      // The end of it: the disc runs out over the whole field, then lets go.
      if (g.zero) { last = [g.zero.x, g.zero.z, g.zero.r]; endT = 0 } else endT += dt
      const E = last && endT < 0.9; end.visible = Boolean(E); shell.visible = Boolean(E) && endT < 0.05 && last[2] < 30
      if (E) {
        const r = last[2] + (g.zero ? 0 : endT * 20), u = end.material.uniforms; end.position.x = last[0]; end.position.z = last[1]; end.scale.setScalar(r + 7); u.uR.value = r; u.uFar.value = r + 7; u.uOn.value = 1 - smooth(0.1, 0.9, endT); u.uDeep.value = 0.93
        shell.position.set(last[0], 0, last[1]); shell.scale.set(r, Math.min(r, 9), r); shell.material.uniforms.uOn.value = 1 - smooth(9, 26, r)
        if (g.zero) { for (let i = 0; i < 9; i++) { const a = rand(TAU); if (r < ARENA) fx.spark(last[0] + Math.sin(a) * r, rand(1.6, 0.1), last[1] + Math.cos(a) * r, Math.sin(a) * 9, rand(6, 1), Math.cos(a) * 9, 0.8, i % 3 ? PEARL : ROSE, 3) } }
      }
      shaftT += dt; shaft.visible = shaftT < PILLAR.life
      if (shaft.visible) { const k = shaftT / PILLAR.life, r = PILLAR.radius * (0.55 + 0.45 * (1 - (1 - Math.min(1, shaftT / 0.12)) ** 3)) * (1 - 0.5 * smooth(0.4, 1, k)); shaft.scale.set(r, 7.5, r); shaft.material.uniforms.uAge.value = k; fx.hold(2, shaft.position.x, 2.4, shaft.position.z, 12, PEARL.map((v) => v * 1.5 * (1 - k))) }
      if (g.thorns && often(20)) { const a = rand(TAU), r = rand(THORNS.radius); fx.spark(g.thorns.x + Math.sin(a) * r, rand(2.4, 0.4), g.thorns.z + Math.cos(a) * r, 0, rand(1.4, 0.4), 0, 0.8, Math.random() < 0.7 ? PEARL : ROSE, -0.5) }
      if (g.rain && often(30)) { const a = rand(TAU), r = rand(RAIN.radius); fx.spark(g.rain.x + Math.sin(a) * r, 7, g.rain.z + Math.cos(a) * r, 0, -16, 0, 0.4, PEARL, 0) }
    },
  }
}
