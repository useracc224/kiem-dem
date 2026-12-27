// What each night asks for besides killing: braziers to light, altars and a door to break, moonlight to follow. Rules only,
// no three.js. combat.js calls in here; what is used from there is only used once both have loaded.
import { ARENA, MAX_MOBS, damage, spawn, strike, alive } from './combat.js'

// count: how many one after another; first, gap: when the first one wakes and how long the next one waits, in seconds.
export const GOALS = [
  { kind: 'brazier', count: 3, first: 6, gap: 9 },
  { kind: 'altar', count: 3, first: 8, gap: 10 },
  { kind: 'kiln', count: 1, first: 9, gap: 0 },
  null, // the general is enough
  { kind: 'moon', count: 1, first: 5, gap: 0 },
]
// Fire takes hold while he stands by; leaving it lets it sink again. The ones already burning burn whoever comes near.
export const BRAZIER = { near: 2.9, time: 3.2, sink: 0.12, blast: [7.5, 130], warm: 2.5 }
// An altar calls for as long as it stands. calls: seconds between two calls, and how many come.
export const ALTAR = { hp: 1500, calls: [4.5, 3] }
// Only fire from inside opens the door of the kiln: bodies that blow up, and jars. calls: seconds between two bloats, most at once.
export const KILN = { booms: 4, calls: [5.5, 3] }
// The light wanders; the gate drinks while he stands in it, and at each mark it answers.
export const MOON = { radius: 3.6, time: 24, speed: 1.25, marks: 3, blast: [9, 170] }
export const JARS = 6
export const GIFT = { hp: 25, souls: 20 }
export const SOLID = { brazier: 0.75, altar: 1.15, kiln: 1.9, jar: 0.4 }

// Somewhere with room round it, away from the middle, from rocks and from what already stands.
function place(g, taken, from, to, room) {
  let best = null, most = -1e9
  for (let i = 0; i < 40; i++) {
    const a = g.random() * Math.PI * 2, r = from + g.random() * (to - from), x = Math.cos(a) * r, z = Math.sin(a) * r
    const free = Math.min(...g.blocks.map(([bx, bz, br]) => Math.hypot(bx - x, bz - z) - br - 1.2), Math.hypot(x, z - 8) - 4, ...taken.map((o) => Math.hypot(o.x - x, o.z - z) - room), 3)
    if (free > most) { most = free; best = { x, z } }
    if (free > 0.4) break
  }
  return best
}

const stand = (g, kind, at, hp, scale) => {
  const m = { id: g.nextId++, kind, prop: true, a: 0, ...at, kx: 0, kz: 0, y: 0, vy: 0, hp, max: hp, scale, tall: scale * 2, state: 'stand', t: 0, seed: g.random(), flash: 0, stun: 0, broken: 0, shield: 0, still: 0, fuse: 0, cuts: 0, poise: 0, gone: false }
  g.mobs.push(m)
  return m
}

export function setGoal(g) {
  const G = g.night === null ? null : GOALS[g.night], taken = []
  g.goal = null; g.solid = []
  if (g.night === null) return
  if (G) {
    const items = []
    for (let i = 0; i < G.count; i++) {
      const at = G.kind === 'moon' ? { x: 0, z: 0 } : place(g, taken, 9, 15, 10)
      taken.push(at); items.push({ ...at, a: Math.max(-0.8, Math.min(0.8, Math.atan2(-at.x, -at.z))), // their faces are always turned to the camera
        k: 0, up: false, on: false, t: 0, calls: 0, seed: g.random() })
      if (G.kind === 'brazier') g.solid.push([at.x, at.z, SOLID[G.kind]])
    }
    g.goal = { kind: G.kind, items, wait: G.first, gap: G.gap, done: 0, total: G.count, over: false }
  }
  for (let i = 0; i < JARS; i++) { const at = place(g, taken, 5, 17, 5); taken.push(at); stand(g, 'jar', at, 1, 0.55) }
  // The door is hard to reach for a body that is thrown about: two jars stand ready beside it.
  if (G?.kind === 'kiln') for (const s of [-1, 1]) { const o = g.goal.items[0]; stand(g, 'jar', { x: o.x + Math.sin(o.a + s * 1.25) * 2.9, z: o.z + Math.cos(o.a + s * 1.25) * 2.9 }, 1, 0.55) }
}

// What the player should be doing right now.
export const current = (g) => (g.phase === 'fight' && g.goal && !g.goal.over ? g.goal.items.find((o) => o.up && !o.on) ?? null : null)

function reach(g, o) {
  const p = g.player, G = g.goal
  o.on = true; o.k = 1; o.t = 0; G.done++; G.wait = G.gap
  p.hp = Math.min(p.maxHp, p.hp + GIFT.hp); if (!(p.awake > 0)) p.souls = Math.min(60, p.souls + GIFT.souls)
  if (G.done === G.total) G.over = true
  g.events.push({ type: 'reached', kind: G.kind, x: o.x, z: o.z, done: G.done, total: G.total, over: G.over })
}

// A blow on something that is not alive. Returns nothing; damage() has already made sure it still stands.
export function batter(g, m, amount, source) {
  if (m.kind === 'jar') { m.hp = 0; m.state = 'die'; m.t = 0; m.fuse = source === 'boom' ? 0.16 : 0.07; return }
  if (m.kind === 'kiln' && source !== 'boom') { if (m.flash < 0.1) { m.flash = 0.35; g.events.push({ type: 'clang', x: m.x, z: m.z }) } return }
  const n = m.kind === 'kiln' ? 1 : Math.round(amount * (0.9 + g.random() * 0.2))
  m.hp -= n; m.flash = 1
  g.events.push({ type: 'batter', m, n, source, kind: m.kind, x: m.x, z: m.z })
  if (m.hp > 0) return
  m.state = 'die'; m.t = 0; m.gone = true
  const o = g.goal?.items.find((o) => o.m === m)
  if (o) { g.solid = g.solid.filter(([x, z]) => x !== o.x || z !== o.z); g.events.push({ type: 'crumble', kind: m.kind, x: m.x, z: m.z, a: m.a }); reach(g, o) }
}

export function stepGoals(g, dt) {
  const G = g.goal, p = g.player
  if (!G || p.dead) return
  for (const o of G.items) {
    o.t += dt
    // Lit ones keep the ground round them.
    if (o.on && G.kind === 'brazier' && g.phase !== 'rest' && (o.calls -= dt) <= 0) { o.calls = 0.4; for (const m of g.mobs) if (alive(m) && !m.prop && m.state !== 'rise' && Math.hypot(m.x - o.x, m.z - o.z) < BRAZIER.warm) damage(g, m, 14, 0, 0, 'fire') }
  }
  if (G.over || g.phase !== 'fight') return
  let o = G.items.find((o) => o.up && !o.on)
  if (!o) {
    if ((G.wait -= dt) > 0) return
    o = G.items.find((o) => !o.up); o.up = true; o.t = 0
    if (G.kind === 'altar') { o.m = stand(g, 'altar', { x: o.x, z: o.z, a: o.a }, ALTAR.hp, 1.25); o.calls = 1 }
    if (G.kind === 'kiln') { o.m = stand(g, 'kiln', { x: o.x, z: o.z, a: o.a }, KILN.booms, 1.7); o.calls = 0.5 }
    if (G.kind === 'altar' || G.kind === 'kiln') g.solid.push([o.x, o.z, SOLID[G.kind]])
    if (G.kind === 'moon') { const a = g.random() * 6.28; o.x = Math.cos(a) * 9; o.z = Math.sin(a) * 9; o.way = a; o.mark = 1 }
    g.events.push({ type: 'goal', kind: G.kind, x: o.x, z: o.z, n: G.done, total: G.total })
    return
  }
  const near = Math.hypot(p.x - o.x, p.z - o.z)
  if (G.kind === 'brazier') {
    const was = o.k
    o.k = Math.max(0, Math.min(1, o.k + (near < BRAZIER.near ? dt / BRAZIER.time : -dt * BRAZIER.sink)))
    if (!was && o.k) g.events.push({ type: 'kindling', x: o.x, z: o.z })
    if (o.k < 1) return
    strike(g, o.x, o.z, 0, BRAZIER.blast[0], Math.PI, BRAZIER.blast[1], 14, 'blast')
    g.events.push({ type: 'brazier', x: o.x, z: o.z, r: BRAZIER.blast[0] })
    reach(g, o)
  } else if (G.kind === 'moon') {
    // It wanders round the field, now farther out, now nearer.
    const inside = near < MOON.radius
    o.way += MOON.speed / 9 * dt * (inside ? 1 : 0.35)
    const r = 9 + 4.5 * Math.sin(o.way * 2.3 + o.seed * 6)
    o.x += (Math.cos(o.way) * r - o.x) * dt * 1.2; o.z += (Math.sin(o.way) * r - o.z) * dt * 1.2
    if (inside) o.k = Math.min(1, o.k + dt / MOON.time)
    o.inside = inside
    if (o.k < o.mark / MOON.marks) return
    o.mark++
    strike(g, o.x, o.z, 0, MOON.blast[0], Math.PI, MOON.blast[1], 13, 'moon')
    g.events.push({ type: 'moonburst', x: o.x, z: o.z, r: MOON.blast[0] })
    if (o.k >= 1) reach(g, o)
  } else {
    o.k = 1 - Math.max(0, o.m.hp / o.m.max)
    if ((o.calls -= dt) > 0) return
    const [every, most] = (G.kind === 'altar' ? ALTAR : KILN).calls, kind = G.kind === 'altar' ? 'ghoul' : 'bloat'
    o.calls = every
    if (kind === 'bloat' && g.mobs.filter((m) => m.kind === 'bloat' && alive(m)).length >= most) return
    for (let i = 0; i < (kind === 'bloat' ? 1 : most) && g.mobs.length < MAX_MOBS - 4; i++) spawn(g, false, kind, o)
    g.events.push({ type: 'calling', kind: G.kind, x: o.x, z: o.z })
  }
}
