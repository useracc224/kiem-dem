// What belongs to the knight alone: cuts drawn as single lines, the ash they leave, and the domain with its shrine of bones.
import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { U, ASSETS, COMMON, uniforms, paint, clamp, smooth, rand } from './shared.js'
import { ASH, SHRINE } from './combat.js'

const PAINTED = { transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }
const CUTS = 360
const LOOK = { cut: 0, scar: 1, fire: 2 }

function lines() {
  const g = new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(1, 2, 1, 1)), A = {}
  for (const n of ['iA', 'iB', 'iC']) g.setAttribute(n, A[n] = new THREE.InstancedBufferAttribute(new Float32Array(CUTS * 4).fill(-99), 4).setUsage(THREE.DynamicDrawUsage))
  g.instanceCount = CUTS
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
    ...PAINTED, uniforms: uniforms(),
    // iA: start and birth; iB: end and life; iC: width, seed, look.
    vertexShader: COMMON + /* glsl */`attribute vec4 iA,iB,iC; varying vec2 v; varying float t,look,seed,far;
      void main(){ t=(uTime-iA.w)/iB.w; look=iC.z; seed=iC.y; v=vec2(position.x+.5,position.y); far=length(iB.xyz-iA.xyz); if(t<0.||t>=1.){ gl_Position=vec4(2.,2.,2.,1.); return; }
        vec4 a=viewMatrix*vec4(iA.xyz,1.), b=viewMatrix*vec4(iB.xyz,1.); vec2 d=normalize(b.xy-a.xy+vec2(1e-5,0.)); vec4 p=mix(a,b,v.x); p.xy+=vec2(-d.y,d.x)*v.y*iC.x; if(look<.5||look>1.5) p.xyz+=normalize(-p.xyz)*.6; gl_Position=projectionMatrix*p; }`,
    fragmentShader: COMMON + /* glsl */`varying vec2 v; varying float t,look,seed,far;
      void main(){ float body=pow(max(0.,4.*v.x*(1.-v.x)),.55), n=textureLod(uNoise,vec2(v.x*far*.11+seed,seed*3.+v.y*.05),0.).g, m=textureLod(uNoise,vec2(v.x*far*.3+seed,v.y*.2+seed),0.).r; vec4 c;
        if(look<.5){ // The hand is faster than the eye: the line is whole at once, burns white, and closes from both ends.
          float shut=smoothstep(.3,1.,t); body*=smoothstep(shut-.02,shut+.1,4.*v.x*(1.-v.x)); float d=abs(v.y+(n-.5)*.3)/max(body,.02), w=mix(1.,.45,t);
          float core=smoothstep(.2*w,.08*w,d), ink=smoothstep(.62*w,.42*w,d)*(1.-core), red=exp(-d*3.2)*body; c=vec4(vec3(2.1,1.95,1.85)*core*mix(1.,.55,t)+vec3(1.15,.03,.035)*red*(1.-ink*.75)*(1.-t),max(core,ink*.9)*step(.02,body)); }
        else if(look<1.5){ // What stays in the ground: a black lip and an ember that goes out.
          float d=abs(v.y+(n-.5)*.7)/max(body,.02), lip=smoothstep(.9,.5,d+m*.3), deep=smoothstep(.34,.1,d); float go=1.-smoothstep(.45,1.,t); c=vec4(mix(vec3(.012,.004,.006),vec3(1.3,.13,.05)*(.4+m),deep*(1.-smoothstep(.05,.7,t))),.85)*lip*go; }
        else { float d=abs(v.y+(n-.5)*.5)/max(body,.02), k=smoothstep(.9,.1,d+t*.6)*(1.-t); c=vec4(mix(vec3(1.1,.17,.02),vec3(1.7,.95,.35),smoothstep(.35,.05,d))*k,k*.3); }
        if(max(c.a,max(c.r,c.b))<.004) discard; gl_FragColor=c; }`,
  }))
  mesh.frustumCulled = false; mesh.renderOrder = 7
  let next = 0
  return { mesh, clear() { for (const n in A) { A[n].array.fill(-99); A[n].needsUpdate = true } },
    put(look, a, b, width, life, delay = 0) { const i = next++ % CUTS * 4; A.iA.array.set([...a, U.uTime.value + delay], i); A.iB.array.set([...b, life], i); A.iC.array.set([width, Math.random(), LOOK[look], 0], i); for (const n in A) A[n].needsUpdate = true } }
}

// Heaps of dark ash with an ember inside. One that has caught fire swells and goes white.
function heaps() {
  const g = new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2)), at = new THREE.InstancedBufferAttribute(new Float32Array(ASH.most * 4), 4).setUsage(THREE.DynamicDrawUsage), how = new THREE.InstancedBufferAttribute(new Float32Array(ASH.most * 4), 4).setUsage(THREE.DynamicDrawUsage)
  g.setAttribute('iP', at); g.setAttribute('iH', how); g.instanceCount = 0
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
    ...PAINTED, uniforms: uniforms({ uCall: { value: 0 } }), polygonOffset: true, polygonOffsetFactor: -4,
    vertexShader: COMMON + 'attribute vec4 iP,iH; varying vec2 v; varying vec4 h; void main(){ v=vec2(position.x,position.z); h=iH; vec3 w=vec3(iP.x+position.x*iP.w,.05,iP.z+position.z*iP.w); gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }',
    fragmentShader: COMMON + /* glsl */`uniform float uCall; varying vec2 v; varying vec4 h; // h: seed, age 0..1, fire 0..1
      void main(){ float r=length(v), n=textureLod(uNoise,v*.28+h.x,0.).r, m=textureLod(uNoise,v*.6-h.x,0.).b, g=textureLod(uNoise,v*vec2(.5,.3)+h.x*2.,0.).g; float heap=smoothstep(.12,.0,r-.38-n*.42), rim=smoothstep(.62,.3,r+n*.2);
        float ember=smoothstep(.34,.12,m)*rim, beat=.55+.45*sin(uTime*3.2+h.x*40.), glow=max(uCall,h.z); vec3 c=mix(vec3(.02,.012,.016),vec3(.13,.09,.09),g*rim)+vec3(1.15,.1,.035)*ember*(.55+.6*beat+glow*1.6)+mix(vec3(.9,.2,.03),vec3(1.9,1.3,.6),h.z)*glow*rim*mix(.12+.25*n,.4+.5*n,h.z);
        float halo=exp(-r*4.2)*.13*(.6+.4*beat)*smoothstep(1.,.6,r), a=heap*.94, on=smoothstep(0.,.03,h.y)*smoothstep(1.,.9,h.y); c=c*a+vec3(1.,.09,.03)*halo*(1.+1.6*glow); if(max(a,halo)<.01) discard; gl_FragColor=vec4(c*on,a*on); }`,
  }))
  mesh.frustumCulled = false; mesh.renderOrder = 2
  return { mesh, call: mesh.material.uniforms.uCall, set(list) { list.forEach((o, i) => { at.array.set([o.x, 0, o.z, o.big ? 1.9 : 1.15], i * 4); how.array.set([o.seed ?? 0.5, o.t / ASH.life, o.lit === null ? 0 : 1 - clamp(o.lit / 0.25), 0], i * 4) }); g.instanceCount = list.length; mesh.visible = list.length > 0; at.needsUpdate = how.needsUpdate = true } }
}

export function createShrine(scene) {
  const cuts = lines(), ash = heaps(), hall = new THREE.Group()
  // The ground of the domain, and everywhere in it a cut that opens and closes.
  const floor = new THREE.Mesh(new THREE.CircleGeometry(1, 96).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    ...PAINTED, uniforms: uniforms({ uGrow: { value: 0 }, uGone: { value: 0 }, uR: { value: SHRINE.radius } }), polygonOffset: true, polygonOffsetFactor: -2,
    vertexShader: 'varying vec2 v; varying vec3 w; void main(){ v=position.xz; vec4 p=modelMatrix*vec4(position,1.); w=p.xyz; gl_Position=projectionMatrix*viewMatrix*p; }',
    fragmentShader: COMMON + /* glsl */`uniform float uGrow,uGone,uR; varying vec2 v; varying vec3 w;
      #define T(p) textureLod(uNoise,p,0.)
      float hash(float n){ return fract(sin(n*127.1)*43758.5453); }
      void main(){ float r=length(v), n=T(w.xz*.09).r, edge=r+(n-.5)*.09, on=smoothstep(1.,.97,edge)*step(r,1.); if(on*uGrow<.01) discard;
        float m=T(w.xz*.31).b, k=T(w.xz*.045+.3).g, breath=.65+.35*sin(uTime*1.7+n*9.);
        // Baked earth in plates; fire breathes in the splits between them and runs out from where he struck.
        float split=abs(T(w.xz*.062+m*.05).r-.5), fine=abs(T(w.xz*.13+.6).b-.5), hot=smoothstep(.02,.002,split)+smoothstep(.012,.002,fine)*.3*smoothstep(.4,.7,k); float wave=0.; for(int i=0;i<3;i++){ float d=distance(w.xz,uShock[i].xy), t=uTime-uShock[i].z; if(t>0.&&t<1.4) wave+=exp(-pow((d-t*10.)*.6,2.))*exp(-t*2.)*uShock[i].w; }
        vec3 c=mix(vec3(.022,.014,.011),vec3(.085,.055,.038),clamp(m*.7+n*.4-.1,0.,1.))*(1.-.6*smoothstep(.09,.02,split)); c+=vec3(1.3,.4,.06)*hot*(.25+.55*breath+1.6*wave)*(.55+.45*r); c+=fxLight(w,vec3(0.,1.,0.))*.05;
        // Seven cuts at a time, each somewhere else every beat.
        for(int i=0;i<7;i++){ float k=float(i), T0=uTime*2.6+k*.37, id=floor(T0)+k*31., p=fract(T0), a=hash(id)*6.283; vec2 o=(vec2(hash(id+.3),hash(id+.7))*2.-1.)*.72, q=v-o, d=vec2(cos(a),sin(a)); float along=dot(q,d), L=.16+.2*hash(id+.5), taper=max(0.,1.-abs(along)/L), away=abs(dot(q,vec2(-d.y,d.x)))*uR; float line=smoothstep(.075,.02,away/(pow(taper,.5)+.01)); c=mix(c,mix(vec3(1.9,1.7,1.6),vec3(1.2,.3,.06),smoothstep(0.,.3,p)),line*(1.-smoothstep(.12,.9,p))*step(.001,taper)); }
        float lip=smoothstep(.02,.0,abs(edge-.955)), run=.6+.4*sin(atan(v.y,v.x)*24.+uTime*3.); c+=vec3(1.4,.5,.1)*(lip*run+smoothstep(.1,.0,abs(edge-.93))*.22);
        if(T(w.xz*.13).r<uGone*1.1-.05) discard; float a=on*uGrow*.94; gl_FragColor=vec4(c*a,a*.97); }`,
  }))
  floor.visible = hall.visible = false; floor.renderOrder = 1; floor.position.y = 0.04; floor.frustumCulled = false
  scene.add(cuts.mesh, ash.mesh, floor, hall)
  let wide = 0, gone = 1, up = 0, call = 0, mats = []
  const slit = (x, z, a, half, y, tilt, look, width, life, delay) => { const s = Math.sin(a) * half, c = Math.cos(a) * half; cuts.put(look, [x - s, y - tilt, z - c], [x + s, y + tilt, z + c], width, life, delay) }
  return {
    slit, line: cuts.put, floor, hall, heaps: ash.mesh, cuts: cuts.mesh,
    async load() {
      const { scene: s } = await new GLTFLoader().loadAsync(ASSETS + 'shrine.glb')
      s.traverse((o) => { if (o.isMesh) { paint(o.material, { rim: 0.8, extra: { key: 'shrine', frag: 'outgoingLight+=diffuseColor.rgb*vec3(.8,.66,.54)*(.3+.7*saturate(wn.y*.6+wn.z*.5));' } }); mats.push(o.material); o.castShadow = o.receiveShadow = true; o.frustumCulled = false } })
      hall.add(s)
    },
    clear() { wide = up = 0; gone = 1; cuts.clear() },
    update(dt, g, fx) {
      const S = g.shrine, p = g.player
      ash.set(g.ash)
      call += ((p.move === 'flare' || p.move === 'inferno' || g.flare ? 1 : 0) - call) * (1 - Math.exp(-dt * 9)); ash.call.value = call
      if (S) {
        if (!hall.on) { hall.on = true; hall.position.set(S.x, 0, S.z - 7.8); floor.position.x = S.x; floor.position.z = S.z }
        wide += (1 - wide) * (1 - Math.exp(-dt * 5)); up += (1 - up) * (1 - Math.exp(-dt * 6)); gone = 0
      } else { hall.on = false; gone = Math.min(1, gone + dt * 1.3); up = Math.max(0, up - dt * (0.4 + 1.6 * (1 - up))) }
      floor.visible = gone < 1; hall.visible = up > 0.01
      floor.scale.setScalar(Math.max(0.01, SHRINE.radius * wide)); floor.material.uniforms.uGrow.value = clamp(wide * 1.3); floor.material.uniforms.uGone.value = S ? 0 : gone
      if (gone >= 1) wide = 0; else U.uLake.value.set(floor.position.x, floor.position.z, Math.max(0.01, SHRINE.radius * wide), clamp(wide * 1.4) * (1 - gone)) // the grass goes under
      if (!hall.visible) return
      // It shakes as it climbs out of the ground, and again as it goes under.
      const shake = up < 0.96 ? 0.07 * Math.sin(U.uTime.value * 61) : 0
      hall.children[0].position.set(shake, -8.4 * (1 - up), 0); hall.scale.setScalar(0.78)
      for (const m of mats) m.emissiveIntensity = 2.2 + 0.9 * Math.sin(U.uTime.value * 5) + 2 * call
      fx.hold(1, hall.position.x, 2.2, hall.position.z + 3.6, 12, [2.4 * up, 1 * up, 0.28 * up])
      if (Math.random() < dt * 26) fx.spark(hall.position.x + rand(3.4, -3.4), rand(1.5, 0.2), hall.position.z + rand(4, 1), rand(0.6, -0.6), rand(3.5, 1), rand(0.6, -0.6), 1.6, [1.5, 0.6, 0.1], -0.8)
      if (up < 0.95 && Math.random() < dt * 40) fx.sprite('smoke', hall.position.x + rand(4, -4), 0.4, hall.position.z + rand(3.6, 1), rand(2, 1), rand(1.2, 0.7), [0.08, 0.06, 0.05], { grow: 1.2, vel: [0, 1.2, 1.5] })
    },
  }
}
