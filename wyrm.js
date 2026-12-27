// The golden dragon that the dragon-man turns into: its own model, its own clips. hero.js shows it in his place.
import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { ASSETS, TAU, GILT, ownShadow, paint, clamp, rand } from './shared.js'
import { MOVES } from './combat.js'

const V = (x, y, z) => new THREE.Vector3(x, y, z)
const LEGS = /^(fu|fl|fh|bu|bl|bm|bh)[LR]/
// Seconds inside a move during which it is a dragon that is seen, for the two moves that change him.
const FROM = 0.95, TILL = 1.72
export const isWyrm = (p) => p.who === 'drake' && !p.dead && (p.move === 'ascend' ? p.mt > FROM : p.move === 'comet' ? p.mt < TILL : p.awake > 0)

export async function loadWyrm(scene) {
  const { scene: rig, animations } = await new GLTFLoader().loadAsync(`${ASSETS}wyrm.glb`)
  const root = new THREE.Group(), bone = {}, heat = { value: 0 }
  root.add(rig); scene.add(root); root.visible = false
  rig.traverse((o) => {
    if (o.isBone) bone[o.name] = o
    if (!o.isSkinnedMesh) return
    o.frustumCulled = false; o.castShadow = o.receiveShadow = true; ownShadow(o)
    // The scales catch what light there is; the more he burns, the more shows between them.
    paint(o.material, { rim: 0.3, extra: { key: 'wyrm', frag: GILT(0.42) + 'outgoingLight+=vec3(1.3,.5,.08)*pow(fr,1.2)*uHeat*.45;', patch(s) { s.uniforms.uHeat = heat; s.fragmentShader = 'uniform float uHeat;\n' + s.fragmentShader } } })
    o.material.emissiveIntensity = 1.6
  })
  const mixer = new THREE.AnimationMixer(rig), acts = {}
  for (const c of animations) acts[c.name] = [false, true].map((legs) => { const a = mixer.clipAction(new THREE.AnimationClip(c.name + legs, c.duration, c.tracks.filter((t) => LEGS.test(t.name) === legs))); a.play(); a.setEffectiveWeight(0); a.paused = true; if (c.name !== 'idle' && c.name !== 'run') { a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true } return a })
  const w = [{}, {}], tmp = V(0, 0, 0), tilt = new THREE.Quaternion(), FORE = V(0, 0, 1)
  let idle = 0, run = 0, yaw = 0, lean = 0, was = false
  return {
    root, bone, mouth: V(0, 0, 0), claw: V(0, 0, 0), chest: V(0, 0, 0), look: V(0, 0, 1), wings: [V(0, 0, 0), V(0, 0, 0)], tail: V(0, 0, 0), hips: V(0, 0, 0),
    update(dt, p) {
      const on = isWyrm(p); root.visible = on
      if (!on) { was = false; return false }
      // So much body cannot spin on the spot: it swings round after the rider's will and leans into the turn.
      const gap = Math.atan2(Math.sin(p.a - yaw), Math.cos(p.a - yaw)), step = was ? gap * (1 - Math.exp(-dt * (p.move ? 22 : 9))) : gap
      yaw += step; lean += (clamp(dt > 0 && was ? -step / dt * 0.05 : 0, -0.32, 0.32) - lean) * (1 - Math.exp(-dt * 7))
      root.position.set(p.x, 0, p.z); root.rotation.y = yaw
      idle += dt; run += dt * Math.max(0.5, p.speed / 7.6)
      const name = p.move && acts[p.move] ? p.move : p.speed > 0.3 ? 'run' : 'idle', stride = Boolean(p.move && MOVES[p.move].walk && p.speed > 0.3), rate = was ? 1 - Math.exp(-dt * (p.move ? 26 : 9)) : 1
      for (const half of [0, 1]) {
        const W = w[half], to = half && stride ? 'run' : name
        let sum = 0
        for (const k in acts) { W[k] = (W[k] ?? 0) + ((k === to ? 1 : 0) - (W[k] ?? 0)) * rate; if (W[k] < 0.004) W[k] = 0; sum += W[k] }
        for (const k in acts) { const a = acts[k][half], d = a.getClip().duration; a.enabled = true; a.setEffectiveWeight(W[k] / (sum || 1)); if (k === 'idle') a.time = idle % d; else if (k === 'run') a.time = run % d; else if (k === name) a.time = Math.min(d - 1e-4, p.mt) }
      }
      mixer.update(0); was = true
      if (Math.abs(lean) > 0.005) bone.hips.quaternion.premultiply(tilt.setFromAxisAngle(FORE, lean))
      heat.value += (clamp(p.power / 100 * 0.35 + (p.move === 'blaze' || p.move === 'comet' ? 1 : 0.35)) - heat.value) * (1 - Math.exp(-dt * 6))
      root.updateMatrixWorld(true)
      const at = (v, b) => v.setFromMatrixPosition(bone[b].matrixWorld)
      at(this.claw, 'fhR'); at(this.chest, 'chest'); at(this.wings[0], 'f1L'); at(this.wings[1], 'f1R'); at(this.tail, 'tail6'); at(this.hips, 'hips'); at(tmp, 'head'); at(this.mouth, 'jaw')
      // The fire comes from in front of the teeth, on along the line from the skull through the jaw.
      this.look.set(Math.sin(yaw), 0, Math.cos(yaw)); this.mouth.addScaledVector(this.look, 0.45)
      return true
    },
  }
}
