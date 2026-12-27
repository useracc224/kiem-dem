// Ghost fire of the shamans, and the souls of the fallen on their way to the player.
import * as THREE from 'three'
import { COMMON, uniforms, rand, clamp } from './shared.js'
import { ORB } from './combat.js'

const PAINTED = { transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }
const SHOTS = 160
const HALO = 3, FIRE = 4

const material = () => new THREE.ShaderMaterial({
  ...PAINTED, uniforms: uniforms(),
  // iP: position and seed; iK: type, colour, age 0..1, size.
  vertexShader: COMMON + /* glsl */`
    attribute vec4 iP,iK; varying vec2 v; varying vec3 k;
    void main(){ v=position.xy; k=iK.xyz; vec4 q=viewMatrix*vec4(iP.xyz,1.); q.xy+=v*iK.w; if(iK.x>3.5) k.y=iP.w; gl_Position=projectionMatrix*q;
      // The glow is tested as if it hung nearer, or the ground would cut it along a straight line.
      if(iK.x<3.5){ vec4 z=projectionMatrix*(q+vec4(0.,0.,min(iK.w*1.2,-q.z*.6),0.)); gl_Position.z=z.z/z.w*gl_Position.w; } }`,
  fragmentShader: COMMON + /* glsl */`
    varying vec2 v; varying vec3 k;
    void main(){ vec4 c;
      // A pale skull of flame in an acid green blaze, dark round the rim so it reads against any spell.
      if(k.x>3.5){ float w=texture2D(uNoise,vec2(v.x*.35+k.y,v.y*.3-uTime*1.3)).g, r=length(v*vec2(1.25,1.)+vec2((w-.5)*.35,.12-(w-.3)*.5*max(0.,v.y+.3))), a=smoothstep(.8,.55,r), core=smoothstep(.42,.2,r);
        vec2 e=vec2(abs(v.x)-.13,v.y+.02); float eye=smoothstep(.1,.06,length(e*vec2(1.,.8)))+smoothstep(.07,.03,length(vec2(v.x*1.6,v.y+.24)));
        c=vec4(mix(vec3(.14,.5,.03),vec3(1.,1.4,.5),core)*a*(1.-.95*min(1.,eye))+vec3(.3,.8,.05)*exp(-r*r*4.)*.35*smoothstep(1.,.7,length(v)),max(a,smoothstep(1.,.75,r)*.5))*smoothstep(0.,.08,k.z)*smoothstep(1.,.93,k.z); }
      else { float r=length(v); c=vec4(mix(vec3(1.3,.55,.16),vec3(.5,.8,1.4),k.y)*(exp(-r*r*6.)*.4+exp(-r*3.)*.25)*smoothstep(1.,.6,r)*k.z,0.); }
      if(!(max(c.a,max(c.r,max(c.g,c.b)))>.004)) discard; gl_FragColor=clamp(c,0.,3.); }`,
})

export function createMagic(scene) {
  const geo = new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(2, 2))
  const iP = new THREE.InstancedBufferAttribute(new Float32Array(SHOTS * 4), 4).setUsage(THREE.DynamicDrawUsage), iK = iP.clone().setUsage(THREE.DynamicDrawUsage)
  geo.setAttribute('iP', iP); geo.setAttribute('iK', iK)
  const shots = new THREE.Mesh(geo, material())
  shots.frustumCulled = false; shots.renderOrder = 7
  scene.add(shots)
  let souls = []
  return {
    // A freed soul drifts up, then races to the player.
    soul(x, z, y, big) { if (souls.length < 60) for (let i = big ? 5 : 1; i > 0; i--) souls.push({ x, y, z, vx: rand(4, -4), vy: rand(5, 3), vz: rand(4, -4), t: -rand(0.15) }) },
    update(dt, g, fx) {
      const p = g.player
      let n = 0
      const put = (type, x, y, z, a, seed, age, size) => { if (n < SHOTS) { iP.array.set([x, y, z, a], n * 4); iK.array.set([type, seed, age, size], n++ * 4) } }
      for (const s of g.orbs) {
        put(FIRE, s.x, 1.15 + 0.08 * Math.sin(s.t * 9), s.z, s.seed, s.seed, s.t / ORB.life, 0.78)
        if (Math.random() < dt * 40) fx.spark(s.x + rand(0.3, -0.3), rand(1.4, 0.8), s.z + rand(0.3, -0.3), rand(0.6, -0.6), rand(1.6, 0.4), rand(0.6, -0.6), 0.7, [0.45, 1.1, 0.1], -1)
      }
      for (const s of souls) {
        s.t += dt
        const dx = p.x - s.x, dy = 1.1 - s.y, dz = p.z - s.z, d = Math.hypot(dx, dy, dz), pull = clamp(s.t / 0.35) * 90, drag = Math.exp(-dt * 4)
        s.vx = (s.vx + dx / d * pull * dt) * drag; s.vy = (s.vy + dy / d * pull * dt) * drag; s.vz = (s.vz + dz / d * pull * dt) * drag
        s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt
        if (s.t > 0.25 && d < 0.7 || s.t > 2) { s.done = true; fx.spark(p.x, 1.2, p.z, rand(2, -2), rand(3, 1), rand(2, -2), 0.4, [0.9, 0.5, 1.3], 0) }
        put(HALO, s.x, s.y, s.z, 0, p.who === 'mage' ? 1 : p.who === 'shade' ? 0.6 : 0.35, 2.6, 0.42)
        if (Math.random() < dt * 30) fx.spark(s.x, s.y, s.z, 0, 0, 0, 0.35, [0.7, 0.35, 1.1], 0)
      }
      souls = souls.filter((s) => !s.done)
      geo.instanceCount = n; shots.visible = n > 0; iP.needsUpdate = iK.needsUpdate = true
    },
  }
}
