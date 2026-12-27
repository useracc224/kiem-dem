// Lightning: crackles round the mage's sun and moon.
import * as THREE from 'three'
import { U, COMMON, uniforms, rand } from './shared.js'

const PAINTED = { transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }
const BOLTS = 120

// ---------- lightning: a ribbon between two points whose path is redrawn twenty times a second ----------
const boltMaterial = () => new THREE.ShaderMaterial({
  ...PAINTED, uniforms: uniforms(),
  // iA: start and birth; iB: end and life; iC: width, seed, how crooked, how violet.
  vertexShader: COMMON + /* glsl */`
    attribute vec4 iA,iB,iC; varying vec2 v; varying float k,violet,seed;
    float h(float n){ return fract(sin(n*127.1+iC.y*311.7)*43758.5453)-.5; }
    float knots(float x,float s){ float i=floor(x); return mix(h(i+s),h(i+1.+s),x-i); }
    vec3 path(float u){ vec3 d=iB.xyz-iA.xyz; float l=length(d), s=floor(uTime*20.)*17.; vec3 a=normalize(cross(d,vec3(.13,.31,.94))), b=normalize(cross(d,a)); float env=smoothstep(0.,.12,u)*smoothstep(1.,.88,u), n=max(3.,l*1.1);
      vec2 o=vec2(knots(u*n,s)+.45*knots(u*n*2.7,s+50.),knots(u*n,s+90.)+.45*knots(u*n*2.7,s+140.)); return iA.xyz+d*u+(a*o.x+b*o.y)*env*iC.z*min(l,7.)*.3; }
    void main(){ k=(uTime-iA.w)/iB.w; violet=iC.w; seed=iC.y; v=vec2(position.x+.5,position.y*2.); if(k<0.||k>=1.){ gl_Position=vec4(2.,2.,2.,1.); return; }
      vec3 p=path(v.x), t=normalize(path(min(1.,v.x+.012))-path(max(0.,v.x-.012))+1e-5); vec3 side=normalize(cross(t,cameraPosition-p)); p+=side*v.y*iC.x*(1.-.45*v.x)*mix(.3,1.,smoothstep(0.,.16,v.x))*min(1.,distance(cameraPosition,p)/11.); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
  fragmentShader: COMMON + /* glsl */`
    varying vec2 v; varying float k,violet,seed;
    void main(){ if(v.x>k*9.+.15) discard; float y=abs(v.y), blink=.65+.35*step(.35,fract(sin(floor(uTime*30.)*12.98+seed*78.2)*437.5)), live=pow(1.-k,1.3)*blink;
      float core=smoothstep(.16,.04,y), body=exp(-y*7.), halo=exp(-y*3.2)*smoothstep(1.,.6,y); vec3 warm=mix(vec3(1.4,.95,.22),vec3(1.1,.95,.8),violet);
      vec3 c=vec3(1.45,1.35,1.2)*core+warm*body*.8+vec3(.5,.4,.45)*halo*.28; c*=live; if(max(c.r,c.b)<.004) discard; gl_FragColor=vec4(c,(core*.7+body*.25)*live); }`,
})

export function createBolts(scene) {
  const strip = new THREE.PlaneGeometry(1, 1, 40, 1), geo = new THREE.InstancedBufferGeometry().copy(strip), A = {}
  for (const n of ['iA', 'iB', 'iC']) geo.setAttribute(n, A[n] = new THREE.InstancedBufferAttribute(new Float32Array(BOLTS * 4).fill(-99), 4).setUsage(THREE.DynamicDrawUsage))
  geo.instanceCount = BOLTS
  const bolts = new THREE.Mesh(geo, boltMaterial())
  bolts.frustumCulled = false; bolts.renderOrder = 7
  scene.add(bolts)
  let next = 0
  const put = (a, b, life, width, crook, violet, delay) => { const i = next++ % BOLTS; A.iA.array.set([...a, U.uTime.value + delay], i * 4); A.iB.array.set([...b, life], i * 4); A.iC.array.set([width, Math.random(), crook, violet], i * 4); for (const n in A) A[n].needsUpdate = true }
  return {
    // A strike between two points, with forks that leave it on the way.
    bolt(a, b, { width = 0.34, life = 0.22, crook = 1, forks = 2, violet = 0, delay = 0 } = {}) {
      put(a, b, life, width, crook, violet, delay)
      const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d)
      for (let i = 0; i < forks; i++) { const u = rand(0.8, 0.2), s = l * rand(0.32, 0.14), p = a.map((v, k) => v + d[k] * u); put(p, p.map((v, k) => v + d[k] / l * s * 0.7 + rand(s, -s) * 0.7), life * 0.8, width * 0.5, crook * 1.2, 1, delay + 0.02) }
    },
  }
}
