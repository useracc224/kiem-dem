// What each fighter's moves look like, one function per move or event. vfx.js calls them; the times and distances
// come from combat.js. The knight paints with ink and fire, the mage with the moon, the sun and empty space, the
// swordsman of the dark with black lacquer that has mother-of-pearl along its edges.
import { TAU, U, rand } from './shared.js'
import { NET, SHRINE, ARENA, VOID, PAIR, THORNS, RAIN, PILLAR, SHADOW } from './combat.js'
import { PEARL, ROSE } from './shade.js'
import { LAPIS, RUBY, VIOLA } from './limit.js'
import { DRAKE, SUNLIT } from './drake.js'

export const GOLD = [1.3, 0.56, 0.11], ICE = [0.42, 0.56, 1.1], RED = [1.25, 0.05, 0.08], EMBER = [1.45, 0.4, 0.07], CRIMSON = [1.15, 0.13, 0.1], MOONLIT = [0.35, 0.7, 1.4]
export const AURA = { knight: EMBER, mage: MOONLIT, shade: PEARL, drake: SUNLIT }
const BRONZE = [1.35, 0.85, 0.32], CLAY = [0.62, 0.32, 0.1], FLAME = [1.15, 0.24, 0.035], INK = [0.03, 0.008, 0.014], WHITE = [1.5, 1.45, 1.35]
export const polar = (x, z, r, a) => [x + Math.sin(a) * r, z + Math.cos(a) * r]
// Light adds up: many blows in one frame would turn the screen white and hide what they did. Later ones get less.
const tally = {}
export function nth(name) { const t = U.uTime.value, c = tally[name] ??= { t, n: 0 }; if (t - c.t > 0.09) { c.t = t; c.n = 0 } return c.n++ }

export const rubble = (fx, x, z, n, speed, size, color = [0.42, 0.26, 0.2]) => { for (let i = 0; i < n; i++) { const a = rand(TAU), s = speed * rand(1, 0.35); fx.sprite('shard', x, 0.4, z, rand(0.32, 0.09) * size, rand(1, 0.5), color, { vel: [Math.sin(a) * s, rand(10, 3), Math.cos(a) * s] }) } }
export const dust = (fx, x, z, n, speed, color = [0.16, 0.11, 0.1]) => { for (let i = 0; i < n; i++) { const a = rand(TAU), s = speed * rand(1, 0.4); fx.sprite('smoke', x + Math.sin(a), 0.5, z + Math.cos(a), rand(1.8, 0.9), rand(1.5, 0.8), color, { vel: [Math.sin(a) * s, rand(1.6, 0.3), Math.cos(a) * s], grow: 1.2 }) } }
// Sparks that rise from the ground and gather on somebody.
export const gather = (fx, x, z, n, reach, color, late = 1) => { for (let i = 0; i < n; i++) { const a = rand(TAU), r = rand(reach, 1); fx.spark(x + Math.sin(a) * r, 0.1, z + Math.cos(a) * r, -Math.sin(a) * r * 0.9, rand(5, 1.5), -Math.cos(a) * r * 0.9, rand(1.5, 0.6), color, -1.5, rand(late)) } }
// One thin straight stroke between two places. The camera never turns, so its slant on the picture is known.
const TILT = Math.sin(0.87)
function slit(fx, x0, z0, x1, z1, y, life, color, more) { const dx = x1 - x0, dy = (z0 - z1) * TILT; fx.sprite('cut', (x0 + x1) / 2, y, (z0 + z1) / 2, Math.hypot(dx, dy) * 0.56, life, color, { rot: Math.atan2(dy, dx), ...more }) }
// A four-pointed star: the edge catching the light.
export const star = (fx, x, y, z, size, color, life = 0.2, delay = 0) => { fx.sprite('cut', x, y, z, size, life, color, { rot: 0.12, delay }); fx.sprite('cut', x, y, z, size * 0.55, life, color, { rot: 1.69, delay }) }

// ---------- as a move begins ----------
const DARK = [0.012, 0.016, 0.02]
export const BEGIN = {
  void(fx, e, p, f, view) { gather(fx, p.x, p.z, 120, 11, [0.5, 0.8, 1.5], 0.7); view.shake(0.15) },
  purple(fx, e, p) { gather(fx, p.x, p.z, 70, 8, VIOLA, 0.4) },
  blink(fx, e, p) { fx.dome(p.x, p.z, 1.5, 0.25, [0.08, 0.25, 0.8]); star(fx, p.x, 1.2, p.z, 1.8, [0.6, 0.9, 1.6], 0.14) },
  dash(fx, e, p) {
    fx.sprite('smoke', p.x, 0.4, p.z, 1.1, 0.6, [0.12, 0.13, 0.22], { grow: 1 })
    fx.burstSparks(p.x, 0.5, p.z, 26, 7, EMBER, { dir: e.a + Math.PI, cone: 0.7, up: 0.35, life: 0.5, gravity: 0 }); fx.sprite('blaze', p.x, 0.06, p.z, 2.1, 0.4, EMBER)
  },
  // The face of the drum is drawn on the ground where he is going to stand up, before anybody sees him.
  summon(fx, e, p, f, view) {
    const [x, z] = e.spot
    fx.sprite('sigil', p.x, 0.07, p.z, 2.6, 0.9, [0.5, 0.4, 0.18]); fx.sprite('portal', x, 0.05, z, 4.6, 2.2, [0.55, 0.42, 0.2]); fx.sprite('drum', x, 0.07, z, 4.4, 2.6, BRONZE.map((v) => v * 0.6)); gather(fx, x, z, 70, 7, BRONZE, 0.4); view.shake(0.2)
  },
  net(fx, e, p) { gather(fx, p.x, p.z, 26, 5, RED, 0.12) },
  inferno(fx, e, p, f, view) { const [x, z] = e.spot; fx.sprite('sigil', x, 0.07, z, 9, 1.6, [0.7, 0.15, 0.03]); gather(fx, p.x, p.z, 80, 8, EMBER, 0.45); view.shake(0.2) },
  flare(fx, e, p) { fx.sprite('sigil', p.x, 0.07, p.z, 2.3, 0.8, [0.6, 0.13, 0.03]); gather(fx, p.x, p.z, 40, 5, EMBER, 0.35) },
  shrine(fx, e, p, f, view) { fx.sprite('sigil', p.x, 0.07, p.z, 4.6, 1.3, [0.4, 0.015, 0.02]); gather(fx, p.x, p.z, 130, 10, RED, 0.7); view.shake(0.2) },
  world(fx, e, p, f, view) { gather(fx, p.x, p.z, 90, 9, RED, 0.5); view.shake(0.2) },
  // He sinks into the ground as if it were water.
  fade(fx, e, p) { fx.sprite('portal', p.x, 0.06, p.z, 1.9, 0.7, PEARL.map((v) => v * 0.5)); for (let i = 0; i < 5; i++) fx.sprite('smoke', p.x + rand(0.4, -0.4), rand(1.3, 0.3), p.z + rand(0.4, -0.4), 1, 0.5, DARK, { grow: 0.8, vel: [Math.sin(e.a) * 5, 0.2, Math.cos(e.a) * 5] }) },
  edge3(fx, e, p) { fx.sprite('ring', p.x, 0.07, p.z, 2.2, 0.3, PEARL.map((v) => v * 0.5)) },
  thorns(fx, e, p) { const [x, z] = e.spot; fx.sprite('portal', x, 0.05, z, THORNS.radius + 0.4, 1.8, PEARL.map((v) => v * 0.32)); fx.sprite('portal', p.x, 0.05, p.z, 1.8, 1, PEARL.map((v) => v * 0.4)) },
  nightfall(fx, e, p, f, view) { gather(fx, p.x, p.z, 130, 12, PEARL, 0.7); view.shake(0.15) },
  rain(fx, e) { const [x, z] = e.spot; fx.sprite('ring', x, 0.08, z, RAIN.radius, 0.5, PEARL) },
  pillar(fx, e, p) { const [x, z] = e.spot; fx.sprite('portal', x, 0.06, z, PILLAR.radius + 0.6, 1.2, PEARL.map((v) => v * 0.35)); gather(fx, x, z, 50, PILLAR.pull, PEARL, 0.5) },
  zero(fx, e, p, f, view) { for (let i = 0; i < 260; i++) { const a = rand(TAU), r = rand(20, 4), t = rand(1.2, 0.7); fx.spark(p.x + Math.sin(a) * r, rand(1.4, 0.05), p.z + Math.cos(a) * r, -Math.sin(a) * r * 2, rand(0.8), -Math.cos(a) * r * 2, t, i % 4 ? PEARL : ROSE, 0, rand(0.95)) } },
}

// ---------- as a blow lands ----------
// One brush stroke of black with pearl on its edge. shade: the same from his shadow, thinner and nearly all black.
function stroke(fx, x, z, a, reach, n, shade, i) {
  const dir = n === 2 ? -1 : 1, full = n === 3, y = shade ? 0.75 + 0.5 * i : 1.1, span = full ? 6.25 : 3.5, dim = shade ? 0.42 : 1
  fx.arc(x, y, z, { yaw: a, radius: reach + 0.3, span, life: shade ? 0.3 : 0.36, color: (shade && i ? ROSE : PEARL).map((v) => v * dim), tilt: (full ? 0.05 : 0.13) * dir * (i ? -1 : 1), dir, fat: shade ? 0.2 : 0.36, push: 0.3, ink: true })
  if (shade) return
  fx.arc(x, y - 0.12, z, { yaw: a - 0.12 * dir, radius: reach * 0.86, span: span * 0.9, life: 0.44, color: ROSE.map((v) => v * 0.6), tilt: (full ? 0.05 : 0.13) * dir, dir, fat: 0.26, push: 0.2, ink: true })
  if (!full) for (let k = 0; k < 9; k++) { const q = a + rand(1.5, -1.5), [u, v] = polar(x, z, reach * rand(1, 0.75), q); fx.spark(u, y, v, Math.cos(q) * 6 * dir, rand(1.5), -Math.sin(q) * 6 * dir, 0.4, k % 3 ? PEARL : ROSE, 3) }
}
export const LAND = {
  // The fire leaves the blade; what it does is told by the blast and by every heap it lights.
  flare(fx, e, { f, view }) {
    const x = e.x + f[0] * 1.6, z = e.z + f[1] * 1.6
    for (let i = 0; i < 3; i++) fx.arc(e.x + f[0] * (0.8 + i * 1.3), 1.45, e.z + f[1] * (0.8 + i * 1.3), { yaw: e.a, radius: 1.7 - i * 0.35, span: 5.8, life: 0.3 + i * 0.05, color: FLAME, tilt: 0, pitch: 1.57, dir: 1, fat: 0.22, push: 2 })
    fx.burstSparks(x, 1.4, z, 70, 19, EMBER, { dir: e.a, cone: 0.3, up: 0.2, life: 0.6, gravity: 0 }); fx.burstSparks(e.x, 0.4, e.z, 30, 8, EMBER, { dir: e.a + Math.PI, cone: 0.9, up: 0.5 }); fx.shock(x, z, 0.9); view.shake(0.3)
  },
  shrine(fx, e, { view }) {
    const z = e.z - 7.8
    fx.sprite('crack', e.x, 0.05, z, 8, 5, EMBER); dust(fx, e.x, z + 1, 18, 9, [0.12, 0.04, 0.05]); rubble(fx, e.x, z + 1, 34, 11, 1.4, [0.5, 0.42, 0.34]); view.ink()
    for (let i = 0; i < 10; i++) { const [x, q] = polar(e.x, z, rand(6, 4), i / 10 * TAU); fx.sprite('pillar', x, 0, q, rand(8, 4), rand(1, 0.6), i % 3 ? EMBER : GOLD, { delay: 0.03 + i * 0.02 }) }
  },
  // Nothing moves yet, but the lines are already there, each from one side of the world to the other.
  world(fx, e, { view }) {
    const L = fx.shrine, R = ARENA + 3
    for (const [a, w, late] of [[1.57, 0.42, 0], [0.72, 0.26, 0.05], [2.36, 0.26, 0.09], [1.18, 0.2, 0.13], [1.98, 0.2, 0.16]]) { const at = late ? rand(3, -3) : 0; L.slit(e.x * (late ? 0.4 : 1) + at, e.z - (late ? at : 0), e.a + a, R * 1.4, 1.5, 0, 'cut', w, 0.75 - late, late) }
    for (let i = -4; i <= 4; i++) { const [x, z] = polar(e.x, e.z, i * 4.6, e.a); if (Math.hypot(x, z) < R + 4) { L.slit(x, z, e.a + 1.57 + rand(0.12, -0.12), R, rand(1.9, 0.9), rand(0.5, -0.5), 'cut', 0.17, 0.6, 0.03 * Math.abs(i)); L.slit(x, z, e.a + 1.57 + rand(0.12, -0.12), R * 0.8, 0.06, 0, 'scar', 0.24, 3.4, 0.2) } }
    fx.arc(e.x, 1.3, e.z, { yaw: e.a, radius: 5.5, span: 6.2, life: 0.5, color: RED, tilt: 0.05, dir: -1, fat: 0.3, push: 9 }); fx.shock(e.x, e.z, 1.6); view.shake(0.4)
  },
  // The bird comes down over the whole of the domain.
  inferno(fx, e, { view }) { const [x, z] = e.spot; star(fx, x, 9, z, 6, [1.9, 1, 0.3], 0.3); fx.sprite('blaze', x, 0.07, z, 9, 0.7, EMBER); fx.burstSparks(e.x, 0.5, e.z, 60, 10, EMBER, { up: 0.6 }); fx.shock(x, z, 1.2); view.shake(0.35) },
  // She lays her hand on the air; far away the blue opens.
  blue(fx, e, { tip }) { star(fx, tip.x, tip.y, tip.z, 1.1, LAPIS, 0.16); fx.sprite('glow', tip.x, tip.y, tip.z, 1.4, 0.2, LAPIS) },
  red(fx, e, { palm, view }) { star(fx, palm.x, palm.y, palm.z, 2.2, [1.7, 1.15, 0.5], 0.18); fx.sprite('ring', e.x, 0.08, e.z, 2.6, 0.35, RUBY); fx.burstSparks(palm.x, palm.y, palm.z, 26, 9, RUBY, { dir: e.a, cone: 0.35, up: 0.15, life: 0.35, gravity: 0 }); view.shake(0.2) },
  sweep(fx, e, { view }) { fx.sprite('ring', e.x, 0.08, e.z, 7, 0.7, LAPIS); fx.dome(e.x, e.z, 3, 0.35, [0.3, 0.38, 0.62]); fx.shock(e.x, e.z, 1.2); view.shake(0.3) },
  // Not a step: the picture folds shut in one place and opens in another.
  blink(fx, e, { view }) { fx.dome(e.x, e.z, 1.9, 0.3, [0.1, 0.3, 0.9]); fx.sprite('ring', e.x, 0.08, e.z, 3, 0.4, LAPIS); star(fx, e.x, 1.2, e.z, 2.4, [0.8, 1.1, 1.6], 0.18); fx.shock(e.x, e.z, 0.7); view.punch(0.2) },
  void(fx, e, { view }) {
    fx.sprite('ring', e.x, 0.09, e.z, VOID.radius, 0.7, [0.7, 0.9, 1.5]); fx.sprite('ring', e.x, 0.1, e.z, VOID.radius * 0.6, 0.6, LAPIS, { delay: 0.05 }); fx.dome(e.x, e.z, 9, 0.6, [0.12, 0.3, 0.95]); star(fx, e.x, 1.6, e.z, 7, [1.1, 1.3, 1.7], 0.3)
    fx.burstSparks(e.x, 1.2, e.z, 260, 24, [0.6, 0.85, 1.5], { up: 0.35, life: 1.1, gravity: 0 }); fx.light(1, e.x, 3, e.z, 24, [0.9, 1.5, 3.2], 1.1); fx.shock(e.x, e.z, 2.4); view.shake(0.8); view.punch(1); view.ink()
  },
  lapis(fx, e, { tip }) { const [x, z] = e.spot; star(fx, x, 1.7, z, 3, [0.5, 0.9, 1.6], 0.22); fx.sprite('ring', x, 0.09, z, PAIR.pull * 0.6, 0.5, LAPIS); fx.sprite('glow', tip.x, tip.y, tip.z, 1.4, 0.2, LAPIS); fx.shock(x, z, 1) },
  ruby(fx, e, { palm }) { const [x, z] = e.spot; star(fx, x, 1.7, z, 3, [1.7, 1.1, 0.4], 0.22); fx.sprite('ring', x, 0.09, z, PAIR.pulse[0], 0.5, RUBY); fx.sprite('glow', palm.x, palm.y, palm.z, 1.4, 0.2, RUBY); fx.shock(x, z, 1) },
  purple(fx, e, { view }) {
    const s = Math.sin(e.a), c = Math.cos(e.a), x = e.x + s * 1.6, z = e.z + c * 1.6
    fx.sprite('ring', x, 0.09, z, 7, 0.6, VIOLA); fx.dome(x, z, 4.6, 0.35, [0.5, 0.36, 0.2]); star(fx, x, 1.6, z, 6, [1.5, 1.35, 1.05], 0.22); fx.burstSparks(x, 1.4, z, 170, 20, VIOLA, { dir: e.a + Math.PI, cone: 1.2, up: 0.35, life: 0.8, gravity: 0 }); dust(fx, e.x, e.z, 14, 10, [0.09, 0.08, 0.1])
    fx.light(1, x, 2.5, z, 20, VIOLA.map((v) => v * 1.6), 0.6); fx.shock(x, z, 2.2); view.shake(0.85); view.punch(0.9); view.kick(e.a + Math.PI, 0.9); fx.limit.flare()
  },

  // The blade is ink: every stroke reaches farther than the one before.
  edge1(fx, e, { view }) { stroke(fx, e.x, e.z, e.a, e.reach, 1, 0, 0) },
  edge2(fx, e, { view }) { stroke(fx, e.x, e.z, e.a, e.reach, 2, 0, 0) },
  edge3(fx, e, { view }) { const k = e.boost > 1 ? 1.3 : 1; stroke(fx, e.x, e.z, e.a, e.reach, 3, 0, 0); fx.sprite('ring', e.x, 0.07, e.z, e.reach, 0.35, PEARL.map((v) => v * 0.6)); fx.burstSparks(e.x, 0.9, e.z, 46, 13 * k, PEARL, { up: 0.2, life: 0.4, gravity: 1 }); fx.shock(e.x, e.z, 0.8 * k); view.shake(0.22 * k) },
  fade(fx, e) { fx.sprite('portal', e.x, 0.06, e.z, 1.9, 0.6, PEARL.map((v) => v * 0.5)); for (let i = 0; i < 4; i++) fx.sprite('smoke', e.x + rand(0.4, -0.4), rand(1, 0.2), e.z + rand(0.4, -0.4), 0.9, 0.5, DARK, { grow: 0.9, vel: [0, 2, 0] }) },
  nightfall(fx, e, { view }) {
    fx.sprite('ring', e.x, 0.09, e.z, 11, 0.6, PEARL); fx.dome(e.x, e.z, 7, 0.5, PEARL.map((v) => v * 0.3)); star(fx, e.x, 1.6, e.z, 5, [0.8, 1.4, 1.3], 0.25); dust(fx, e.x, e.z, 14, 11, DARK)
    fx.burstSparks(e.x, 0.6, e.z, 200, 19, PEARL, { up: 0.5, life: 1.1, gravity: 1 }); fx.light(1, e.x, 2.4, e.z, 18, [0.5, 2, 1.8], 0.9); fx.shock(e.x, e.z, 2.2); view.shake(0.8); view.punch(0.9); view.ink()
  },
  rain(fx, e, { palm }) { star(fx, palm.x, palm.y, palm.z, 1.6, [0.7, 1.4, 1.3], 0.18) },
  pillar(fx, e, { tip }) { star(fx, tip.x, tip.y, tip.z, 2, [0.7, 1.4, 1.3], 0.2) },
}
// ---------- what follows from them ----------
export const AFTER = {
  glint(fx, e, { p, tip }) { const big = ['world', 'flare', 'inferno', 'purple', 'comet'].includes(e.name); star(fx, tip.x, tip.y, tip.z, big ? 2.6 : 1.5, { knight: [1.5, 1.2, 0.95], mage: [1.1, 1.3, 1.5], shade: [0.7, 1.5, 1.35], drake: [1.7, 1.3, 0.6] }[p.who], big ? 0.26 : 0.18) },
  // One cut. The line hangs in the air for a blink; the ground keeps it longer.
  slice(fx, e, { p }) {
    const n = nth(e.source), shred = e.source === 'shred', w = shred ? 0.1 : 0.15 + 0.05 * p.flow, y = rand(1.5, 0.8), tilt = rand(0.7, -0.7)
    fx.shrine.slit(e.x, e.z, e.a, e.half * 1.25, y, tilt, 'cut', w * (e.n ? 1 : 0.75), shred ? 0.24 : 0.3)
    if (!shred || n < 1) fx.shrine.slit(e.x, e.z, e.a, e.half, 0.06, 0, 'scar', 0.17, shred ? 1 : 1.7)
    if (e.n && n < 3) fx.burstSparks(e.x, y, e.z, shred ? 5 : 9, 9, n % 2 ? RED : [1.3, 0.9, 0.7], { dir: e.a, cone: 0.35, up: 0.35, life: 0.35, gravity: 6 })
    if (!shred && n < 1) fx.shock(e.x, e.z, 0.3)
  },
  // The palm on the ground: a net of cuts runs out from it over everything that stands there.
  net(fx, e, { p, view }) {
    const { x, z, r } = e, L = fx.shrine
    for (const q of [0.45, 0.45 + Math.PI / 2]) for (let i = -5; i <= 5; i++) { const o = i / 5.4 * r, half = Math.sqrt(Math.max(1, r * r - o * o)), a = x + Math.cos(q) * o, b = z - Math.sin(q) * o, late = 0.02 * Math.abs(i); L.slit(a, b, q, half, 0.1, 0, 'cut', 0.17, 0.5, late); L.slit(a, b, q, half, 0.05, 0, 'scar', 0.2, 2.6, late) }
    for (let i = 0; i < 8; i++) { const [a, b] = polar(x, z, r * rand(0.9, 0.3), i / 8 * TAU); L.slit(a, b, rand(TAU), 1.7, rand(1.7, 0.8), rand(1, -1), 'cut', 0.15, 0.4, rand(0.12)) }
    fx.burstSparks(x, 0.3, z, 90, 15, RED, { up: 0.5, gravity: 7, life: 0.8 }); fx.sprite('blaze', x, 0.07, z, 3.4, 0.35, RED); rubble(fx, x, z, 12, 9, 0.7); fx.shock(x, z, 1.5); fx.light(1, x, 1.4, z, r + 3, [2.4, 0.16, 0.14], 0.5); view.shake(0.55); view.punch(0.3)
  },
  // The giant stands up through the drum in the ground.
  summon(fx, e, { view }) {
    const { x, z } = e
    fx.sprite('crack', x, 0.05, z, 5, 3, CLAY); fx.dome(x, z, 5, 0.5, [0.8, 0.5, 0.2]); fx.burstSparks(x, 0.5, z, 170, 15, BRONZE, { up: 0.9, life: 1.1 }); rubble(fx, x, z, 26, 11, 1.4); dust(fx, x, z, 14, 8, [0.09, 0.07, 0.07]); fx.light(1, x, 2.4, z, 17, [2.6, 1.6, 0.6], 1.2); fx.shock(x, z, 2.2); view.shake(0.9); view.punch(0.5)
    for (let i = 0; i < 8; i++) { const [a, b] = polar(x, z, 3.6, i / 8 * TAU); fx.sprite('pillar', a, 0, b, rand(7, 4), rand(1, 0.6), i % 2 ? BRONZE : GOLD, { delay: 0.05 + i * 0.05 }) }
  },
  leave(fx, e) { fx.sprite('portal', e.x, 0.05, e.z, 4, 1.6, [0.55, 0.42, 0.2]); fx.burstSparks(e.x, 2, e.z, 90, 6, BRONZE, { up: 1.3, life: 1.6, gravity: -1.5 }); for (let i = 0; i < 7; i++) fx.sprite('smoke', e.x + rand(1, -1), rand(3, 0.5), e.z + rand(1, -1), 1.5, 1.2, [0.06, 0.05, 0.05], { grow: 1, vel: [0, 1.6, 0], delay: rand(0.5) }) },
  // One stroke of the drum behind him: he is stronger from here on.
  drumbeat(fx, e, { view }) { fx.summons.struck(); fx.sprite('drum', e.x, 0.08, e.z, 3.4 + 0.5 * e.n, 0.8, BRONZE.map((v) => v * 0.7)); star(fx, e.x, 5.4, e.z, 4, [1.7, 1.3, 0.6], 0.3); fx.burstSparks(e.x, 4.8, e.z, 60, 10, BRONZE, { up: 0.3, life: 0.8 }); fx.shock(e.x, e.z, 1.1); fx.light(1, e.x, 4, e.z, 13, [2.4, 1.6, 0.6], 0.5); view.shake(0.25) },
  swipe(fx, e) { if (e.act === 'leap') { dust(fx, e.x, e.z, 8, 7, [0.1, 0.08, 0.08]); fx.sprite('crack', e.x, 0.05, e.z, 2.6, 1.6, CLAY, { delay: 0.2 }) } },
  maul(fx, e, { view }) {
    const { x, z, a, r } = e, h = [Math.sin(a), Math.cos(a)], own = [x - h[0] * 2.3, z - h[1] * 2.3]
    if (e.act === 'cleave') {
      const d = e.part === 1 ? -1 : 1
      fx.arc(own[0], 1.7, own[1], { yaw: a, radius: r + 1.6, span: 3.3, life: 0.3, color: [1.05, 0.85, 0.7], tilt: 0.16 * d, dir: d, fat: 0.2, push: 0.6 }); fx.arc(own[0], 1.5, own[1], { yaw: a, radius: r + 1.1, span: 3.3, life: 0.45, color: RED, tilt: 0.16 * d, dir: d, fat: 0.3, push: 1 })
      for (let i = 0; i < 1 + e.k; i++) fx.shrine.slit(x + h[0] * i, z + h[1] * i, a + 1.57 + 0.2 * d, r * 1.1, 1.2 + 0.3 * i, 0.5 * d, 'cut', 0.17, 0.32, 0.03 * i); fx.sprite('scar', own[0], 0.05, own[1], r + 1, 0.9, FLAME, { rot: -a }); fx.shock(x, z, 0.9); view.shake(0.3)
    } else {
      const big = e.act === 'leap'
      fx.sprite('crack', x, 0.05, z, r * 1.1, 2.2, CLAY); fx.sprite('ring', x, 0.07, z, r + 0.8, 0.4, BRONZE); fx.dome(x, z, r * 0.8, 0.35, [0.8, 0.5, 0.2]); rubble(fx, x, z, big ? 24 : 16, 11, 1.2); dust(fx, x, z, 10, 8, [0.13, 0.1, 0.09]); fx.burstSparks(x, 0.4, z, 80, 13, BRONZE, { up: 0.75, life: 0.8 }); fx.light(1, x, 1.5, z, 12, [2.4, 1.4, 0.5], 0.45); fx.shock(x, z, 1.7); view.shake(big ? 0.7 : 0.55)
      if (!big) for (let i = 0; i < 4; i++) fx.sprite('pillar', x + h[0] * i * 1.2, 0, z + h[1] * i * 1.2, rand(5, 3), 0.5, i % 2 ? BRONZE : GOLD, { delay: i * 0.03 })
    }
    if (e.n) fx.burstSparks(x, 1.3, z, 34, 11, RED, { dir: a, cone: 1, up: 0.7, gravity: 9, life: 0.7 })
  },
  shed(fx, e) { const n = nth('shed'); if (n < 4) for (let i = 0; i < 7; i++) fx.spark(e.x + rand(0.4, -0.4), rand(1.3, 0.3), e.z + rand(0.4, -0.4), rand(1.6, -1.6), rand(2.5, 0), rand(1.6, -1.6), rand(1.1, 0.6), i % 3 ? [0.5, 0.05, 0.04] : EMBER, 4) },
  // One heap goes up. The first few in a row get everything, the rest a flame each.
  heap(fx, e, { view }) {
    const n = nth('heap'), k = e.big ? 1.5 : 1, { x, z } = e
    if (n < 9) fx.sprite('pillar', x, 0, z, rand(5, 3) * k, rand(0.6, 0.42), n % 3 ? FLAME : EMBER); if (n < 4) fx.sprite('blaze', x, 0.07, z, 2.5 * k, 0.4, FLAME); if (n < 6) fx.sprite('crack', x, 0.05, z, 1.8 * k, 1.5, [0.9, 0.2, 0.03])
    for (let i = 0; i < 3; i++) fx.sprite('flame', x + rand(0.8, -0.8) * k, 0, z + rand(0.8, -0.8) * k, rand(2.4, 1.2) * k, rand(0.8, 0.5), [1.3, 0.26, 0.04], { delay: i * 0.03 })
    fx.burstSparks(x, 0.4, z, n < 3 ? 30 : 9, 10, n % 3 ? EMBER : GOLD, { up: 0.9, life: 0.8 }); if (n < 5) fx.sprite('smoke', x, 0.6, z, 1.3 * k, 0.9, [0.09, 0.045, 0.045], { grow: 1.2, vel: [rand(2, -2), 2.4, rand(2, -2)] })
    if (n < 1) { fx.light(2, x, 1.5, z, 9 * k, [3, 1, 0.16], 0.4); fx.shock(x, z, 0.9); view.shake(0.34) }
  },
  blast(fx, e, { view }) {
    const { x, z } = e, R = e.r, k = e.great ? 1.6 : Math.min(1, e.n / 10)
    fx.sprite('crack', x, 0.05, z, R * 1.15, 2.4, [1.1, 0.26, 0.04]); fx.sprite('blaze', x, 0.07, z, R * 1.25, 0.5, FLAME); fx.dome(x, z, R, 0.35, [0.7, 0.13, 0.02]); fx.sprite('splash', x, 1.3, z - 0.4, 2.6 + k, 0.4, EMBER); fx.sprite('pillar', x, 0, z - 0.8, 8 + 4 * k, 0.6, EMBER)
    for (let i = 0; i < 12; i++) { const [a, b] = polar(x, z, R * rand(0.8, 0.35), i / 12 * TAU + rand(0.4)); fx.sprite('pillar', a, 0, b, rand(5, 2.8), rand(0.7, 0.45), FLAME, { delay: 0.04 + rand(0.06) }) }
    dust(fx, x, z, 12, 8, [0.15, 0.08, 0.08]); rubble(fx, x, z, 18, 10, 0.8, [0.42, 0.25, 0.2]); fx.burstSparks(x, 0.5, z, 150, 15, EMBER, { up: 0.75, life: 0.95 }); fx.light(1, x, 1.8, z, 14 + 5 * k, [2.8, 0.8, 0.12], 0.8); fx.shock(x, z, 1.7); view.shake(0.6 + 0.4 * k); view.punch(0.3 + 0.3 * k)
  },
  sever(fx, e, { p }) {
    const { m } = e, y = 1.1 * m.scale + m.y, n = nth('sever'), dim = n < 5 ? 1 : 0.6, w = m.scale * (e.great ? 1.5 : 1.1)
    if (n < 26) for (const r of e.great ? [0.7, -0.6] : [rand(1.2, -1.2)]) fx.sprite('cut', m.x, y, m.z, 2.3 * w, e.great ? 0.5 : 0.36, e.great ? [1.7, 0.2, 0.15] : [1.6 * dim, 0.5 * dim, 0.25 * dim], { rot: r })
    fx.burstSparks(m.x, y, m.z, n < 8 ? 14 : 5, 9, RED, { dir: p.a + 1.3, cone: 0.5, up: 0.8, gravity: 9, life: 0.7 })
    if (e.great && n < 12) { fx.sprite('pillar', m.x, 0, m.z, rand(8, 5), rand(0.8, 0.5), RED); fx.sprite('smoke', m.x, 0.8, m.z, 1.3, 1, INK, { grow: 1.3, vel: [rand(4, -4), 1, rand(4, -4)] }) }
  },
  open(fx, e, { p, view }) {
    fx.burstSparks(p.x, 1.2, p.z, 320, 30, RED, { up: 0.3, life: 1.2 }); fx.light(2, p.x, 2.5, p.z, 26, [1.7, 0.1, 0.13], 1.6); fx.shock(p.x, p.z, 2.4); view.shake(1.1); view.punch(1); view.ink(); view.cleave(p.a + Math.PI / 2 - 0.12)
  },
  awake(fx, e, { view }) {
    if (e.who === 'knight') { fx.burstSparks(e.x, 0.5, e.z, 160, 18, RED, { up: 0.5, life: 1.1 }); fx.light(1, e.x, 2, e.z, 18, [2.6, 0.16, 0.12], 1.1); fx.shock(e.x, e.z, 2.1); view.shake(0.9); view.punch(0.9); return }
    // The void and the night speak for themselves.
  },
  asleep(fx, e, { p }) { if (['world', 'purple', 'zero', 'comet'].includes(p.move)) return; fx.sprite('ring', p.x, 0.07, p.z, 4, 0.7, AURA[e.who]); fx.burstSparks(p.x, 1.2, p.z, 60, 5, AURA[e.who], { up: 1.2, life: 1.2, gravity: -1 }); for (let i = 0; i < 5; i++) fx.sprite('smoke', p.x + rand(0.6, -0.6), rand(1.8, 0.6), p.z + rand(0.6, -0.6), 1, 1, [0.05, 0.04, 0.05], { grow: 1, vel: [0, 1.5, 0] }) },
  // The blow stops in the air, a hand's breadth from her.
  ward(fx, e, { p, view }) { fx.limit.ward(e.a, e.broken); const [x, z] = polar(p.x, p.z, 0.9, e.a); fx.burstSparks(x, 1.2, z, e.broken ? 60 : 12, e.broken ? 10 : 5, [0.6, 0.9, 1.6], { up: 0.5, life: 0.5, gravity: 3 }); if (e.broken) { fx.sprite('ring', p.x, 0.08, p.z, 3.4, 0.5, [0.6, 0.85, 1.5]); view.shake(0.4) } },
  ripe(fx, e) { fx.sprite('ring', e.x, 0.09, e.z, 3.2, 0.35, [0.5, 0.9, 1.6]); star(fx, e.x, 1.3, e.z, 2.2, [0.6, 1, 1.6], 0.2) },
  burst(fx, e, { view }) {
    const n = nth('burst'), { x, z, k, r } = e
    fx.sprite('ring', x, 0.08, z, r + 0.8, 0.45, LAPIS); star(fx, x, 1.2, z, 1.8 + 2.4 * k, [0.55, 0.9, 1.6], 0.2); fx.burstSparks(x, 1.1, z, Math.round(24 + 80 * k), 10 + 7 * k, LAPIS, { dir: e.a, cone: 0.9, up: 0.4, life: 0.7, gravity: 2 }); fx.shock(x, z, 0.6 + 1.1 * k)
    if (k > 0.4 && !n) { fx.dome(x, z, r * 0.9, 0.35, [0.32, 0.4, 0.68]); dust(fx, x, z, 9, 7, [0.07, 0.1, 0.22]); rubble(fx, x, z, 10, 9, 0.7, [0.25, 0.3, 0.45]); fx.light(1, x, 1.6, z, 9, LAPIS.map((v) => v * 2), 0.35); view.shake(0.2 + 0.4 * k); view.kick(e.a, 0.5 * k) }
  },
  // Everything leaves this place at once.
  repel(fx, e, { view }) {
    const n = nth('repel'), { x, z, r } = e
    fx.sprite('ring', x, 0.09, z, r + 1.4, 0.4, RUBY); fx.sprite('crack', x, 0.05, z, r * 0.9, 2.2, [1.5, 0.62, 0.1]); fx.burstSparks(x, 1.1, z, 90, 17, RUBY, { up: 0.35, life: 0.6, gravity: 2 })
    if (n) return
    fx.dome(x, z, r * 0.95, 0.32, [0.95, 0.07, 0.03]); star(fx, x, 1.3, z, 3.6, [1.8, 0.8, 0.55], 0.2); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU + rand(0.3); fx.sprite('smoke', x + Math.sin(a), 0.5, z + Math.cos(a), rand(1.1, 0.6), rand(0.7, 0.4), [0.14, 0.05, 0.05], { vel: [Math.sin(a) * 13, 0.8, Math.cos(a) * 13], grow: 1 }) }
    rubble(fx, x, z, 14, 12, 0.8); fx.light(1, x, 1.6, z, 11, RUBY.map((v) => v * 1.9), 0.4); fx.shock(x, z, 1.7); view.shake(0.5); view.punch(0.3)
  },
  erase(fx, e) { const s = Math.cos(e.a), c = -Math.sin(e.a); for (const d of [1, -1]) { const x = e.x + s * e.r * d, z = e.z + c * e.r * d; for (let i = 0; i < 5; i++) fx.spark(x, rand(0.6, 0.1), z, s * d * rand(6, 1), rand(5, 1), c * d * rand(6, 1), rand(0.9, 0.4), i % 2 ? VIOLA : LAPIS, 3); fx.sprite('smoke', x, 0.5, z, rand(1.5, 0.9), rand(1, 0.6), [0.07, 0.065, 0.08], { vel: [s * d * 5, 1.4, c * d * 5], grow: 1.1 }) } if (nth('erase') < 1) fx.shock(e.x, e.z, 0.9) },
  // His shadow does the stroke again.
  echo(fx, e, { view }) { const n = Number(e.name[4]); stroke(fx, e.x, e.z, e.a, e.reach, n, 1, e.i); if (e.n && nth('echo') < 2) fx.sprite('smoke', e.x, 0.6, e.z, 0.9, 0.45, DARK, { grow: 1 }) },
  passed(fx, e) {
    const [x, z] = e.from, [a, b] = e.to
    slit(fx, x, z, a, b, 0.25, 0.42, PEARL); for (let i = 0; i < 8; i++) { const u = i / 7; fx.sprite('smoke', x + (a - x) * u, 0.2, z + (b - z) * u, 0.8, 0.55, DARK, { grow: 0.6, delay: u * 0.08 }); fx.spark(x + (a - x) * u, 0.1, z + (b - z) * u, rand(1, -1), rand(3, 1), rand(1, -1), 0.6, i % 3 ? PEARL : ROSE, 3) }
  },
  late(fx, e, { view }) { const n = nth('late'); if (n > 11) return; fx.sprite('cut', e.x, 1.1, e.z, 2.6, 0.24, [0.6, 1.5, 1.35], { rot: rand(1.2, 0.3) * (n % 2 ? 1 : -1) }); fx.burstSparks(e.x, 1.1, e.z, 8, 8, PEARL, { up: 0.6, life: 0.4 }); if (!n) view.shake(0.18) },
  thorns(fx, e, { view }) {
    const { x, z, r } = e
    fx.shade.thicket(x, z, r, e.decoy ? 0.75 : THORNS.again[0] + 0.1); fx.sprite('crack', x, 0.05, z, r + 0.8, 2.4, PEARL.map((v) => v * 0.8)); fx.sprite('ring', x, 0.08, z, r + 1, 0.35, PEARL); dust(fx, x, z, 9, 6, DARK); rubble(fx, x, z, 12, 9, 0.7, [0.08, 0.1, 0.11]); fx.burstSparks(x, 0.3, z, 60, 11, PEARL, { up: 1, life: 0.7 }); fx.light(1, x, 1.4, z, r + 5, [0.4, 1.7, 1.5], 0.5); fx.shock(x, z, 1.4); view.shake(0.45)
  },
  // They hold for a breath, and then every one of them flies apart.
  shards(fx, e, { view }) { const { x, z, r } = e; for (let i = 0; i < 34; i++) { const [a, b] = polar(x, z, r * Math.sqrt(Math.random()), rand(TAU)), l = Math.hypot(a - x, b - z) || 1; fx.sprite('shard', a, rand(1.6, 0.4), b, rand(0.42, 0.14), rand(0.8, 0.4), i % 3 ? [0.07, 0.1, 0.11] : PEARL, { vel: [(a - x) / l * rand(13, 5), rand(6, 1), (b - z) / l * rand(13, 5)] }) } fx.burstSparks(x, 1, z, 90, 14, PEARL, { up: 0.4, life: 0.6 }); fx.shock(x, z, 1.3); view.shake(0.35) },
  brim(fx, e, { p, tip }) { star(fx, tip.x, tip.y, tip.z, 3, [0.8, 1.6, 1.45], 0.24); fx.sprite('ring', p.x, 0.08, p.z, 2.6, 0.4, PEARL) },
  ray(fx, e, { view }) {
    const s = Math.sin(e.a), c = Math.cos(e.a), k = e.k
    fx.shade.ray(e.x, e.z, e.a, e.w, k); star(fx, e.x + s * 1.4, 1.2, e.z + c * 1.4, 2 + 2.6 * k, [0.8, 1.6, 1.45], 0.2); fx.shock(e.x + s * 2, e.z + c * 2, 0.8 + 1.2 * k); view.shake(0.25 + 0.6 * k); view.punch(0.15 + 0.6 * k); view.kick(e.a + Math.PI, 0.3 + 0.7 * k)
    for (let i = 0; i < 10 + 26 * k; i++) { const d = rand(22, 1), q = rand(1, -1) > 0 ? 1 : -1; fx.spark(e.x + s * d + c * e.w * q, rand(1.4, 0.3), e.z + c * d - s * e.w * q, c * q * rand(7, 2) + s * 6, rand(4, 1), -s * q * rand(7, 2) + c * 6, 0.7, i % 3 ? PEARL : ROSE, 4) }
    if (k > 0.5) { for (let i = 1; i < 9; i++) fx.sprite('crack', e.x + s * i * 2.4, 0.05, e.z + c * i * 2.4, 1.7, 2, PEARL.map((v) => v * 0.8), { delay: i * 0.008 }); fx.light(1, e.x + s * 6, 1.8, e.z + c * 6, 17, [0.5, 2.1, 1.9], 0.5) }
  },
  falling(fx, e) { fx.shade.fall(e.x, e.z) },
  drop(fx, e, { view }) { const n = nth('drop'); fx.sprite('ring', e.x, 0.07, e.z, 1.5, 0.25, PEARL); fx.burstSparks(e.x, 0.3, e.z, 9, 8, PEARL, { up: 0.9, life: 0.4 }); if (e.n) fx.sprite('shard', e.x, 0.4, e.z, 0.24, 0.6, [0.08, 0.1, 0.11], { vel: [rand(6, -6), 6, rand(6, -6)] }); if (!n) view.shake(0.14) },
  pillar(fx, e) { gather(fx, e.x, e.z, 60, PILLAR.pull + 1, PEARL, 0.3) },
  column(fx, e, { view }) { const { x, z, r } = e; fx.shade.column(x, z); fx.sprite('crack', x, 0.05, z, r + 1.6, 2.8, PEARL); fx.sprite('ring', x, 0.08, z, r + 2.6, 0.45, PEARL); fx.sprite('ring', x, 0.09, z, r + 1, 0.35, ROSE, { delay: 0.06 }); dust(fx, x, z, 12, 9, DARK); rubble(fx, x, z, 22, 12, 1, [0.08, 0.1, 0.11]); fx.burstSparks(x, 0.4, z, 130, 13, PEARL, { up: 1.3, life: 1 }); fx.shock(x, z, 1.9); view.shake(0.7); view.punch(0.5) },
  // No thunder: the sun opens, and it is already past you.
  zero(fx, e, { view }) { star(fx, e.x, 0.8, e.z, 9, [1, 1.6, 1.5], 0.3); fx.burstSparks(e.x, 0.6, e.z, 300, 30, PEARL, { up: 0.3, life: 1.2, gravity: 1 }); fx.light(1, e.x, 3, e.z, 26, [0.7, 2.4, 2.1], 1.3); fx.shock(e.x, e.z, 2.6); view.shake(1.2); view.punch(1); view.ink() },
}

// ---------- while a move lasts, and while a fighter is awake ----------
// The dragon-man's are written down with the things he leaves in the air.
Object.assign(BEGIN, DRAKE.begin); Object.assign(LAND, DRAKE.land); Object.assign(AFTER, DRAKE.after)
export function during(fx, g, dt, hero) {
  const p = g.player, often = (k) => Math.random() < dt * k, tip = hero.tip
  // Flames run up the drawn blade; then the fire is on its way and drags a burning tail.
  if ((p.move === 'flare' || p.move === 'inferno') && p.mt > 0.12 && p.mt < 0.62) {
    const k = p.mt / 0.62
    for (let i = Math.floor(dt * (80 + 160 * k) + Math.random()); i > 0; i--) { const d = rand(1.5, 0.1), h = hero.hand, a = hero.dir; fx.spark(h.x + a.x * d, h.y + a.y * d, h.z + a.z * d, rand(0.9, -0.9) - a.x * 3, rand(2.4, 0.4), rand(0.9, -0.9) - a.z * 3, 0.4, i % 3 ? EMBER : GOLD, -1.5) }
    if (often(34)) fx.sprite('glow', tip.x, tip.y, tip.z, 0.6 + 0.9 * k, 0.1, FLAME); if (often(14)) fx.sprite('flame', p.x + rand(0.8, -0.8), 0, p.z + rand(0.8, -0.8), rand(1.3, 0.7), 0.4, [1.4, 0.32, 0.05])
    fx.hold(3, tip.x, 1.5, tip.z, 6 + 4 * k, [1.8 * k, 0.42 * k, 0.06 * k])
  }
  // Light runs along the ground and up into the drawn blade; the fuller it is, the more of it.
  if (g.ray && p.mt > 0.12) {
    const k = g.ray.k, h = hero.hand, a = hero.dir
    for (let i = Math.floor(dt * (60 + 170 * k) + Math.random()); i > 0; i--) { const q = rand(TAU), r = rand(2.6, 1.2); fx.spark(tip.x + Math.sin(q) * r, rand(2.6, 0.1), tip.z + Math.cos(q) * r, -Math.sin(q) * r * 3.4, rand(0.5, -0.5), -Math.cos(q) * r * 3.4, 0.3, i % 4 ? PEARL : ROSE, 0) }
    if (often(30)) { const d = rand(1.3, 0.2); fx.sprite('glow', h.x + a.x * d, h.y + a.y * d, h.z + a.z * d, 0.35 + 0.45 * k, 0.1, PEARL.map((v) => v * (0.35 + 0.25 * k))) }
    if (k >= 1 && often(9)) star(fx, tip.x, tip.y, tip.z, 1.1, [0.5, 1.1, 1], 0.1)
    fx.hold(3, tip.x, 1.5, tip.z, 5 + 4 * k, [0.1 + 0.2 * k, 0.5 + 0.7 * k, 0.45 + 0.65 * k])
  }
  // Before the end nothing is heard, and the sword hangs over a point of light.
  if (p.move === 'zero' && p.hit === 0 && often(22)) fx.sprite('glow', p.x, 0.4 + 1.2 * Math.min(1, p.mt), p.z + 0.3, 0.6 + p.mt, 0.16, PEARL)
  if (!(p.awake > 0) || p.who === 'mage' || p.who === 'drake') return
  const c = p.who === 'knight' ? RED : PEARL
  for (let i = Math.floor(dt * 46 + Math.random()); i > 0; i--) { const a = rand(TAU), r = rand(0.7, 0.25); fx.spark(p.x + Math.sin(a) * r, rand(2, 0.1), p.z + Math.cos(a) * r, rand(0.7, -0.7), rand(3.2, 1), rand(0.7, -0.7), 0.8, i % 4 ? c : WHITE, -1.4) }
  if (p.who === 'knight') { if (often(9)) fx.sprite('flame', p.x + rand(0.7, -0.7), 0, p.z + rand(0.7, -0.7) - 0.2, rand(1.5, 0.8), 0.55, [1.35, 0.1, 0.05]); if (often(6)) fx.sprite('smoke', p.x, 0.4, p.z, 0.9, 0.9, INK, { grow: 0.9, vel: [rand(1, -1), 1.4, rand(1, -1)] }) }
  else if (often(10)) fx.sprite('smoke', p.x + rand(0.5, -0.5), 0.3, p.z + rand(0.5, -0.5), 0.9, 0.9, DARK, { grow: 0.9, vel: [rand(1, -1), 1.6, rand(1, -1)] })
}
