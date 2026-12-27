// What the knight calls: the phoenix of his arrow with the whirl of fire that draws bodies in, and the drum behind the giant.
// The giant's own body is drawn by mobs.js, like any other crowd.
import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { U, ASSETS, COMMON, uniforms, paint, clamp, smooth, rand, TAU } from './shared.js'
import { GIANT } from './combat.js'

const PAINTED = { transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }
const EMBER = [1.45, 0.4, 0.07], GOLD = [1.3, 0.56, 0.11], BRONZE = [1.5, 0.95, 0.35]

// Seen from above, head toward +z: x runs across the wings, y along the body. One sheet; the wings beat in the vertex shader.
function phoenix() {
  const geo = new THREE.PlaneGeometry(2.4, 2.8, 56, 40)
  const mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({
    ...PAINTED, uniforms: uniforms({ uBeat: { value: 0 }, uFade: { value: 1 } }),
    vertexShader: COMMON + /* glsl */`uniform float uBeat; varying vec2 v; varying float lift;
      void main(){ v=vec2(position.x,position.y-.35); float w=abs(v.x), tail=max(0.,-v.y-.1); lift=sin(uBeat-w*1.6)*.42*pow(w,1.3); float wave=sin(uBeat*.7+tail*5.)*.09*tail;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(v.x*(1.-.12*abs(sin(uBeat))*w)+wave,lift+.1*tail*sin(uBeat*.5+tail*3.),v.y,1.); }`,
    fragmentShader: COMMON + /* glsl */`uniform float uFade; varying vec2 v; varying float lift;
      #define T(p) textureLod(uNoise,p,0.)
      // Feathers fan out from one joint: x how far along, y which feather, z how much of it is there.
      vec3 fan(vec2 q,float a0,float a1,float n,float l0,float l1,float cut){ float t=(atan(q.y,q.x)-a0)/(a1-a0), f=t*n, e=abs(fract(f)-.5)*2., L=mix(l0,l1,sin(clamp(t,0.,1.)*2.1)/.9)*(1.-cut*e*e); float r=length(q); return vec3(r/L,floor(f)+e*.499,step(0.,t)*step(t,1.)*smoothstep(1.,.93,r/L)); }
      void main(){ vec2 p=vec2(abs(v.x),v.y); float n=T(vec2(v.x*.5,v.y*.45+uTime*1.1)).r, m=T(vec2(v.x*1.1+uTime*.3,v.y*.9+uTime*1.9)).g; vec2 w=p+(vec2(n,m)-.5)*.07; vec4 c=vec4(0.);
        // Fire that comes off everything.
        float body=length(vec2(p.x/.13,(p.y-.08)/.42)), wing=length((p-vec2(.5,.12))/vec2(.62,.3)), near=min(min(body,wing),length(vec2(p.x/.26,(p.y+.62)/.8))); float halo=exp(-max(0.,near-.7)*2.6)*smoothstep(.25,.75,n+.35*m); halo*=smoothstep(1.2,.95,p.x)*smoothstep(1.4,1.1,abs(v.y+.35)); c.rgb+=vec3(1.1,.2,.025)*halo*.75; c.a+=halo*.25;
        // Three rows of feathers on each wing, the longest underneath.
        for(int i=0;i<3;i++){ float k=float(i); vec2 q=w-vec2(.06+.02*k,.16-.02*k); vec3 F=fan(q,-1.25+.1*k,.62-.08*k,11.-2.*k,.42-.1*k,1.02-.27*k,.34-.06*k); if(F.z<.01) continue; float e=fract(F.y)*2., quill=smoothstep(.16,.02,e), rim=smoothstep(.55,.98,e); float hot=1.-F.x;
          vec3 f=mix(vec3(.34,.012,.008),vec3(1.25,.2,.022),smoothstep(-.05,.6,hot+(m-.5)*.3)); f=mix(f,vec3(1.9,.95,.25),smoothstep(.5,1.05,hot+.11*k)); f+=vec3(1.4,.75,.2)*quill*(.25+hot); f*=1.-.82*rim*(1.-.4*hot); f+=vec3(1.5,.4,.06)*smoothstep(.86,.97,F.x)*.7; c.rgb=mix(c.rgb,f,F.z); c.a=mix(c.a,.94,F.z); }
        // Five long plumes with an eye at the end, like the bird on the old roofs.
        for(int i=-2;i<=2;i++){ float k=float(i), t=(-.12-v.y)/(1.38-.13*abs(k)); if(t<0.||t>1.06) continue; float x=k*(.05+.26*t*t)+.035*sin(t*7.-uTime*9.+k*1.7)*t, d=abs(v.x-x), W=.018+.03*sin(min(1.,t)*3.0), tip=length(vec2(v.x-x,(t-.93)*1.3))/.085;
          float on=smoothstep(W,W*.55,d)*step(t,1.), barb=.6+.4*sin(t*70.+d*160.); vec3 f=mix(vec3(1.9,1.,.3),vec3(1.1,.12,.02),t)*barb+vec3(1.4,1.1,.6)*smoothstep(W*.35,0.,d); c.rgb=mix(c.rgb,f,on); c.a=mix(c.a,.9,on);
          float eye=smoothstep(1.,.88,tip); f=tip<.36?vec3(2.2,1.9,1.2):tip<.62?vec3(.35,.01,.02):vec3(1.7,.62,.1); c.rgb=mix(c.rgb,f,eye); c.a=mix(c.a,.95,eye); }
        // Body, neck, crest and beak.
        float neck=length(vec2(p.x/(.1-.035*smoothstep(.1,.5,v.y)),(v.y-.14)/.4)), head=length(vec2(p.x,v.y-.56))/.07, beak=step(.6,v.y)*step(v.y,.76)*smoothstep(.042*(.76-v.y)/.16+.006,.03*(.76-v.y)/.16,p.x);
        float on=smoothstep(1.,.9,min(neck,head)); vec3 f=mix(vec3(2.2,1.6,.75),vec3(1.5,.35,.04),smoothstep(.2,1.,min(neck,head))); f*=.75+.25*sin(v.y*90.+p.x*60.); c.rgb=mix(c.rgb,f,on); c.a=mix(c.a,.96,on); c.rgb=mix(c.rgb,vec3(2.2,1.7,.9),beak); c.a=max(c.a,beak);
        for(int i=-1;i<=1;i++){ float k=float(i), t=(.55-v.y)/.3; if(t<0.||t>1.) continue; float d=abs(v.x-k*(.02+.13*t)); float q=smoothstep(.02,.008,d); c.rgb=mix(c.rgb,vec3(2.,1.1,.35),q); c.a=mix(c.a,.9,q); }
        float eyes=smoothstep(.018,.008,length(vec2(p.x-.035,v.y-.58))); c.rgb=mix(c.rgb,vec3(.2,0.,0.),eyes);
        c.rgb*=.86+lift*.9; c*=uFade; if(max(c.a,max(c.r,c.b))<.006) discard; gl_FragColor=clamp(c,0.,3.); }`,
  }))
  mesh.visible = false; mesh.frustumCulled = false; mesh.renderOrder = 8
  return mesh
}

// Streams of fire that run inward along the ground, as wide as the pull itself.
function whirl() {
  const mesh = new THREE.Mesh(new THREE.CircleGeometry(1, 72).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    ...PAINTED, uniforms: uniforms({ uOn: { value: 0 }, uTight: { value: 0 } }), polygonOffset: true, polygonOffsetFactor: -5,
    vertexShader: 'varying vec2 v; void main(){ v=position.xz; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: COMMON + /* glsl */`uniform float uOn,uTight; varying vec2 v;
      void main(){ float r=length(v), a=atan(v.y,v.x)/6.2832; float s=a*5.+log(r+.05)*1.6+uTime*(1.1+uTight), n=textureLod(uNoise,vec2(s*.4,r*.5+uTime*1.6),0.).g, m=textureLod(uNoise,vec2(s*.8,r*1.3+uTime*2.4),0.).r;
        float arm=abs(fract(s)-.5)*2., line=smoothstep(.62,1.,arm+(n-.5)*.7), edge=smoothstep(1.,.72,r)*smoothstep(.02,.2,r); float k=line*edge*(.35+.65*smoothstep(1.,.1,r))*uOn, dark=edge*.5*uOn*(1.-.6*line);
        vec3 c=mix(vec3(.9,.12,.02),vec3(1.9,.95,.3),smoothstep(.55,1.,arm*m*1.7))*k; float a1=max(k*.6,dark); if(max(a1,c.r)<.006) discard; gl_FragColor=vec4(min(c,vec3(2.4)),a1); }`,
  }))
  mesh.visible = false; mesh.frustumCulled = false; mesh.renderOrder = 2; mesh.position.y = 0.07
  return mesh
}

export function createSummons(scene) {
  const bird = phoenix(), pull = whirl(), drum = new THREE.Group()
  let gold = null, fade = 0, tug = 0, spin = 0, aim = 0, glow = 0, there = 0
  drum.visible = false; scene.add(bird, pull, drum)
  return {
    bird, pull, drum,
    async load() {
      const { scene: s } = await new GLTFLoader().loadAsync(ASSETS + 'drum.glb')
      s.traverse((o) => { if (o.isMesh) { gold = o.material; paint(gold, { rim: 1.4, extra: { key: 'drum', frag: 'outgoingLight+=diffuseColor.rgb*vec3(.3,.24,.16)*(.35+.65*saturate(wn.y));' } }); o.castShadow = true; o.frustumCulled = false } })
      drum.add(s)
    },
    clear() { fade = tug = there = glow = spin = aim = 0; bird.visible = pull.visible = drum.visible = false },
    struck() { aim += TAU / 14; glow = 1 },
    update(dt, g, fx, head) {
      const F = g.flare, often = (k) => Math.random() < dt * k
      if (F) {
        const u = clamp(F.over / F.wait), s = Math.sin(F.a), c = Math.cos(F.a), size = F.great ? 6.6 : 0.75 + 3.75 * F.grown ** 1.25 + 1.1 * u, high = F.great ? 1.6 + 11 * (1 - smooth(0, 0.8, u)) : 1.35 + 0.6 * F.grown + 1.4 * smooth(0, 0.5, u) * (1 - smooth(0.75, 1, u))
        // At the end of its way it wheels round the place; the great one comes down in a spiral.
        const round = F.great ? u * 5 : u * u * 6.5, r = F.great ? 3 * (1 - u) : 1.7 * Math.sin(Math.PI * u)
        fade = Math.min(1, fade + dt * 12)
        bird.position.set(F.x + Math.cos(round) * r * (F.great ? 1 : c) , high, F.z + Math.sin(round) * r * (F.great ? 1 : -s)); bird.rotation.set(0, F.a + round, 0); bird.scale.setScalar(size)
        bird.material.uniforms.uBeat.value += dt * (F.great ? 9 : 15 - 5 * u)
        pull.position.x = F.x; pull.position.z = F.z; pull.scale.setScalar(F.pull * (F.young + (1 - F.young) * F.grown)); tug = Math.min(1, tug + dt * 7); pull.material.uniforms.uTight.value = u * 2
        const b = bird.position
        for (let i = 0; i < 7; i++) fx.spark(b.x + rand(size * 0.7, -size * 0.7) * c, b.y + rand(0.4, -0.4), b.z - rand(size * 0.7, -size * 0.7) * s, rand(2, -2) - s * 3, rand(1.5, -1.5), rand(2, -2) - c * 3, rand(0.7, 0.35) * Math.min(1, 0.4 + size / 6), i % 3 ? EMBER : GOLD, 2.5)
        // What is drawn in comes along the ground.
        for (let i = 0; i < 3; i++) { const a = rand(TAU), d = pull.scale.x * rand(1, 0.5); fx.spark(F.x + Math.sin(a) * d, 0.3, F.z + Math.cos(a) * d, -Math.sin(a) * d * 2.2 + Math.cos(a) * 4, rand(1.2, 0.2), -Math.cos(a) * d * 2.2 - Math.sin(a) * 4, 0.42, EMBER, 0) }
        if (often(F.great ? 40 : 34)) fx.sprite('flame', F.x + rand(1, -1) * (F.great ? 4 : 0.7), 0, F.z + rand(1, -1) * (F.great ? 4 : 0.7), rand(2.4, 1.3), 0.55, [1.4, 0.32, 0.05])
        fx.hold(3, b.x, Math.min(b.y, 4), b.z, F.great ? 17 : 5 + 8 * F.grown, [2.6, 0.66, 0.1])
      } else { fade = Math.max(0, fade - dt * 7); tug = Math.max(0, tug - dt * 5) }
      bird.visible = fade > 0.01; bird.material.uniforms.uFade.value = fade; pull.visible = tug > 0.01; pull.material.uniforms.uOn.value = tug
      const B = g.beast
      there += ((B && B.act !== 'out' && !(B.act === 'rise' && B.at < 0.55) ? 1 : 0) - there) * (1 - Math.exp(-dt * 7)); glow *= Math.exp(-dt * 2.6); spin += (aim - spin) * (1 - Math.exp(-dt * 11))
      drum.visible = Boolean(B) && there > 0.02
      if (!drum.visible) return
      // It hangs at his back, face outward, and jumps when it is struck.
      const k = 1 - Math.exp(-dt * 16), S = GIANT.size, far = 0.62 * S, x = head[0] - Math.sin(B.a) * far, y = Math.max(1, head[1] - 0.3 * S + 0.06 * Math.sin(U.uTime.value * 2)), z = head[2] - Math.cos(B.a) * far
      if (there < 0.1) drum.position.set(x, y, z); else { drum.position.x += (x - drum.position.x) * k; drum.position.y += (y - drum.position.y) * k; drum.position.z += (z - drum.position.z) * k }
      drum.rotation.set(-0.85, B.a, 0, 'YXZ'); drum.children[0]?.rotation.set(0, spin, 0); drum.scale.setScalar(S * 0.9 * there * (1 + 0.2 * glow))
      if (gold) gold.emissiveIntensity = 1.2 + 0.7 * B.turns + 6 * glow
      if (often(5 + 8 * B.turns)) { const a = rand(TAU); fx.spark(drum.position.x + Math.sin(a) * 1.1, drum.position.y, drum.position.z + Math.cos(a) * 1.1, 0, rand(0.6, -0.6), 0, 0.8, BRONZE, 1) }
    },
  }
}
