// Fight rules only: no three.js here, so check.mjs can run them in Node.
import { setGoal, stepGoals, batter } from './goals.js'
export const ARENA = 23
export const MAX_MOBS = 160
const TAU = Math.PI * 2
const CELL = 2, DIM = 32

// t: clip length; hits: [time, reach, half angle, damage, push]; next: when the following move may cut in;
// go: [from, to, metres] carries the body along the aim; glint: when the blade flashes before a blow;
// lock: not even a dash cuts it short.
export const MOVES = {
  // The knight cuts from afar: a small sign of the hand, and somewhere a body comes apart. walk: how fast the feet still
  // go while the hand is busy.
  cut1: { t: 0.36, next: 0.2, hits: [[0.1, 0]], walk: 0.8, then: 'cut2' },
  cut2: { t: 0.36, next: 0.2, hits: [[0.1, 0]], walk: 0.8, then: 'cut3' },
  cut3: { t: 0.36, next: 0.2, hits: [[0.1, 0]], walk: 0.8, then: 'cut1' },
  dash: { t: 0.36, next: 0.25, hits: [], go: [0, 0.27, 5.6], safe: [0, 0.32], cd: 0.75, lock: true },
  // He joins his hands and something far bigger stands up. Inside the domain the same button lays a net of cuts instead.
  summon: { t: 0.95, next: 0.6, hits: [[0.42, 0]], safe: [0, 0.6], cd: 20 },
  net: { t: 0.8, next: 0.46, hits: [[0.24, 0]], safe: [0.02, 0.5], cd: 2.4 },
  // The sword is drawn back like an arrow; the bird of fire drags everybody along and lights what the cuts have left on the ground.
  flare: { t: 1.15, next: 0.8, hits: [[0.6, 0]], walk: 0.3, safe: [0.4, 0.85], cd: 5, glint: 0.42 },
  // Inside the domain it comes down from above on the whole of it.
  inferno: { t: 1.15, next: 0.8, hits: [[0.6, 0]], safe: [0.1, 0.9], cd: 3.6, glint: 0.42 },
  shrine: { t: 1.7, next: 1.45, hits: [[1.05, 7, Math.PI, 70, 11]], safe: [0, 1.7], lock: true },
  world: { t: 1.7, next: 1.45, hits: [[0.85, 0]], safe: [0, 1.7], glint: 0.55, lock: true },
  // The mage. Blue draws in, red throws out. keep: where the clip waits while the button stays down.
  blue: { t: 0.66, next: 0.44, hits: [[0.1, 0]], walk: 0.8, keep: 0.3 },
  red: { t: 0.62, next: 0.38, hits: [[0.2, 0]], walk: 0.5, cd: 3.5, glint: 0.08 },
  sweep: { t: 1, next: 0.6, hits: [[0.34, 0]], walk: 0.4, safe: [0.1, 0.5], cd: 9 },
  blink: { t: 0.4, next: 0.24, hits: [[0.08, 0]], safe: [0, 0.36], cd: 1.1, lock: true },
  void: { t: 1.6, next: 1.35, hits: [[0.95, 0]], safe: [0, 1.6], lock: true },
  // Inside the domain the two are set down one by one; as soon as both hang there, they become the third.
  lapis: { t: 0.56, next: 0.32, hits: [[0.18, 0]], walk: 0.6, safe: [0, 0.5], cd: 2.2 },
  ruby: { t: 0.56, next: 0.32, hits: [[0.18, 0]], walk: 0.6, safe: [0, 0.5], cd: 2.2 },
  purple: { t: 1.45, next: 1.15, hits: [[0.8, 0]], safe: [0, 1.45], glint: 0.56, lock: true },
  // The swordsman of the dark. The ink of his blade runs longer with every stroke, and his shadow repeats what he did.
  edge1: { t: 0.44, next: 0.24, hits: [[0.12, 4.2, 1.7, 40, 4]], go: [0.03, 0.14, 0.9], then: 'edge2' },
  edge2: { t: 0.44, next: 0.24, hits: [[0.12, 5, 1.7, 46, 5]], go: [0.03, 0.14, 0.9], then: 'edge3' },
  edge3: { t: 0.72, next: 0.48, hits: [[0.26, 6.2, Math.PI, 78, 9]], go: [0.12, 0.3, 1.2], glint: 0.1, then: 'edge1' },
  fade: { t: 0.4, next: 0.27, hits: [[0.24, 0]], go: [0.05, 0.22, 7.5], safe: [0, 0.36], cd: 0.9, lock: true },
  thorns: { t: 0.86, next: 0.5, hits: [[0.26, 0]], safe: [0.05, 0.45], cd: 6 },
  // keep: light runs into the blade for as long as the button stays down.
  ray: { t: 1.05, next: 0.78, hits: [[0.54, 0]], walk: 0.4, keep: 0.42, safe: [0.46, 0.8], cd: 4.5 },
  nightfall: { t: 1.6, next: 1.35, hits: [[0.92, 7, Math.PI, 70, 11]], safe: [0, 1.6], lock: true },
  rain: { t: 0.84, next: 0.46, hits: [[0.3, 0]], safe: [0.02, 0.5], cd: 2.8 },
  pillar: { t: 0.95, next: 0.6, hits: [[0.34, 0]], safe: [0.05, 0.6], cd: 3.4, glint: 0.2 },
  // The dragon-man: a wide cut, the same way back, then off the ground and down, and the qi of the blow runs on ahead.
  fang1: { t: 0.46, next: 0.26, hits: [[0.13, 4.3, 1.5, 50, 6]], go: [0.04, 0.16, 1.1], then: 'fang2' },
  fang2: { t: 0.46, next: 0.26, hits: [[0.13, 4.5, 1.5, 56, 6]], go: [0.04, 0.16, 1.1], then: 'fang3' },
  fang3: { t: 0.9, next: 0.6, hits: [[0.4, 4, Math.PI, 95, 11]], go: [0.1, 0.4, 2.6], glint: 0.2, safe: [0.14, 0.4], then: 'fang1' },
  // One beat of the wings carries him over their heads; struck once more up there, he comes down point first.
  soar: { t: 0.48, next: 0.37, hits: [[0.36, 3.4, Math.PI, 45, 10]], go: [0.05, 0.36, 6.5], safe: [0, 0.42], cd: 0.95, lock: true },
  dive: { t: 0.78, next: 0.5, hits: [[0.26, 4.8, Math.PI, 135, 13]], go: [0.04, 0.26, 3.4], safe: [0, 0.36], lock: true, then: 'fang1' },
  // The sword becomes eight that circle him; asked again, they all leave at once.
  swords: { t: 0.72, next: 0.42, hits: [[0.3, 0]], walk: 0.6, safe: [0.05, 0.4], cd: 0.5 },
  volley: { t: 0.6, next: 0.36, hits: [[0.17, 0]], walk: 0.4, cd: 7 },
  breath: { t: 1.1, next: 0.72, hits: [[0.44, 0]], walk: 0.4, keep: 0.5, cd: 6 },
  ascend: { t: 1.9, next: 1.6, hits: [[1.14, 8.5, Math.PI, 95, 14]], safe: [0, 1.9], lock: true },
  // What the golden dragon does. The times must match the clips in blender/wyrm.py.
  maw1: { t: 0.52, next: 0.34, hits: [[0.17, 5.6, 1.35, 135, 10]], go: [0.06, 0.2, 1.4], then: 'maw2' },
  maw2: { t: 0.52, next: 0.34, hits: [[0.17, 5.6, 1.35, 135, 10]], go: [0.06, 0.2, 1.4], then: 'maw3' },
  maw3: { t: 0.9, next: 0.62, hits: [[0.36, 6.8, Math.PI, 200, 13]], then: 'maw1' },
  swoop: { t: 0.7, next: 0.56, hits: [[0.5, 0]], go: [0.1, 0.5, 11], safe: [0, 0.6], cd: 1.1, lock: true },
  gale: { t: 1.05, next: 0.68, hits: [[0.4, 0]], safe: [0, 0.6], cd: 3 },
  blaze: { t: 1.75, next: 1.5, hits: [[0.36, 0]], go: [0.3, 1.3, 13], safe: [0, 1.6], cd: 4, lock: true },
  comet: { t: 2.7, next: 2.3, hits: [[1.7, 0]], go: [0.9, 1.6, 0], safe: [0, 2.7], glint: 1.2, lock: true },
  zero: { t: 2.8, next: 2.4, hits: [[1.8, 0]], safe: [0, 2.8], lock: true },
}
// Which move each button starts, one job per button. awake: what the great button does first; ult: what it does once more
// while that lasts; inside: what the skill buttons turn into meanwhile.
export const KITS = {
  knight: { attack: 'cut1', dash: 'dash', ring: 'summon', slam: 'flare', awake: 'shrine', ult: 'world', inside: { ring: 'net', slam: 'inferno' } },
  mage: { attack: 'blue', dash: 'blink', ring: 'sweep', slam: 'red', awake: 'void', ult: 'purple', inside: { ring: 'lapis', slam: 'ruby' } },
  shade: { attack: 'edge1', dash: 'fade', ring: 'thorns', slam: 'ray', awake: 'nightfall', ult: 'zero', inside: { ring: 'rain', slam: 'pillar' } },
  drake: { attack: 'fang1', dash: 'soar', ring: 'swords', slam: 'breath', awake: 'ascend', ult: 'comet', inside: { attack: 'maw1', dash: 'swoop', ring: 'gale', slam: 'blaze' } },
}
export const AWAKE = 9 // seconds the awakened state lasts
// Cuts out of nowhere. half: half the length of one; near: how far from the pointer a body still counts as pointed at;
// storm: seconds of holding until they come twice as fast and two at a time.
export const CUT = { range: 14, half: 2.2, width: 0.45, damage: 36, near: 2.6, storm: 1.2, drip: 5, heal: 0.4 }
// A net of cuts over the ground round him. boss: the share of all he has that the general loses to it.
export const NET = { radius: 8.5, damage: 150, boss: 0.02, halt: 0.9 }
// The summoned giant fights by himself. Each stroke of the drum behind him makes him faster and harder. The times must
// match the clips in blender/giant.py. hits: [when, metres ahead of him, radius, damage, push].
export const GIANT = {
  life: 15, size: 1.85, speed: 8.5, rise: 1.4, out: 1, range: 10, sight: 17, turn: 3.4, most: 3, more: 0.35, boss: 0.62,
  cleave: { t: 1.15, hits: [[0.38, 2.2, 4, 95, 9], [0.8, 2.4, 4.2, 110, 11]] },
  smash: { t: 1.2, hits: [[0.56, 2.8, 4.3, 190, 13]] },
  leap: { t: 1.2, go: [0.22, 0.66], far: 15, hits: [[0.66, 0.6, 5, 170, 14]] },
}
// Ash of the cut: each heap that takes fire sets off the heaps around it. spread: how fast the fire runs between them.
export const ASH = { life: 15, most: 32, full: 12, radius: 2.6, damage: 90, near: 4.6, spread: 15 }
// The bird leaves the blade small and grows all along its way: young is the share of width and pull it starts with.
// pull, top: how far it draws bodies in once grown, and how fast; wait: how long it circles over the end of its flight
// before it bursts. great: the one that comes down inside the domain.
export const FLARE = { range: 17, speed: 18, width: 2.8, damage: 110, pull: 8, top: 24, young: 0.3, wait: 0.42, blast: [8, 270], great: { pull: 15, wait: 0.85, blast: [11.5, 460] } }
// The shrine of bones: everybody within reach is cut again and again wherever they stand.
export const SHRINE = { radius: 16, every: 0.06, damage: 36, share: 8 }
export const WORLD = { delay: 0.34, damage: 2200 }
// Nothing quite reaches her: whoever comes near slows down, and a blow stops short while the gauge lasts.
export const LIMIT = { reach: 3.6, slow: 0.3, cost: 2.3, wait: 1.5, back: 13, broken: 2.6 }
// Blue: follows the pointer while the button is held, drags everybody along, bursts when let go. ripe: seconds until full.
export const BLUE = { range: 12, speed: 11, radius: 5.4, top: 10, grind: [1.7, 13], every: 0.15, ripe: 1.5, burst: [2.6, 46], least: 0.34 }
export const REDS = { range: 13, speed: 36, radius: 4.2, damage: 118, push: 17 }
// A great blue that runs a widening ring round her by itself.
export const SWEEP = { life: 2.1, turn: 5.4, from: 2, far: 7, radius: 4.2, grind: [2.1, 25] }
export const VOID = { radius: 15, boss: 3 }
export const PAIR = { range: 11, life: 6, pull: 7.5, grind: [2, 22], pulse: [4.4, 48], every: 0.8 }
export const PURPLE = { speed: 30, half: 2.7, great: 4.2, damage: 1500, boss: [560, 1000] }
// His shadow does every stroke over again. after: how long later; share: how much of the blow; night: the same once night
// has fallen, when there are two of them and the blade reaches farther.
export const SHADOW = { after: [0.2], share: 0.45, night: { after: [0.13, 0.27], share: 0.75, reach: 1.25 } }
// What he passed on his way through the ground is cut a moment after he has come up again.
export const FADE = { width: 1.5, wait: 0.28, damage: 62 }
// Blades of ink come up out of the ground, hold whoever stands there, and break. again: when, and how hard they break.
export const THORNS = { range: 11, radius: 5, damage: 120, hold: 1.5, again: [1.05, 95] }
// The light in the blade: ripe: seconds until it is full, starting from wherever the gauge stands.
export const RAY = { ripe: 1.4, length: 24, width: [0.7, 1.9], damage: [110, 540] }
export const RAIN = { range: 11, radius: 5.5, count: 26, every: 0.055, fall: 0.34, reach: 1.5, damage: 78 }
export const PILLAR = { range: 11, pull: 7, wait: 0.5, radius: 3.8, damage: 430, life: 1 }
// Nothing at all for a while, and then the sphere, which stops only behind the last tree.
export const ZERO = { still: 2, speed: 46, damage: 2200 }
export const DECOY = { wait: 0.45, reach: 5, damage: 120 }
// The qi of the third stroke: how far it runs, how fast, how wide it has grown by the end.
export const FANG = { range: 12, speed: 24, width: [0.9, 2], damage: 80 }
// Eight swords round him: every: seconds between two cuts on the same body; volley: what each does once it is let go.
export const SWORDS = { count: 8, life: 8, radius: 3.1, turn: 4.6, width: 0.75, damage: 24, every: 0.24, rest: 5, volley: { range: 17, half: 1.15, speed: 32, damage: 115, wide: 0.7, gap: 0.045 } }
// Fire from the throat for as long as the button stays down. With the blood full a roar comes first, and all of it is wider.
export const BREATH = { hold: 1.7, least: 0.42, reach: 8.6, half: 0.4, every: 0.1, damage: 23, great: { hold: 2.7, reach: 12, half: 0.58, damage: 34 }, roar: [7.5, 60, 1.3] }
export const GALE = { radius: 9.5, damage: 125, push: 21 }
export const SWOOP = { width: 2.5, damage: 150 }
export const BLAZE = { ahead: 3.2, radius: 2.9, every: 0.08, damage: 60, from: 0.36, till: 1.28 }
export const COMET = { range: 12, core: [8, 700], speed: 42, damage: 2200 }
export const DRAGON = { body: 1.25, hide: 0.3, speed: 1.3 } // room its body takes, share of a blow that gets through, pace
const VANISH = new Set(['ray', 'pillar', 'zero']) // light that leaves nothing but ash
// Ticking damage: small numbers, no critical hits.
export const SOFT = new Set(['fire', 'body', 'shred', 'blue', 'orbit', 'breath', 'blaze'])
const FINAL = new Set(['world', 'purple', 'zero', 'comet'])
export const FIRE = { life: 3.2, radius: 1.15, every: 0.35, damage: 11 }
const MOB = { rise: 0.8, die: 1.35 }
// What comes out of the gate. windup: when the blow lands; attack: whole swing; hold: how far away it waits for its turn;
// size and tall are for drawing; from, share, most: when it first shows up, how often, and how many at once.
export const FOES = {
  ghoul: { hp: 100, speed: 3.1, reach: 1.7, damage: 9, windup: 0.44, attack: 0.9, hold: [2.8, 2.2], turn: 7, size: 1.03, tall: 1.78 },
  // Circles fast, crouches, then leaps where the player stood. In packs of three.
  hound: { hp: 55, speed: 5.6, reach: 5, damage: 8, windup: 0.52, attack: 0.9, hold: [4.6, 2.4], turn: 9, size: 1.2, tall: 1.3, from: 8, share: 0.16, most: (t) => 6 + t / 12, pack: 3 },
  // Stays away and throws ghost fire, which any blow can cut out of the air.
  shaman: { hp: 85, speed: 2.7, reach: 12, damage: 11, windup: 0.46, attack: 0.9, hold: [7.5, 2.5], turn: 6, size: 1.15, tall: 2.15, from: 20, share: 0.12, most: (t) => 1 + t / 35 },
  // Walks up and blows itself apart. Killed in time, it blows up among its own.
  bloat: { hp: 150, speed: 2.6, reach: 2.5, damage: 24, windup: 0.9, attack: 9, hold: [0, 0], turn: 5, size: 1.22, tall: 1.75, from: 32, share: 0.12, most: (t) => 2 + t / 35 },
  // A shield that takes everything from the front until it gives way; open from behind and right after a swing.
  guard: { hp: 260, speed: 2.4, reach: 2, damage: 13, windup: 0.46, attack: 1.1, hold: [3.2, 1.6], turn: 2.6, size: 1.2, tall: 2.15, from: 45, share: 0.16, most: (t) => 2 + t / 25, shield: 130 },
  // Boss of the fourth night. He never joins by himself; what he does is in BOSS.
  general: { hp: 13000, speed: 2.5, reach: 4.6, damage: 18, windup: 1, attack: 1.9, hold: [0, 0], turn: 2.4, size: 2.3, tall: 2.3, shield: 2400, boss: true },
}
// What the general can do; the times must match the clips in blender/general.py. Every blow is drawn on the ground from
// the start of its move. hits: [when, shape, reach, half the arc or half the lane, damage]; lock: when he stops turning
// after the player; go: when he moves and how far; open: when his shield is out of the way.
export const BOSS = {
  rise: 2.4, die: 4.4, half: 0.62, guards: 4,
  // Against one big body the fighters differ far more than against a crowd; this evens the duel out.
  tough: { knight: 1.35, mage: 0.9, shade: 1.38, drake: 1 },
  sweep: { t: 1.9, lock: 0.8, open: [1, 1.9], hits: [[1, 'arc', 5.2, 1.7, 16]] },
  charge: { t: 1.9, lock: 0.42, open: [1.4, 1.9], go: [0.75, 1.3, 9.5], hits: [[0.75, 'lane', 11, 1.7, 19]] },
  call: { t: 2.1, lock: 0.7, open: [0.3, 1.6], hits: [[1, 'ring', 4.4, 0, 12]] },
  break: { t: 4.2, lock: 0, hits: [] },
  cuts: { t: 2.4, lock: 1.6, step: 2.6, hits: [[0.55, 'arc', 5.3, 1.5, 11], [1.05, 'arc', 5.3, 1.5, 11], [1.75, 'lane', 7.5, 1.2, 21]] },
  pounce: { t: 1.9, lock: 0.5, go: [0.5, 1.15, 12], hits: [[1.15, 'spot', 3.9, 0, 23]] },
  whirl: { t: 2.8, lock: 9, hits: [0.82, 1.1, 1.38, 1.66, 1.94, 2.2].map((t) => [t, 'ring', 4.7, 0, 8]) },
}
// Five nights. time: seconds until the closing wave; want: how many monsters at the start and at the end; heat: how
// hard the crowd presses (seconds of the endless arena it equals); end: the closing wave, which must fall before dawn.
// A chief is a bigger ghoul, a hound stands for its whole pack.
export const NIGHTS = [
  { name: 'Bìa rừng', time: 80, want: [16, 46], heat: 0, kinds: [], end: { chief: 1 } },
  { name: 'Bãi tha ma', time: 110, want: [22, 60], heat: 60, kinds: ['hound', 'shaman'], end: { hound: 2, shaman: 4 } },
  { name: 'Lò gạch cũ', time: 120, want: [30, 75], heat: 100, kinds: ['bloat', 'hound'], end: { bloat: 8, chief: 1 } },
  { name: 'Mộ đất nung', time: 130, want: [34, 80], heat: 150, kinds: ['guard', 'shaman'], end: { general: 1 } },
  { name: 'Cổng Trăng', time: 90, want: [60, 120], heat: 240, kinds: ['hound', 'shaman', 'bloat', 'guard'], end: { chief: 3, guard: 4, shaman: 4, bloat: 4 } },
]
export const REST = 7 // seconds of dawn between two nights
const LEAP = [0.36, 0.66] // when the hound is in the air
export const BOOM = { radius: 3.4, damage: 140, fuse: 0.42 }
export const ORB = { speed: 7.5, life: 2.6, size: 0.55 }
export const HEAVY = 1.7 // big ones swing this much slower, so the blow can be read
// Only a few may swing at once; the rest circle and wait for a turn.
export const turns = (t) => 5 + Math.min(6, Math.floor(t / 25))
export const SOULS = 60 // souls that fill the eclipse
// The gauge is each fighter's own: the knight's counts the ash on the ground, the mage's is what keeps blows off her, and
// the swordsman's strokes fill his, which his next ray spends.
// Kills in a row without being hit; each mark heals a little.
export const STREAKS = [10, 25, 50, 100]
const CUTS = new Set(['cut', 'shred', 'net', 'giant', 'world', 'edge1', 'edge2', 'edge3', 'echo', 'late', 'rain', 'fang1', 'fang2', 'fang3', 'orbit', 'swords', 'maw1', 'maw2']) // cuts that go right through
const BURNT = new Set(['flare', 'blast', 'ash', 'fire', 'breath', 'blaze', 'comet'])
const BREAK = 0.55 // share of a big one's health, dealt in one go, that breaks its stance

const wrap = (a) => a - TAU * Math.round(a / TAU)

// What the fighters leave standing on the field: orbs, heaps of ash, cuts still to open and so on.
const CLEAR = () => ({ blue: null, red: null, sweep: null, void: null, lapis: null, ruby: null, purple: null, thorns: null, ray: null, rain: null, pillar: null, zero: null, decoy: null, blades: [], echoes: [], shrine: null, flare: null, beast: null, ash: [], marks: [], swords: null, breath: null, comet: null, fangs: [], flights: [] })

// Without a night the arena is endless and every kind joins at its own second.
export function createGame(random = Math.random, blocks = [], who = 'knight', night = null) {
  const g = {
    random, blocks, t: 0, mobs: [], fires: [], orbs: [], met: new Set(), ...CLEAR(), events: [], kills: 0, streak: 0, streakT: 0, best: 0, nextId: 1, spawnIn: 0.5, night: null, phase: 'fight', clock: 0, due: [], hush: 0, goal: null, solid: [],
    player: { who, aimX: 0, aimZ: 3, x: 0, z: 0, a: 0, speed: 0, hp: 100, maxHp: 100, souls: SOULS, move: null, mt: 0, hit: 0, want: null, wantT: 0, cd: { dash: 0, slam: 0, ring: 0 }, most: { dash: 1, slam: 1, ring: 1 }, awake: 0, power: who === 'mage' ? 100 : 0, calmT: 0, counter: 0, boost: 1, lunge: null, flow: 0, slant: 0, way: 0, held: false, hurtT: 9, dead: false, deadT: 0 },
  }
  if (night === null) for (let i = 0; i < 22; i++) spawn(g)
  else startNight(g, night)
  return g
}

export function startNight(g, n) {
  const p = g.player, N = NIGHTS[n]
  Object.assign(g, { night: n, phase: 'fight', clock: N.time, due: [], hush: 0, spawnIn: 0.9, mobs: [], fires: [], orbs: [], ...CLEAR() })
  Object.assign(p, { x: 0, z: 8, a: Math.PI, hp: p.maxHp, speed: 0, move: null, want: null, prey: null, boost: 1, counter: 0, awake: 0, cd: { dash: 0, slam: 0, ring: 0 } })
  g.events.push({ type: 'night', n })
  setGoal(g)
  for (let i = 0; i < N.want[0] * 0.6; i++) spawn(g, false)
}

// How far into the endless arena this moment would be.
const heat = (g) => (g.night === null ? g.t : NIGHTS[g.night].heat + (NIGHTS[g.night].time - g.clock) * 0.6)

function scorch(g) {
  for (const m of g.mobs) if (m.prop) { m.state = 'die'; m.gone = true } else if (alive(m)) { m.state = 'die'; m.how = 'ash'; m.t = -g.random() * 0.7; m.tone = 0; m.fuse = 0; g.events.push({ type: 'burn', m }) }
  g.orbs = []
}

// The night runs down, its closing wave comes, and once that has fallen the first light burns the rest.
function stepNight(g, dt) {
  const p = g.player, N = NIGHTS[g.night]
  if (p.dead || g.phase === 'won') return
  if (g.phase === 'rest') {
    p.hp = Math.min(p.maxHp, p.hp + 30 * dt)
    if ((g.clock -= dt) <= 0) startNight(g, g.night + 1)
    return
  }
  if (g.phase === 'fight') {
    // The closing wave comes when the time is up and the night's own work is done; done early, it comes early.
    g.clock = Math.max(0, g.clock - dt)
    if (g.goal ? !g.goal.over || (g.hush = (g.hush || 2.5) - dt) > 0 : g.clock > 0) return
    g.clock = 0; g.hush = 0; g.phase = 'last'
    for (const kind in N.end) for (let i = 0; i < N.end[kind]; i++) g.due.push(kind)
    g.events.push({ type: 'last', n: g.night })
    // A boss comes alone: the crowd burns away and the field goes quiet first.
    if (N.end.general) { scorch(g); g.hush = 2.2 }
  }
  if ((g.hush -= dt) > 0) return
  while (g.due.length && g.mobs.length < MAX_MOBS - 3) {
    const kind = g.due[0], before = g.mobs.length, m = kind === 'chief' ? spawn(g, true) : spawn(g, false, kind)
    if (!m) break // no free spot this time
    g.due.shift()
    if (kind === 'chief') { m.hp = m.max *= 1.7; m.scale = 2.15 }
    for (const o of g.mobs.slice(before)) o.last = true
  }
  if (g.due.length || g.mobs.some((m) => m.last && alive(m))) return
  const over = g.night === NIGHTS.length - 1
  scorch(g)
  g.phase = over ? 'won' : 'rest'; g.clock = REST
  g.events.push({ type: over ? 'won' : 'dawn', n: g.night })
}

// Mostly ghouls; each other kind joins at its own time and never floods the field.
function pick(g) {
  for (const kind in FOES) {
    const F = FOES[kind], N = NIGHTS[g.night], place = N?.kinds.indexOf(kind)
    // In a night the kinds join one after another.
    if (!F.from || (N ? place < 0 || N.time - g.clock < 3 + place * N.time / 8 : g.t < F.from) || (g.met.has(kind) && g.random() > F.share) || g.mobs.filter((m) => m.kind === kind && alive(m)).length >= Math.floor(F.most(heat(g)))) continue
    return kind
  }
  return 'ghoul'
}

export function spawn(g, big, kind = 'ghoul', by) {
  const p = g.player, F = FOES[kind]
  big = F.boss || kind === 'ghoul' && (big ?? g.random() < 0.07 + Math.min(0.07, heat(g) / 2500))
  for (let tries = 0; tries < 12; tries++) {
    // The boss climbs out up the screen, where nothing hides him.
    const a = F.boss && tries < 6 ? -Math.PI / 2 + (g.random() - 0.5) * 1.4 : g.random() * TAU, r = by ? by.boss ? 4 : by.m?.prop ? 2.9 : 1.8 : F.boss ? 7.5 : 7 + g.random() * 11, x = (by ?? p).x + Math.cos(a) * r, z = (by ?? p).z + Math.sin(a) * r
    if (Math.hypot(x, z) > ARENA - 1) continue
    const hp = F.hp * (F.boss ? BOSS.tough[p.who] : big ? 7 : 0.8 + g.random() * 0.5)
    const m = { id: g.nextId++, kind, x, z, a: Math.atan2(p.x - x, p.z - z), kx: 0, kz: 0, hp, max: hp, big, boss: F.boss, act: null, at: 0, hit: 0, last1: null, calls: 0, scale: F.boss ? F.size : big ? 1.75 : F.size * (0.9 + g.random() * 0.2), state: 'rise', t: 0, seed: g.random(), flash: 0, struck: false, bite: 0, y: 0, vy: 0, stun: 0, poise: 0, broken: 0, cuts: 0, shield: (F.shield ?? 0) * (F.boss ? BOSS.tough[p.who] : 1), still: 0, tone: 0, volt: 0, voltT: 0, how: null, bumps: 0, fuse: 0, gone: false }
    g.mobs.push(m)
    g.events.push({ type: F.boss ? 'boss' : 'rise', m })
    if (F.from && !g.met.has(kind)) { g.met.add(kind); g.events.push({ type: 'new', kind }) }
    if (F.pack && !by) for (let i = 1; i < F.pack && g.mobs.length < MAX_MOBS; i++) spawn(g, false, kind, m)
    return m
  }
}

// Slide round rocks and trunks; a leap clears them.
function pushOut(g, o, size) {
  for (const [x, z, r] of g.blocks) {
    const dx = o.x - x, dz = o.z - z, d = Math.hypot(dx, dz), room = r + size
    if (d < room) { const k = room / Math.max(d, 1e-3); o.x = x + (dx || 1e-3) * k; o.z = z + dz * k }
  }
  for (const [x, z, r] of g.solid) { const dx = o.x - x, dz = o.z - z, d = Math.hypot(dx, dz), room = r + size; if (d < room) { const k = room / Math.max(d, 1e-3); o.x = x + (dx || 1e-3) * k; o.z = z + dz * k } }
}

export const alive = (m) => m.state !== 'die'
const foe = (m) => alive(m) && !m.prop
const safe = (p) => { const s = p.move && MOVES[p.move].safe; return p.boost > 1 || Boolean(s && p.mt >= s[0] && p.mt <= s[1]) }

// The swordsman's strokes feed the light he will let go later.
function power(g, n) {
  const p = g.player, was = p.power
  p.calmT = 0; p.power = Math.min(100, p.power + n)
  if (was < 100 && p.power >= 100) g.events.push({ type: 'full', who: p.who })
}

const halt = (m, time) => {
  if (m.boss || m.prop) return // nothing but his own shield breaking stops him
  if (m.kind === 'bloat' && m.state === 'attack') return // a lit fuse does not go out
  m.stun = Math.max(m.stun, time); if (m.state === 'attack') { m.state = 'run'; m.t = 0; m.bite = 0.35 }
}

const exposed = (m) => { const o = m.act && BOSS[m.act].open; return Boolean(o && m.at > o[0] && m.at < o[1]) }
// A raised shield stops what is thrown at its face; the great rites go through anything.
const blocks = (m, kx, kz, push, source) => m.shield > 0 && push > 0 && !FINAL.has(source) && !(m.stun > 0) && !(m.broken > 0) && m.state !== 'rise' && !(m.boss ? exposed(m) : m.state === 'attack' && m.t > FOES[m.kind].windup) && (kx * Math.sin(m.a) + kz * Math.cos(m.a)) / push < -0.3

// The furnace in a bloat goes off. Only when it lit the fuse itself does it hurt the player.
function explode(g, m, own) {
  const p = g.player, r = BOOM.radius
  m.state = 'die'; m.how = 'fall'; m.gone = true; m.fuse = 0; m.t = 0
  g.events.push({ type: 'boom', x: m.x, z: m.z, r })
  if (own && Math.hypot(p.x - m.x, p.z - m.z) < r) wound(g, m, FOES.bloat.damage)
  for (const o of g.mobs) {
    const dx = o.x - m.x, dz = o.z - m.z, d = Math.hypot(dx, dz)
    if (o !== m && d < r && o.state !== 'rise') damage(g, o, BOOM.damage, dx / Math.max(d, 0.3) * 12, dz / Math.max(d, 0.3) * 12, 'boom')
  }
}

function shatter(g, m) {
  m.shield = 0; m.bare = true; m.state = 'attack'; m.act = 'break'; m.at = 0; m.hit = 0; m.broken = 3
  g.player.hp = Math.min(g.player.maxHp, g.player.hp + 25) // a breath for whoever got this far
  g.events.push({ type: 'bare', m })
}

function wound(g, m, amount) {
  const p = g.player
  if (safe(p) || p.dead) return
  if (p.who === 'mage' && p.power > 0) {
    p.power = Math.max(0, p.power - amount * LIMIT.cost); p.calmT = p.power ? 0 : LIMIT.wait - LIMIT.broken
    const a = m ? Math.atan2(m.x - p.x, m.z - p.z) : p.a
    g.events.push({ type: 'ward', x: p.x, z: p.z, a, broken: !p.power })
    return
  }
  if (p.who === 'drake' && p.awake > 0) amount *= DRAGON.hide
  p.hp -= amount; p.hurtT = 0
  if (g.streak >= STREAKS[0]) g.events.push({ type: 'lost', n: g.streak })
  g.streak = 0
  g.events.push({ type: 'hurt', m })
  if (p.hp <= 0) { p.hp = 0; p.dead = true; p.deadT = 0; p.move = null; p.speed = 0; p.awake = 0; Object.assign(g, CLEAR()); g.events.push({ type: 'fall' }) }
}

// What a cut body leaves on the ground, waiting for a flame.
function shed(g, m, big) {
  if (g.ash.length >= ASH.most) g.ash.shift()
  const a = g.random() * TAU, r = g.random() * 0.5 * m.scale
  const o = { x: m.x + Math.sin(a) * r, z: m.z + Math.cos(a) * r, t: 0, big, lit: null, seed: g.random() }
  g.ash.push(o); g.events.push({ type: 'shed', x: o.x, z: o.z, big })
}

export function damage(g, m, amount, kx, kz, source) {
  if (!alive(m)) return
  if (m.prop) return batter(g, m, amount, source)
  const soft = SOFT.has(source), push = Math.hypot(kx, kz)
  if (m.broken > 0) amount *= 1.5
  const blocked = blocks(m, kx, kz, push, source)
  if (blocked) {
    m.shield -= amount
    if (m.boss) { amount *= 0.12; if (m.shield > 0) g.events.push({ type: 'block', m, a: Math.atan2(-kx, -kz), soft }) } else if (m.shield <= 0) { m.shield = FOES[m.kind].shield; m.broken = 2.2; halt(m, 2.2); g.events.push({ type: 'break', m }) }
    else { amount *= 0.12; kx *= 0.2; kz *= 0.2; g.events.push({ type: 'block', m, a: Math.atan2(-kx, -kz), soft }) }
  }
  const crit = !soft && !blocked && g.random() < 0.18
  if (m.state === 'rise' && m.boss) return
  const n = Math.round(amount * (0.9 + g.random() * 0.2) * (crit ? 1.7 : 1))
  m.hp -= n
  m.flash = Math.max(m.flash, blocked ? 0.3 : soft ? 0.45 : 1)
  const k = m.boss ? 0 : m.big ? 0.3 : 1
  // His shield always goes before he does.
  if (m.boss && !m.bare) {
    m.hp = Math.max(m.max * 0.3, m.hp)
    if (m.shield <= 0 || m.hp < m.max * BOSS.half) shatter(g, m)
  }
  const dead = m.hp <= 0
  m.kx += kx * k; m.kz += kz * k
  if (!soft && !dead && !blocked && !m.boss) {
    if (!m.big) { halt(m, push >= 8 ? 0.55 : 0.32); if (push >= 11 && m.kind !== 'guard') m.vy = 4.5 }
    else if (!(m.broken > 0) && (m.poise += n) > m.max * BREAK) { m.poise = 0; m.broken = 1.9; halt(m, 1.9); g.events.push({ type: 'break', m }) }
  }
  // The great bleed ash while they still stand.
  if (g.player.who === 'knight' && CUTS.has(source) && source !== 'world') { if (dead) shed(g, m, m.big); else if ((m.big || m.boss) && ++m.cuts % CUT.drip === 0) shed(g, m, false) }
  g.events.push({ type: 'hit', m, n, crit, source, dead })
  if (dead) {
    m.how = m.boss ? 'fall' : source === 'blue' && !m.big ? 'sunk' : source === 'purple' || VANISH.has(source) || (BURNT.has(source) && !m.big) ? 'ash' : CUTS.has(source) ? 'split' : push >= 7 && !m.big ? 'fly' : 'fall'
    m.tone = source === 'purple' ? 2 : BURNT.has(source) ? 1 : 0 // what the ash glows with: violet light, fire, or nothing at all
    m.state = 'die'; m.t = 0
    if (m.kind === 'bloat' && source !== 'purple') { m.how = 'fall'; m.fuse = BOOM.fuse }
    if (m.how === 'fly') { m.vy = 3.5 + g.random() * 3; m.kx *= 1.25; m.kz *= 1.25 }
    if (m.boss) { scorch(g); g.hush = 3.2 } // his soldiers fall with him; dawn waits until he has knelt
    if (g.player.who === 'knight' && !g.player.dead) g.player.hp = Math.min(g.player.maxHp, g.player.hp + CUT.heal)
    g.kills++; g.streak++; g.streakT = 3; g.best = Math.max(g.best, g.streak)
    if (STREAKS.includes(g.streak) || g.streak % 100 === 0) { g.player.hp = Math.min(g.player.maxHp, g.player.hp + 12); g.events.push({ type: 'streak', n: g.streak }) }
    g.events.push({ type: 'kill', m, streak: g.streak })
    if (g.player.souls < SOULS && !FINAL.has(source) && !(g.player.awake > 0)) g.player.souls = Math.min(SOULS, g.player.souls + (m.big ? 6 : 1))
  }
}

// Everything within reach whose bearing from (x, z) is inside the arc.
// The blow he is about to land, and how near it is (0..1): what the ground should show.
export function omen(m) {
  const A = m.act && BOSS[m.act], h = A && A.hits[m.hit]
  if (!h || m.still > 0) return null
  const from = m.hit ? A.hits[m.hit - 1][0] : 0
  return { shape: h[1], x: h[1] === 'spot' ? m.toX : m.x, z: h[1] === 'spot' ? m.toZ : m.z, a: m.a, reach: h[2], half: h[3], near: Math.min(1, (m.at - from) / (h[0] - from)) }
}

export function strike(g, x, z, a, reach, half, dmg, push, source) {
  let n = 0
  // Ghost fire can be cut out of the air.
  for (const o of g.orbs) if (Math.hypot(o.x - x, o.z - z) < reach + 0.5 && (half >= Math.PI || Math.abs(wrap(Math.atan2(o.x - x, o.z - z) - a)) < half)) { o.t = ORB.life; g.events.push({ type: 'pop', x: o.x, z: o.z, cut: true }) }
  for (const m of g.mobs) {
    if (!alive(m)) continue
    const dx = m.x - x, dz = m.z - z, d = Math.hypot(dx, dz)
    if (d > reach + 0.4 * m.scale) continue
    if (d > 1 && half < Math.PI && Math.abs(wrap(Math.atan2(dx, dz) - a)) > half) continue
    const i = 1 / Math.max(d, 0.3)
    damage(g, m, dmg, dx * i * push, dz * i * push, source)
    n++
  }
  return n
}

// A spot the player points at, no farther than range. If it would catch nobody, the thickest group in range instead.
function spot(g, p, range, wide) {
  const dx = p.aimX - p.x, dz = p.aimZ - p.z, k = Math.min(1, range / Math.max(0.01, Math.hypot(dx, dz))), at = [p.x + dx * k, p.z + dz * k]
  const up = g.mobs.filter((m) => foe(m) && m.state !== 'rise'), caught = (x, z) => up.reduce((n, m) => n + (Math.hypot(m.x - x, m.z - z) < wide), 0)
  let most = caught(...at)
  if (!most) for (const m of up) { if (Math.hypot(m.x - p.x, m.z - p.z) > range) continue; const n = caught(m.x, m.z); if (n > most) { most = n; at[0] = m.x; at[1] = m.z } }
  return at
}

// Whom a blow goes for: the nearest all round, leaning toward where the player is steering. Pointing or walking somewhere
// weighs a lot, a mouse that lies still weighs nothing, and whoever was hit last is kept a little longer.
function target(g, p, reach, input) {
  const run = Math.hypot(input.x, input.z) > 0.1, to = input.aimed ? input.aim : run ? Math.atan2(input.x, input.z) : p.a, pull = input.aimed ? 2.6 : run ? 1.4 : 0.5
  let best = null, low = 1e9
  for (const m of g.mobs) {
    if (!alive(m) || m.state === 'rise' || m.kind === 'jar' || m.kind === 'kiln') continue
    const dx = m.x - p.x, dz = m.z - p.z, d = Math.hypot(dx, dz), a = Math.atan2(dx, dz), k = d + (m.prop ? 0.8 : 0) + Math.abs(wrap(a - to)) * pull - (m === p.prey ? 0.7 : 0)
    if (d < reach && k < low) { low = k; best = { m, d, a } }
  }
  p.prey = best?.m ?? null
  return best ?? { a: input.aimed ? input.aim : run ? to : input.aim }
}

// Whoever is under the pointer; if nobody is, the one a plain blow would go for.
function pointed(g, p, reach, input) {
  let best = null, low = CUT.near
  for (const m of g.mobs) {
    if (!alive(m) || m.state === 'rise' || Math.hypot(m.x - p.x, m.z - p.z) > reach) continue
    const d = Math.hypot(m.x - p.aimX, m.z - p.aimZ) - 0.4 * m.scale - (m === p.prey ? 0.5 : 0)
    if (d < low) { low = d; best = m }
  }
  if (!best) return target(g, p, reach, input)
  p.prey = best
  return { m: best, d: Math.hypot(best.x - p.x, best.z - p.z), a: Math.atan2(best.x - p.x, best.z - p.z) }
}

// Living ghouls ahead of the player, nearest first.
const front = (g, p, reach, half, most) => g.mobs.map((m) => [Math.hypot(m.x - p.x, m.z - p.z), m]).filter(([d, m]) => alive(m) && m.state !== 'rise' && d < reach && Math.abs(wrap(Math.atan2(m.x - p.x, m.z - p.z) - p.a)) < half).sort((a, b) => a[0] - b[0]).slice(0, most).map(([, m]) => m)
// Living ghouls within w of the line between two points.
function near(g, x, z, x1, z1, w) {
  const dx = x1 - x, dz = z1 - z, l = dx * dx + dz * dz || 1
  return g.mobs.filter((m) => { if (!alive(m) || m.state === 'rise') return false; const k = Math.max(0, Math.min(1, ((m.x - x) * dx + (m.z - z) * dz) / l)); return Math.hypot(m.x - x - dx * k, m.z - z - dz * k) < w + 0.35 * m.scale })
}

// A cut that opens later.
const mark = (g, m, t, dmg, source, push = 0) => g.marks.push({ m, t, dmg, source, push, a: g.player.a })
const living = (g, x, z, reach) => g.mobs.filter((m) => alive(m) && m.state !== 'rise' && Math.hypot(m.x - x, m.z - z) < reach)
// Everybody within reach slides toward (x, z); the heavy come slower, the boss not at all.
function drag(g, x, z, reach, top, dt) {
  for (const m of living(g, x, z, reach)) {
    const dx = x - m.x, dz = z - m.z, d = Math.hypot(dx, dz)
    if (d < 0.45) continue
    const k = Math.min(d * 7, m.boss || m.prop ? 0 : top * (m.big ? 0.35 : m.kind === 'guard' ? 0.6 : 1)) / d * dt
    m.x += dx * k; m.z += dz * k
    if (!m.boss && m.state === 'attack' && m.kind !== 'bloat') { m.state = 'run'; m.t = 0; m.bite = 0.3 } // nobody strikes while the ground slides
  }
}
function grind(g, o, [reach, dmg], every, dt, k = 1) {
  if ((o.tick -= dt) > 0) return
  o.tick += every
  for (const m of living(g, o.x, o.z, reach)) { damage(g, m, dmg * k, 0, 0, 'blue'); if (m.how === 'sunk') m.to = [o.x, o.z] }
  for (const q of g.orbs) if (Math.hypot(q.x - o.x, q.z - o.z) < reach + 1) { q.t = ORB.life; g.events.push({ type: 'pop', x: q.x, z: q.z }) }
}
// Blue lets go: what it held flies on, away from her.
function burst(g, o, k, wide = 1) {
  const p = g.player, a = Math.atan2(o.x - p.x, o.z - p.z), r = (BLUE.burst[0] + 1.5 * k) * wide
  const all = living(g, o.x, o.z, r)
  for (const m of all) damage(g, m, BLUE.burst[1] + 104 * k, Math.sin(a + (g.random() - 0.5) * 0.7) * (7 + 9 * k), Math.cos(a + (g.random() - 0.5) * 0.7) * (7 + 9 * k), 'burst')
  g.events.push({ type: 'burst', x: o.x, z: o.z, a, k, r, n: all.length })
}
// Red: everything goes away from here.
function repel(g, x, z, [reach, dmg], push) {
  const n = strike(g, x, z, 0, reach, Math.PI, dmg, push, 'red')
  g.events.push({ type: 'repel', x, z, r: reach, n })
}

// One line cut through (x, z), never at the slant of the one before.
function cutAt(g, x, z, dmg, source, half = CUT.half) {
  const p = g.player, a = p.slant = (p.slant + 2.17 + g.random() * 0.5) % TAU, s = Math.sin(a) * half, c = Math.cos(a) * half, k = 2.5 / Math.max(1, Math.hypot(x - p.x, z - p.z))
  const n = near(g, x - s, z - c, x + s, z + c, CUT.width)
  for (const m of n) damage(g, m, dmg, source === 'shred' ? 0 : (x - p.x) * k, source === 'shred' ? 0 : (z - p.z) * k, source)
  for (const o of g.orbs) if (Math.hypot(o.x - x, o.z - z) < half) { o.t = ORB.life; g.events.push({ type: 'pop', x: o.x, z: o.z, cut: true }) }
  g.events.push({ type: 'slice', x, z, a, half, n: n.length, source })
  return n
}
function slice(g, p) {
  const m = p.prey, there = m && Math.hypot(m.x - p.x, m.z - p.z) < CUT.range + 1.5, k = Math.min(1, 9 / Math.max(0.01, Math.hypot(p.aimX - p.x, p.aimZ - p.z)))
  const [x, z] = there ? [m.x, m.z] : [p.x + (p.aimX - p.x) * k, p.z + (p.aimZ - p.z) * k], half = CUT.half * (1 + 0.25 * p.flow)
  cutAt(g, x, z, CUT.damage, 'cut', half)
  if (p.flow < 0.95) return // from here on two at a time
  const more = living(g, x, z, 5.5).filter((o) => o !== m), o = more[Math.floor(g.random() * more.length)]
  if (o) cutAt(g, o.x, o.z, CUT.damage, 'cut', half)
}

const lerp = (a, b, k) => a + (b - a) * k
// Fire along the way he came.
function ember(g, x, z, x1, z1) { const n = Math.max(1, Math.round(Math.hypot(x1 - x, z1 - z) / 1.2)); for (let i = 0; i <= n; i++) g.fires.push({ x: lerp(x, x1, i / n), z: lerp(z, z1, i / n), t: -0.02 * i, tick: 0, seed: g.random() }) }
// A stroke of the ink blade; his shadow will do the same from where he stood.
function trace(g, p) {
  const night = p.awake > 0, S = night ? SHADOW.night : SHADOW, [, reach, half, dmg] = MOVES[p.move].hits[0]
  S.after.forEach((t, i) => g.echoes.push({ t, i, name: p.move, x: p.x, z: p.z, a: p.a, reach: reach * (night ? S.reach : 1), half, dmg: dmg * S.share * p.boost }))
}

const CAST = {
  cut1: slice, cut2: slice, cut3: slice,
  // Called again while he stands there, he stays longer and comes at once.
  summon(g, p) {
    const [x, z] = p.spot
    g.beast = { x, z, y: 0, a: Math.atan2(x - p.x, z - p.z), t: 0, left: GIANT.life, act: 'rise', at: 0, hit: 0, turns: 0, beat: GIANT.turn, last: '' }
    g.events.push({ type: 'summon', x, z })
    for (const m of living(g, x, z, 5)) { const d = Math.hypot(m.x - x, m.z - z) || 1; damage(g, m, 60, (m.x - x) / d * 9, (m.z - z) / d * 9, 'giant') }
  },
  net(g, p) {
    const all = living(g, p.x, p.z, NET.radius)
    for (const m of all) { damage(g, m, NET.damage + (m.boss ? m.max * NET.boss : 0), 0, 0, 'net'); if (alive(m) && !m.boss) halt(m, NET.halt) }
    for (const o of g.orbs) if (Math.hypot(o.x - p.x, o.z - p.z) < NET.radius) { o.t = ORB.life; g.events.push({ type: 'pop', x: o.x, z: o.z, cut: true }) }
    g.events.push({ type: 'net', x: p.x, z: p.z, r: NET.radius, n: all.length })
  },
  flare(g, p) { const [x, z] = p.spot; g.flare = { x: p.x, z: p.z, a: Math.atan2(x - p.x, z - p.z), left: Math.hypot(x - p.x, z - p.z), way: Math.hypot(x - p.x, z - p.z), grown: 0, t: 0, over: 0, hit: new Set(), ...FLARE, great: false } },
  inferno(g, p) { const [x, z] = p.spot; g.flare = { x, z, a: p.a, left: 0, way: 0, grown: 1, t: 0, over: 0, hit: new Set(), ...FLARE, ...FLARE.great, great: true } },
  shrine(g, p) { wake(g, p); g.shrine = { x: p.x, z: p.z, t: 0, tick: 0 }; p.cd.ring = p.cd.slam = 0 },
  // One cut through the world: whoever stands on it, before him or behind.
  world(g, p) { for (const m of g.mobs) if (alive(m) && m.state !== 'rise') { mark(g, m, WORLD.delay, WORLD.damage, 'world', 14); halt(m, 0.7) } for (const o of g.orbs) o.t = ORB.life; sleep(g, p) },
  blue(g, p) { if (!g.blue) g.blue = { x: p.x + Math.sin(p.a) * 1.4, z: p.z + Math.cos(p.a) * 1.4, t: 0, k: 0, tick: 0 } },
  red(g, p) { const [x, z] = p.spot; g.red = { x: p.x + Math.sin(p.a), z: p.z + Math.cos(p.a), a: p.a, left: Math.max(0.5, Math.hypot(x - p.x, z - p.z) - 1) } },
  sweep(g, p) { g.sweep = { t: 0, a: p.a, x: p.x, z: p.z, tick: 0 } },
  // Gone here, there already.
  blink(g, p) {
    p.x += Math.sin(p.a) * p.lunge; p.z += Math.cos(p.a) * p.lunge
    pushOut(g, p, 0.35)
    strike(g, p.x, p.z, 0, 2.2, Math.PI, 24, 9, 'red')
  },
  void(g, p) {
    wake(g, p); g.void = { x: p.x, z: p.z, t: 0 }; p.power = 100; p.cd.ring = p.cd.slam = 0
    for (const m of living(g, p.x, p.z, VOID.radius)) if (m.boss) m.still = VOID.boss
  },
  lapis(g, p) { const [x, z] = p.spot; g.lapis = { x, z, t: 0, tick: 0 } },
  ruby(g, p) { const [x, z] = p.spot; g.ruby = { x, z, t: 0, tick: 0 } },
  purple(g, p) {
    g.lapis = g.ruby = null
    g.purple = { x: p.x + Math.sin(p.a) * 1.6, z: p.z + Math.cos(p.a) * 1.6, a: p.a, far: 0, step: 0, great: p.great, half: p.great ? PURPLE.great : PURPLE.half, hit: new Set() }
    if (p.great) sleep(g, p)
  },
  edge1: trace, edge2: trace, edge3: trace,
  fang3(g, p) { g.fangs.push({ x: p.x + Math.sin(p.a), z: p.z + Math.cos(p.a), a: p.a, far: 0, hit: new Set() }) },
  soar(g, p) { if (p.boost > 1) ember(g, p.from[0], p.from[1], p.x, p.z) },
  dive(g, p) { for (let i = 0; i < 4; i++) { const a = p.a + i * TAU / 4; g.fires.push({ x: p.x + Math.sin(a) * 1.6, z: p.z + Math.cos(a) * 1.6, t: -0.05 * i, tick: 0, seed: g.random() }) } },
  swords(g, p) { g.swords = { t: 0, a: p.a, x: p.x, z: p.z, hit: new Map() } },
  // Every sword takes somebody ahead of him, nearest first; what is left over doubles up.
  volley(g, p) {
    const V = SWORDS.volley, all = front(g, p, V.range, V.half, SWORDS.count), S = g.swords
    if (!S) return
    g.swords = null
    for (let i = 0; i < SWORDS.count; i++) {
      const q = S.a + i * TAU / SWORDS.count, m = all[i % Math.max(1, all.length)], x = p.x + Math.sin(q) * SWORDS.radius, z = p.z + Math.cos(q) * SWORDS.radius, a = m ? Math.atan2(m.x - x, m.z - z) : p.a + (i - 3.5) * 0.09
      g.flights.push({ x, z, a, m, far: 0, wait: i * V.gap, hit: new Set(), seed: g.random() })
    }
    g.events.push({ type: 'volley', x: p.x, z: p.z, a: p.a, n: all.length })
  },
  breath(g, p) {
    const great = p.power >= 100, B = great ? { ...BREATH, ...BREATH.great } : BREATH
    g.breath = { t: 0, tick: 0, drop: 0.25, great, hold: B.hold, reach: B.reach, half: B.half, damage: B.damage, x: p.x, z: p.z, a: p.a, k: 0 }
    if (great) {
      const [r, dmg, time] = BREATH.roar
      p.power = 0
      for (const m of living(g, p.x, p.z, r)) { const d = Math.hypot(m.x - p.x, m.z - p.z) || 1; damage(g, m, dmg, (m.x - p.x) / d * 9, (m.z - p.z) / d * 9, 'roar'); if (alive(m)) halt(m, time) }
      g.events.push({ type: 'roar', x: p.x, z: p.z, r })
    }
    g.events.push({ type: 'breath', x: p.x, z: p.z, a: p.a, great })
  },
  ascend(g, p) { wake(g, p); g.swords = null; p.power = 100; p.cd.ring = p.cd.slam = p.cd.dash = 0 },
  gale(g, p) {
    const n = strike(g, p.x, p.z, 0, GALE.radius, Math.PI, GALE.damage, GALE.push, 'gale')
    for (const m of living(g, p.x, p.z, GALE.radius)) if (!m.big && !m.boss && !m.prop) m.vy = 7 + g.random() * 3
    g.events.push({ type: 'gale', x: p.x, z: p.z, r: GALE.radius, n })
  },
  comet(g, p) {
    const [r, dmg] = COMET.core
    g.comet = { x: p.x, z: p.z, r: 0, hit: new Set() }
    strike(g, p.x, p.z, 0, r, Math.PI, dmg, 14, 'comet')
    for (const o of g.orbs) o.t = ORB.life
    for (let i = 0; i < 14; i++) { const a = g.random() * TAU, q = Math.sqrt(g.random()) * 7; g.fires.push({ x: p.x + Math.sin(a) * q, z: p.z + Math.cos(a) * q, t: -g.random() * 0.3, tick: 0, seed: g.random(), life: 5 }) }
    g.events.push({ type: 'comet', x: p.x, z: p.z, r })
    sleep(g, p)
  },
  fade(g, p) {
    const [x, z] = p.from, n = near(g, x, z, p.x, p.z, FADE.width)
    for (const m of n) mark(g, m, FADE.wait, FADE.damage, 'late', 2)
    g.events.push({ type: 'passed', from: [x, z], to: [p.x, p.z], n: n.length })
  },
  thorns(g, p) {
    const [x, z] = p.spot, all = living(g, x, z, THORNS.radius)
    g.thorns = { x, z, t: 0 }
    for (const m of all) { damage(g, m, THORNS.damage, 0, 0, 'thorns'); if (alive(m)) halt(m, m.big ? 0.8 : THORNS.hold) }
    for (const o of g.orbs) if (Math.hypot(o.x - x, o.z - z) < THORNS.radius) { o.t = ORB.life; g.events.push({ type: 'pop', x: o.x, z: o.z, cut: true }) }
    g.events.push({ type: 'thorns', x, z, r: THORNS.radius, n: all.length })
  },
  ray(g, p) {
    const k = g.ray?.k ?? 0, s = Math.sin(p.a), c = Math.cos(p.a), x = p.x + s * RAY.length, z = p.z + c * RAY.length, w = lerp(...RAY.width, k), all = near(g, p.x, p.z, x, z, w)
    for (const m of all) damage(g, m, lerp(...RAY.damage, k), s * (6 + 7 * k), c * (6 + 7 * k), 'ray')
    for (const o of g.orbs) { const l = (o.x - p.x) * s + (o.z - p.z) * c; if (l > 0 && Math.abs((o.x - p.x) * c - (o.z - p.z) * s) < w + 0.5) { o.t = ORB.life; g.events.push({ type: 'pop', x: o.x, z: o.z, cut: true }) } }
    g.ray = null; p.power = 0
    g.events.push({ type: 'ray', x: p.x, z: p.z, a: p.a, k, w, n: all.length })
  },
  nightfall(g, p) { wake(g, p); p.power = 100; p.cd.ring = p.cd.slam = 0 },
  rain(g, p) { const [x, z] = p.spot; g.rain = { x, z, n: 0, tick: 0 } },
  pillar(g, p) { const [x, z] = p.spot; g.pillar = { x, z, t: 0 }; g.events.push({ type: 'pillar', x, z }) },
  zero(g, p) { g.zero = { x: p.x, z: p.z, r: 0, hit: new Set() }; for (const o of g.orbs) o.t = ORB.life; g.events.push({ type: 'zero', x: p.x, z: p.z }); sleep(g, p) },
}
function wake(g, p) { p.awake = AWAKE; g.events.push({ type: 'awake', who: p.who, x: p.x, z: p.z }) }
function sleep(g, p) { if (p.awake > 0) { p.awake = 0; g.void = g.shrine = g.lapis = g.ruby = null; g.events.push({ type: 'asleep', who: p.who }) } }

// A ghoul about to land a blow on the player right now.
const threatened = (g) => g.mobs.some((m) => {
  if (m.boss) return m.act && BOSS[m.act].hits.some((h, i) => i >= m.hit && h[0] - m.at > 0 && h[0] - m.at < 0.36 && within(m, h, g.player))
  if (m.state !== 'attack' || m.struck || m.kind === 'shaman') return false
  const F = FOES[m.kind], left = F.windup * (m.big ? HEAVY : 1) - m.t
  return left > 0 && left < (m.big ? 0.4 : 0.28) && Math.hypot(m.x - g.player.x, m.z - g.player.z) < (m.kind === 'bloat' ? BOOM.radius : F.reach * (m.big ? 1.5 : 1) * 1.25 + 0.2)
}) || g.orbs.some((o) => { const dx = g.player.x - o.x, dz = g.player.z - o.z; return Math.hypot(dx, dz) < 2.3 && dx * Math.sin(o.a) + dz * Math.cos(o.a) > 0 })

function begin(g, slot, name, aim, input) {
  const p = g.player
  p.lunge = null; p.boost = 1
  if (slot === 'dash' && threatened(g)) {
    // Slipping a blow at the last moment: the dash comes back, and each fighter answers in their own way.
    p.cd.dash = 0; p.souls = Math.min(SOULS, p.souls + 5)
    g.events.push({ type: 'perfect', who: p.who, x: p.x, z: p.z })
    if (p.who === 'knight') for (const m of living(g, p.x, p.z, 5.5)) { cutAt(g, m.x, m.z, CUT.damage * 1.4, 'cut', 1.4); if (alive(m)) halt(m, 1) }
    // He is no longer there: what they strike is a shadow, and it bursts among them. His next stroke is the great one.
    else if (p.who === 'shade') { p.counter = 1.6; g.decoy = { x: p.x, z: p.z, a: p.a, t: 0 }; for (const m of living(g, p.x, p.z, DECOY.reach)) halt(m, 0.9) }
    // His blood boils: he leaves fire where he stood, and comes down twice as hard.
    else if (p.who === 'drake') { power(g, 45); p.boost = 2 }
    // For her the moment itself stands still, and nothing touches her again.
    else { p.power = 100; for (const m of living(g, p.x, p.z, 6.5)) if (m.boss) m.still = 0.8; else halt(m, 1.6) }
    p.free = true
  } else p.free = false
  if (slot === 'attack') {
    if (p.counter > 0 && p.who === 'shade') { name = 'edge3'; p.boost = 2; p.counter = 0 }
    // Turn to whoever is worth hitting and step in, so blows connect.
    const t = p.who === 'knight' ? pointed(g, p, CUT.range, input) : p.who === 'mage' ? { a: input.aim } : target(g, p, p.boost > 1 ? 10.5 : 7.5, input)
    if (t.m && p.who === 'drake') p.lunge = p.awake > 0 ? Math.max(0.1, Math.min(4.2, t.d - 3.4)) : Math.max(0.1, Math.min(name === 'fang3' ? 5 : 3.2, t.d - 2.3))
    if (t.m && p.who === 'shade') p.lunge = Math.max(0.1, Math.min(p.boost > 1 ? 6 : 3.2, t.d - 2.4))
    aim = t.a
  } else if (name === 'blink') p.lunge = Math.hypot(input.x, input.z) > 0.1 ? 7 : Math.min(9, input.far ?? 7)
  else if (slot === 'dive') { const t = target(g, p, 9, input); aim = t.a; if (t.m) p.lunge = Math.max(0.1, Math.min(6, t.d - 0.8)) }
  else if (['world', 'purple'].includes(name)) { const t = target(g, p, 16, input); if (!input.aimed) aim = t.a }
  if (name === 'purple') {
    // Asked for by name it takes the whole domain with it, and whichever of the two is missing appears by itself.
    p.great = slot === 'ult'
    const at = (d) => ({ x: p.x + Math.sin(aim + d) * 3.4, z: p.z + Math.cos(aim + d) * 3.4, t: 0, tick: 9 })
    g.lapis ??= at(-1.3); g.ruby ??= at(1.3)
  }
  // The light starts from what his strokes have already put into the blade.
  if (name === 'ray') g.ray = { k: p.power / 100, full: false }
  const place = { summon: [GIANT.range, 4], inferno: [SHRINE.radius, FLARE.great.blast[0]], flare: [FLARE.range, FLARE.blast[0]], red: [REDS.range, REDS.radius], lapis: [PAIR.range, PAIR.pull], ruby: [PAIR.range, PAIR.pulse[0]], thorns: [THORNS.range, THORNS.radius], rain: [RAIN.range, RAIN.radius], pillar: [PILLAR.range, PILLAR.radius], blaze: [13, 4], comet: [COMET.range, COMET.core[0]] }[name]
  if (place) {
    p.spot = spot(g, p, ...place)
    aim = Math.atan2(p.spot[0] - p.x, p.spot[1] - p.z)
    if (name === 'comet') p.lunge = Math.hypot(p.spot[0] - p.x, p.spot[1] - p.z)
  }
  p.move = name; p.mt = 0; p.hit = 0; p.want = null
  p.a = aim; p.from = [p.x, p.z]
  if (MOVES[name].cd && !p.free) { p.cd[slot] = Math.max(p.cd[slot], MOVES[name].cd); p.most[slot] = p.cd[slot] }
  if (name === KITS[p.who].awake) p.souls = 0
  g.events.push({ type: 'move', name, x: p.x, z: p.z, a: aim, spot: p.spot, boost: p.boost })
}

export const ready = (p, name) => (name === 'ult' ? p.souls >= SOULS || p.awake > 0 : !(p.cd[name] > 0))
function stepPlayer(g, dt, input) {
  const p = g.player, kit = KITS[p.who]
  for (const k in p.cd) p.cd[k] = Math.max(0, p.cd[k] - dt)
  p.hurtT += dt; p.counter -= dt; p.input = input
  if (p.who === 'mage') { if ((p.calmT += dt) > LIMIT.wait) p.power = Math.min(100, p.power + LIMIT.back * dt) } else if ((p.calmT += dt) > 4) p.power = Math.max(0, p.power - 6 * dt)
  if (p.dead) { p.deadT += dt; return }
  // The awakened state waits while a great blow is being struck.
  if (p.awake > 0 && p.move !== kit.ult && (p.awake -= dt) <= 0) { p.awake = 1e-6; sleep(g, p) }
  if (p.hurtT > 4) p.hp = Math.min(p.maxHp, p.hp + 5 * dt)
  p.aimX = p.x + Math.sin(input.aim) * (input.far ?? 5); p.aimZ = p.z + Math.cos(input.aim) * (input.far ?? 5)
  const len = Math.hypot(input.x, input.z), run = len > 0.1
  const dir = run ? Math.atan2(input.x, input.z) : p.a
  // Remember a press for a moment so chained buttons feel responsive.
  for (const n of ['dash', 'slam', 'ring', 'ult']) if (input[n] && ready(p, n)) { p.want = n; p.wantT = n === 'ult' ? 0.9 : 0.3 }
  p.wantT -= dt
  p.flow = p.awake > 0 ? 1 : Math.max(0, Math.min(1, p.flow + (input.attack && !p.want ? dt / CUT.storm : -dt * 1.5)))
  if (p.wantT <= 0) p.want = null
  const now = p.move && MOVES[p.move]
  const free = !now || p.mt >= now.next
  if (p.want && ready(p, p.want) && (free || (p.want === 'dash' && !now.lock))) {
    const n = p.want, name = n === 'ult' ? (p.awake > 0 ? kit.ult : kit.awake) : (p.awake > 0 && kit.inside?.[n]) || (n === 'ring' && g.swords ? 'volley' : kit[n])
    begin(g, n, name, n === 'dash' && run ? dir : input.aim, input)
  } else if (g.lapis && g.ruby && free && p.move !== 'purple') begin(g, 'pair', 'purple', input.aim, input)
  // A fresh press in the air turns the flight into a dive.
  else if (p.move === 'soar' && input.attack && !p.held && p.mt > 0.08 && p.mt < 0.34) begin(g, 'dive', 'dive', input.aim, input)
  else if (input.attack && free) { const first = (p.awake > 0 && kit.inside?.attack) || kit.attack, next = now?.then; begin(g, 'attack', next && next.slice(0, 3) === first.slice(0, 3) ? next : first, input.aim, input) }
  else if (free && run && now) { p.move = null; p.boost = 1 }

  p.held = Boolean(input.attack)

  if (p.move) {
    const m = MOVES[p.move], from = p.mt
    // The longer he keeps cutting, the faster the hand.
    p.mt += dt * (p.move.startsWith('cut') ? 1 + 0.8 * p.flow : 1)
    if (m.keep && input.attack && !p.want && g.blue) { p.mt = Math.min(p.mt, m.keep); p.a += wrap(input.aim - p.a) * (1 - Math.exp(-dt * 14)) }
    if (g.ray) {
      const R = g.ray
      if (p.move !== 'ray') g.ray = null
      else {
        if (p.hit === 0) R.k = Math.min(1, R.k + dt / RAY.ripe)
        if (!R.full && R.k >= 1) { R.full = true; g.events.push({ type: 'brim' }) }
        if (from < m.keep + 0.02) p.a += wrap(input.aim - p.a) * (1 - Math.exp(-dt * 14))
        if (input.held && !p.want) p.mt = Math.min(p.mt, m.keep)
      }
    }
    const B = g.breath
    if (B) {
      if (p.move !== 'breath') g.breath = null
      else {
        p.a += wrap(input.aim - p.a) * (1 - Math.exp(-dt * 5))
        if (B.t < BREATH.least || (input.held && !p.want && B.t < B.hold)) p.mt = Math.min(p.mt, m.keep)
        else g.breath = null
      }
    }
    p.speed = 0
    if (m.walk && run) { p.speed = 5.9 * m.walk * Math.min(1, len) * (p.awake > 0 ? 1.15 : 1); p.way = dir; p.x += Math.sin(dir) * p.speed * dt; p.z += Math.cos(dir) * p.speed * dt }
    if (m.glint && from < m.glint && p.mt >= m.glint) g.events.push({ type: 'glint', name: p.move })
    if (m.go) {
      const [a, b, far] = m.go, dist = p.lunge ?? far, share = Math.max(0, Math.min(p.mt, b) - Math.max(from, a)) / (b - a)
      p.x += Math.sin(p.a) * dist * share; p.z += Math.cos(p.a) * dist * share
    }
    while (p.move && p.hit < m.hits.length && p.mt >= m.hits[p.hit][0]) {
      let [, reach, half, dmg, push] = m.hits[p.hit++]
      if (p.boost > 1) { reach += 0.8; dmg *= p.boost }
      if (p.awake > 0 && p.move.startsWith('edge')) reach *= SHADOW.night.reach
      const n = reach ? strike(g, p.x, p.z, p.a, reach, half, dmg, push, p.move) : 0
      if (n && p.who === 'shade') power(g, Math.min(14, 3 + n * 1.5))
      if (n && p.who === 'drake') power(g, Math.min(11, 2 + n))
      CAST[p.move]?.(g, p)
      g.events.push({ type: 'swing', name: p.move, part: p.hit, last: p.hit === m.hits.length, x: p.x, z: p.z, a: p.a, n, spot: p.spot, boost: p.boost, reach })
    }
    if (p.mt >= m.t) { p.move = null; p.boost = 1 }
  } else if (run) {
    p.speed = 5.9 * Math.min(1, len) * (p.awake > 0 ? p.who === 'drake' ? DRAGON.speed : 1.15 : 1)
    p.x += Math.sin(dir) * p.speed * dt; p.z += Math.cos(dir) * p.speed * dt
    p.a += wrap(dir - p.a) * (1 - Math.exp(-dt * 16))
  } else p.speed = 0
  pushOut(g, p, 0.35)
  const r = Math.hypot(p.x, p.z)
  if (r > ARENA) { p.x *= ARENA / r; p.z *= ARENA / r }
}

function stepMobs(g, dt) {
  const p = g.player, grid = new Map()
  const cell = (m) => (Math.floor(m.x / CELL) + DIM) * 1024 + Math.floor(m.z / CELL) + DIM
  for (const m of g.mobs) if (m.state === 'run' || m.state === 'attack') { const k = cell(m); grid.has(k) ? grid.get(k).push(m) : grid.set(k, [m]) }
  let swinging = 0, heavy = 0, casting = 0
  // Counted afresh every step, so a turn can never get lost with a dead owner.
  for (const m of g.mobs) if (m.state === 'attack') { if (m.kind === 'shaman') casting++; else if (m.kind !== 'bloat') { swinging++; heavy += m.big } }
  const open = turns(heat(g)), body = p.who === 'drake' && p.awake > 0 ? DRAGON.body : 0
  for (const m of g.mobs) {
    m.t += dt
    m.flash = Math.max(0, m.flash - dt * 6)
    if (m.prop) { if (m.fuse && m.t > m.fuse) explode(g, m, false); continue }
    const air = m.y > 0 || m.vy > 0, drag = Math.exp(-dt * (air ? 1.6 : 6))
    m.x += m.kx * dt; m.z += m.kz * dt
    m.kx *= drag; m.kz *= drag
    if (air) {
      m.vy -= 24 * dt; m.y += m.vy * dt
      if (m.y <= 0) { m.y = 0; if (m.vy < -4) { g.events.push({ type: 'thud', x: m.x, z: m.z }); m.vy = m.state === 'die' ? -m.vy * 0.25 : 0 } else m.vy = 0 }
    }
    if (m.state === 'die') {
      if (m.fuse && m.t > m.fuse) explode(g, m, false)
      // A flying body knocks down whoever it meets.
      if (m.how === 'fly' && m.bumps < 3 && Math.hypot(m.kx, m.kz) > 5) for (const o of g.mobs) {
        if (o.bumped === m.id || !alive(o) || o.state === 'rise' || Math.hypot(o.x - m.x, o.z - m.z) > 0.95) continue
        o.bumped = m.id; m.bumps++
        damage(g, o, 20, m.kx * 0.5, m.kz * 0.5, 'body'); if (!o.big) halt(o, 0.5)
        if (m.bumps >= 3) break
      }
      continue
    }
    m.broken -= dt; m.still -= dt; m.stun -= dt
    // In the endless void they know too much to move.
    if (g.void && !m.boss && Math.hypot(m.x - g.void.x, m.z - g.void.z) < VOID.radius) { m.stun = Math.max(m.stun, 0.3); if (m.state === 'attack') { m.state = 'run'; m.t = 0; m.bite = 0.5 } }
    m.poise = Math.max(0, m.poise - m.max * 0.04 * dt)
    if (m.state === 'rise') { if (m.t > (m.boss ? BOSS.rise : MOB.rise)) { m.state = 'run'; m.t = m.seed } continue }
    if (m.stun > 0 || air) { pushOut(g, m, 0.3 * m.scale); continue }
    if (m.boss) { stepBoss(g, m, dt); continue }
    const dx = p.x - m.x, dz = p.z - m.z, d = Math.max(0.05, Math.hypot(dx, dz) - body), F = FOES[m.kind], reach = F.reach * (m.big ? 1.5 : 1), slow = m.big ? HEAVY : 1
    // The nearer to her, the longer the way.
    const near = p.who === 'mage' && p.power > 0 && !p.dead ? LIMIT.slow + (1 - LIMIT.slow) * Math.max(0, Math.min(1, (d - 1.2) / (LIMIT.reach - 1.2))) : 1
    if (near < 1 && m.state === 'attack' && m.kind !== 'bloat') m.t -= dt * (1 - near) * 0.6
    m.a += wrap(Math.atan2(dx, dz) - m.a) * (1 - Math.exp(-dt * (m.state !== 'attack' ? F.turn : m.kind === 'hound' && m.t > LEAP[0] ? 0 : 2)))
    m.bite -= dt
    if (m.state === 'run') {
      let sx = 0, sz = 0
      const c = cell(m)
      for (const o of [-1025, -1024, -1023, -1, 0, 1, 1023, 1024, 1025]) for (const n of grid.get(c + o) ?? []) {
        if (n === m) continue
        const ex = m.x - n.x, ez = m.z - n.z, q = Math.hypot(ex, ez), room = 0.62 * (m.scale + n.scale)
        if (q < room && q > 0.001) { const f = (room - q) / q; sx += ex * f; sz += ez * f }
      }
      const far = m.kind === 'shaman', wait = m.bite > 0 || (far ? casting >= 3 : m.kind !== 'bloat' && swinging >= open) || (m.big && heavy > 0), hold = (m.big ? 0.85 : 0) + F.hold[0] + m.seed * F.hold[1]
      const top = F.speed * (m.kind === 'bloat' && d < 6 ? 1.35 : 1) * (m.big ? 0.75 : 0.85 + m.seed * 0.4) * Math.max(0, 1 - Math.hypot(m.kx, m.kz) / 4)
      const pace = (wait || far) && !p.dead ? top * Math.max(-1, Math.min(1, (d - hold) * 1.4)) : d > (p.dead ? hold : reach * 0.8) ? top : 0
      const side = wait && d < hold + 1.2 ? top * (m.kind === 'hound' ? 0.75 : 0.32) * (m.seed * 10 % 1 > 0.5 ? 1 : -1) : 0
      const sin = Math.sin(m.a), cos = Math.cos(m.a)
      m.x += ((sin * pace + cos * side) * near + sx * 5) * dt; m.z += ((cos * pace - sin * side) * near + sz * 5) * dt
      if (d < reach && !wait && !p.dead) {
        m.state = 'attack'; m.t = 0; m.struck = false
        if (far) casting++; else if (m.kind !== 'bloat') { swinging++; heavy += m.big }
        if (m.kind !== 'bloat') g.events.push({ type: 'tell', m, time: F.windup * slow })
        if (m.big || m.kind === 'bloat') g.events.push({ type: 'warn', m, reach: m.big ? reach * 1.25 : BOOM.radius, time: F.windup * slow })
      }
    } else {
      if (m.kind === 'hound') {
        const [from, to] = LEAP
        if (m.t > from && m.t - dt <= from) { m.a = Math.atan2(dx, dz); m.leap = Math.max(2.2, Math.min(6, d + 0.7)); g.events.push({ type: 'leap', m }) }
        const share = Math.max(0, Math.min(m.t, to) - Math.max(m.t - dt, from)) / (to - from) * (m.leap ?? 0)
        m.x += Math.sin(m.a) * share; m.z += Math.cos(m.a) * share
        if (!m.struck && m.t > from + 0.06 && m.t < to + 0.04 && d < 1.25) { m.struck = true; wound(g, m, F.damage) }
      } else if (!m.struck && m.t > F.windup * slow) {
        m.struck = true
        if (m.kind === 'bloat') { explode(g, m, true); continue }
        if (m.kind === 'shaman') {
          const o = { x: m.x + Math.sin(m.a) * 0.9, z: m.z + Math.cos(m.a) * 0.9, a: Math.atan2(dx, dz), t: 0, seed: g.random() }
          g.orbs.push(o); g.events.push({ type: 'orb', x: o.x, z: o.z, a: o.a })
        } else if (d < reach * 1.25) wound(g, m, F.damage * (m.big ? 2.4 : 1))
      }
      if (m.t > F.attack * slow) { m.state = 'run'; m.t = 0; m.leap = 0; m.bite = (m.kind === 'shaman' ? 2.4 : m.kind === 'hound' ? 1.3 : 0.5) + g.random() * 0.9 }
    }
    pushOut(g, m, 0.3 * m.scale)
    const r = Math.hypot(m.x, m.z)
    if (r > ARENA + 1) { m.x *= (ARENA + 1) / r; m.z *= (ARENA + 1) / r }
  }
  g.mobs = g.mobs.filter((m) => m.state !== 'die' || (m.t < (m.boss ? BOSS.die : MOB.die) && !m.gone))
}

// Is the player inside a blow of his? A spot was chosen when he took aim; everything else starts from where he stands.
function within(m, [, shape, reach, half], p) {
  const x = shape === 'spot' ? m.toX : m.x, z = shape === 'spot' ? m.toZ : m.z, dx = p.x - x, dz = p.z - z, d = Math.hypot(dx, dz)
  if (shape === 'lane') { const along = dx * Math.sin(m.a) + dz * Math.cos(m.a), across = Math.abs(dx * Math.cos(m.a) - dz * Math.sin(m.a)); return along > -1 && along < reach && across < half + 0.3 }
  return d < reach + 0.3 && (shape !== 'arc' || d < 1 || Math.abs(wrap(Math.atan2(dx, dz) - m.a)) < half)
}

function stepBoss(g, m, dt) {
  const p = g.player, F = FOES[m.kind], dx = p.x - m.x, dz = p.z - m.z, d = Math.hypot(dx, dz), to = Math.atan2(dx, dz)
  if (m.still > 0) return
  const quick = m.bare && m.hp < m.max * 0.22 ? 1.2 : 1 // near the end he hurries
  dt *= quick
  m.bite -= dt; m.calls -= dt
  const face = (speed) => { const w = wrap(to - m.a); m.a += Math.max(-speed * dt, Math.min(speed * dt, w)) }
  if (!m.act) {
    face(m.bare ? 4.5 : F.turn)
    const pace = p.dead ? 0 : (m.bare ? 4.6 : F.speed) * Math.max(0, Math.min(1, (d - 2.6) * 1.2))
    m.x += Math.sin(m.a) * pace * dt; m.z += Math.cos(m.a) * pace * dt
    if (m.bite <= 0 && !p.dead) {
      const r = g.random(), helpers = g.mobs.filter((o) => o.kind === 'guard' && alive(o)).length
      let act = m.bare ? (d > 6.5 ? 'pounce' : r < 0.45 ? 'cuts' : r < 0.72 ? 'whirl' : 'pounce') : m.calls <= 0 && helpers < 2 ? 'call' : d > 6 || r < 0.3 ? 'charge' : 'sweep'
      if (act === m.last1) act = { cuts: 'whirl', whirl: 'cuts', pounce: d > 9 ? 'pounce' : 'cuts', charge: d > 6 ? 'charge' : 'sweep', sweep: r < 0.5 ? 'sweep' : 'charge', call: 'sweep' }[act]
      // Too far for a cut: close in first.
      if (d < 5.6 || act === 'charge' || act === 'pounce' || act === 'call') {
        m.act = act; m.last1 = act; m.at = 0; m.hit = 0; m.struck = false; m.state = 'attack'; m.toX = p.x; m.toZ = p.z; m.fromX = m.x; m.fromZ = m.z
        if (act === 'call') m.calls = 15
        g.events.push({ type: 'omen', m, act, quick })
      }
    }
  } else {
    const A = BOSS[m.act], before = m.at
    m.at += dt
    if (m.at < A.lock) { face(m.act === 'cuts' ? 2.6 : 3.4); if (m.act === 'pounce') { const k = Math.min(1, A.go[2] / Math.max(0.1, d)); m.toX = m.x + dx * k; m.toZ = m.z + dz * k } }
    if (A.go) {
      const [from, till, far] = A.go, share = Math.max(0, Math.min(m.at, till) - Math.max(before, from)) / (till - from)
      if (m.act === 'pounce') { m.x += (m.toX - m.fromX) * share; m.z += (m.toZ - m.fromZ) * share } else { m.x += Math.sin(m.a) * far * share; m.z += Math.cos(m.a) * far * share }
      if (m.act === 'charge' && share > 0 && !m.struck && Math.hypot(p.x - m.x, p.z - m.z) < 2.2) { m.struck = true; wound(g, m, A.hits[0][4]) }
    }
    if (A.step && m.at < 1.8 && d > 2.4) { m.x += Math.sin(m.a) * A.step * dt; m.z += Math.cos(m.a) * A.step * dt }
    if (m.act === 'whirl' && m.at > 0.75 && m.at < 2.2 && d > 0.5) { m.x += dx / d * 4.3 * dt; m.z += dz / d * 4.3 * dt }
    while (m.act && m.hit < A.hits.length && m.at >= A.hits[m.hit][0]) {
      const h = A.hits[m.hit++]
      if (m.act !== 'charge' && within(m, h, p)) wound(g, m, h[4])
      g.events.push({ type: 'strike', m, act: m.act, n: m.hit, x: h[1] === 'spot' ? m.toX : m.x, z: h[1] === 'spot' ? m.toZ : m.z, a: m.a, reach: h[2] })
      if (m.act === 'call') for (let i = 0; i < 3 && g.mobs.filter((o) => o.kind === 'guard' && alive(o)).length < BOSS.guards; i++) spawn(g, false, 'guard', m)
    }
    if (m.at >= A.t) { m.state = 'run'; m.t = 0; m.bite = { break: 0.1, whirl: 1.5, cuts: 0.9, pounce: 0.7 }[m.act] ?? 0.9 + g.random() * 0.5; m.act = null }
  }
  pushOut(g, m, 0.8)
  const r = Math.hypot(m.x, m.z)
  if (r > ARENA) { m.x *= ARENA / r; m.z *= ARENA / r }
  // Nobody stands inside him.
  const ex = p.x - m.x, ez = p.z - m.z, e = Math.hypot(ex, ez)
  if (e < 1.25 && e > 0.01 && !p.dead && !(m.act === 'pounce' && m.at < 1.15)) { p.x += ex / e * (1.25 - e); p.z += ez / e * (1.25 - e) }
}

// Fire reaches every heap of ash within reach; the farther, the later.
function kindle(g, x, z, reach) { for (const o of g.ash) if (o.lit === null) { const d = Math.hypot(o.x - x, o.z - z); if (d < reach) o.lit = d / ASH.spread } }

// The giant: goes where the crowd is thickest, never far from whoever called him.
function stepBeast(g, b, dt) {
  const p = g.player
  b.t += dt; b.left -= dt
  if (b.act !== 'rise' && b.act !== 'out' && b.turns < GIANT.most && (b.beat -= dt) <= 0) { b.beat = GIANT.turn; b.turns++; g.events.push({ type: 'drumbeat', x: b.x, z: b.z, n: b.turns }) }
  const k = 1 + GIANT.more * b.turns, dtA = dt * (1 + 0.12 * b.turns)
  if (b.act) {
    const A = GIANT[b.act], before = b.at
    b.at += b.act === 'rise' || b.act === 'out' ? dt : dtA
    if (b.act === 'rise' || b.act === 'out') { if (b.at < A) return; if (b.act === 'out') { g.beast = null; return } b.act = null; return }
    if (A.go) {
      const [from, till] = A.go, u = Math.max(0, Math.min(1, (b.at - from) / (till - from))), share = Math.max(0, Math.min(b.at, till) - Math.max(before, from)) / (till - from)
      b.x += (b.toX - b.fromX) * share; b.z += (b.toZ - b.fromZ) * share; b.y = 4 * u * (1 - u) * 3.2
    }
    while (b.hit < A.hits.length && b.at >= A.hits[b.hit][0]) {
      const [, ahead, reach, dmg, push] = A.hits[b.hit++], r = reach * (1 + 0.08 * b.turns), x = b.x + Math.sin(b.a) * ahead, z = b.z + Math.cos(b.a) * ahead
      let n = 0
      for (const m of living(g, x, z, r + 0.4)) { const dx = m.x - b.x, dz = m.z - b.z, d = Math.hypot(dx, dz) || 1; damage(g, m, dmg * k * (m.boss ? GIANT.boss : 1), dx / d * push, dz / d * push, 'giant'); n++ }
      for (const o of g.orbs) if (Math.hypot(o.x - x, o.z - z) < r) { o.t = ORB.life; g.events.push({ type: 'pop', x: o.x, z: o.z, cut: true }) }
      g.events.push({ type: 'maul', act: b.act, part: b.hit, x, z, a: b.a, r, n, k: b.turns })
    }
    if (b.at >= A.t) { b.act = null; b.y = 0 }
    return
  }
  if (b.left <= 0 || p.dead) { b.act = 'out'; b.at = 0; g.events.push({ type: 'leave', x: b.x, z: b.z }); return }
  // The thickest knot he can see; the general before anybody else.
  const seen = living(g, b.x, b.z, GIANT.sight).filter((m) => !m.prop && Math.hypot(m.x - p.x, m.z - p.z) < GIANT.sight)
  if ((b.look = (b.look ?? 0) - dt) <= 0 || !b.prey || !alive(b.prey) || !seen.includes(b.prey)) {
    b.look = 0.5
    let most = -1e9
    b.prey = null
    for (const m of seen) { const d = Math.hypot(m.x - b.x, m.z - b.z), v = (m.boss ? 40 : m.big ? 3 : 0) + seen.reduce((n, o) => n + (Math.hypot(o.x - m.x, o.z - m.z) < 4), 0) - d * 0.45; if (v > most) { most = v; b.prey = m } }
  }
  const to = b.prey ?? p, dx = to.x - b.x, dz = to.z - b.z, d = Math.hypot(dx, dz), stop = b.prey ? 2.6 + 0.4 * to.scale : 3.5
  b.a += wrap(Math.atan2(dx, dz) - b.a) * (1 - Math.exp(-dt * 11))
  b.pace = 0
  const start = (act) => { b.act = b.last = act; b.at = 0; b.hit = 0; b.a = Math.atan2(dx, dz); b.fromX = b.x; b.fromZ = b.z; const u = Math.min(1, GIANT.leap.far / Math.max(d, 0.01)) * Math.max(0, d - 1) / Math.max(d, 0.01); b.toX = b.x + dx * u; b.toZ = b.z + dz * u; g.events.push({ type: 'swipe', act, x: b.x, z: b.z, a: b.a }) }
  if (b.prey && d > 6.5 && b.last !== 'leap') start('leap')
  else if (b.prey && d < stop + 0.5) start(b.last === 'cleave' ? 'smash' : 'cleave')
  else if (d > stop) { const go = Math.min(d - stop + 0.1, GIANT.speed * (1 + 0.12 * b.turns) * dt); b.x += dx / d * go; b.z += dz / d * go; b.pace = go / dt; if (b.last === 'leap' && d < 5) b.last = '' }
  pushOut(g, b, 0.9)
}

function stepSkills(g, dt) {
  const p = g.player
  const due = g.marks.filter((q) => (q.t -= dt) <= 0)
  if (due.length) g.marks = g.marks.filter((q) => q.t > 0)
  for (const q of due) {
    if (!alive(q.m)) continue
    g.events.push(q.source === 'late' ? { type: 'late', x: q.m.x, z: q.m.z, a: q.a } : { type: 'sever', m: q.m, great: q.source === 'world' })
    damage(g, q.m, q.dmg, Math.sin(q.a) * q.push, Math.cos(q.a) * q.push, q.source)
  }
  if (due.some((q) => q.source !== 'late')) g.events.push({ type: 'open', n: due.length, great: due.some((q) => q.source === 'world') })
  if (p.who === 'knight') {
    // The gauge is what the flame would find: heaps of ash that still lie on the field.
    for (const o of g.ash) {
      o.t += dt
      if (o.lit === null || (o.lit -= dt) > 0) continue
      o.done = true
      kindle(g, o.x, o.z, ASH.near)
      strike(g, o.x, o.z, 0, ASH.radius * (o.big ? 1.4 : 1), Math.PI, ASH.damage * (o.big ? 1.6 : 1), 9, 'ash')
      g.events.push({ type: 'heap', x: o.x, z: o.z, big: o.big })
    }
    g.ash = g.ash.filter((o) => !o.done && (o.t < ASH.life || o.lit !== null))
    p.power = Math.min(100, g.ash.length / ASH.full * 100)
  }
  const f = g.flare
  if (f) {
    const go = Math.min(f.left, f.speed * dt), x = f.x + Math.sin(f.a) * go, z = f.z + Math.cos(f.a) * go
    f.t += dt; f.grown = f.way > 0.01 ? 1 - Math.max(0, f.left - go) / f.way : 1
    const k = f.young + (1 - f.young) * f.grown
    for (const m of near(g, f.x, f.z, x, z, f.width * k)) if (!f.hit.has(m)) { f.hit.add(m); damage(g, m, f.damage, 0, 0, 'flare') }
    kindle(g, x, z, 2.4)
    f.x = x; f.z = z; f.left -= go
    drag(g, x, z, f.pull * k, f.top, dt)
    // At the end of its way it circles, and all it has gathered burns at once.
    if (f.left <= 0.01 && (f.over += dt) > f.wait) {
      const [reach, dmg] = f.blast
      g.flare = null
      kindle(g, x, z, reach + 2)
      strike(g, x, z, 0, reach, Math.PI, dmg, 12, 'blast')
      for (let i = 0; i < (f.great ? 13 : 8); i++) { const a = g.random() * TAU, r = Math.sqrt(g.random()) * reach * 0.75; g.fires.push({ x: x + Math.sin(a) * r, z: z + Math.cos(a) * r, t: -g.random() * 0.2, tick: 0, seed: g.random() }) }
      g.events.push({ type: 'blast', x, z, r: reach, great: Boolean(f.great), n: g.ash.filter((o) => o.lit !== null).length })
    }
  }
  if (g.beast) stepBeast(g, g.beast, dt)
  const S = g.shrine
  if (S) {
    S.t += dt; S.tick -= dt
    while (S.tick <= 0) {
      S.tick += SHRINE.every
      const all = living(g, S.x, S.z, SHRINE.radius)
      for (let i = 0; i <= all.length / SHRINE.share; i++) {
        const m = g.random() < all.length * 0.14 ? all[Math.floor(g.random() * all.length)] : null, a = g.random() * TAU, r = Math.sqrt(g.random()) * SHRINE.radius * 0.9
        cutAt(g, m?.x ?? S.x + Math.sin(a) * r, m?.z ?? S.z + Math.cos(a) * r, SHRINE.damage, 'shred', 1.5)
      }
    }
  }
  const B = g.blue
  if (B) {
    B.t += dt; B.k = Math.min(1, B.k + dt / BLUE.ripe * (p.awake > 0 ? 2 : 1))
    if (!B.ripe && B.k >= 1) { B.ripe = true; g.events.push({ type: 'ripe', x: B.x, z: B.z }) }
    const far = Math.max(1.2, Math.min(BLUE.range, Math.hypot(p.aimX - p.x, p.aimZ - p.z))), a = Math.atan2(p.aimX - p.x, p.aimZ - p.z), dx = p.x + Math.sin(a) * far - B.x, dz = p.z + Math.cos(a) * far - B.z, d = Math.hypot(dx, dz)
    // Quick on its way out, heavier once it carries somebody.
    const go = Math.min(d * 9, B.t < 0.5 ? 30 : BLUE.speed) / Math.max(d, 0.01) * dt
    B.x += dx * go; B.z += dz * go
    const held = p.move === 'blue' && p.input.attack && !p.want && !p.dead
    drag(g, B.x, B.z, BLUE.radius + 1.4 * B.k, BLUE.top, dt); grind(g, B, BLUE.grind, BLUE.every, dt, 1 + B.k)
    if (!held && B.t > BLUE.least) { g.blue = null; burst(g, B, B.k) }
  }
  const R = g.red
  if (R) {
    const go = Math.min(R.left, REDS.speed * dt), x = R.x + Math.sin(R.a) * go, z = R.z + Math.cos(R.a) * go
    R.left -= go
    if (near(g, R.x, R.z, x, z, 0.5).length || R.left <= 0.01) { g.red = null; repel(g, x, z, [REDS.radius, REDS.damage], REDS.push) }
    R.x = x; R.z = z
  }
  const W = g.sweep
  if (W) {
    W.t += dt; W.a += SWEEP.turn * dt * (1 - 0.35 * W.t / SWEEP.life)
    const r = SWEEP.from + (SWEEP.far - SWEEP.from) * W.t / SWEEP.life
    W.x = p.x + Math.sin(W.a) * r; W.z = p.z + Math.cos(W.a) * r
    drag(g, W.x, W.z, SWEEP.radius, 15, dt); grind(g, W, SWEEP.grind, 0.1, dt)
    if (W.t > SWEEP.life) { g.sweep = null; burst(g, W, 1, 1.2) }
  }
  if (g.void) g.void.t += dt
  const joining = p.move === 'purple' && p.hit === 0
  for (const [n, o] of [['lapis', g.lapis], ['ruby', g.ruby]]) {
    if (!o) continue
    o.t += dt
    if (joining) { // they go round each other into her hands
      const u = Math.min(1, p.mt / 0.56), s = n === 'lapis' ? -1 : 1, r = 3.2 * (1 - u * u), q = p.a + s * (1.35 - 2.4 * u), k = 1 - Math.exp(-dt * 13)
      o.x += (p.x + Math.sin(p.a) * 1.6 + Math.sin(q) * r - o.x) * k; o.z += (p.z + Math.cos(p.a) * 1.6 + Math.cos(q) * r - o.z) * k
      continue
    }
    if (n === 'lapis') { drag(g, o.x, o.z, PAIR.pull, BLUE.top, dt); grind(g, o, PAIR.grind, 0.2, dt) } else if ((o.tick -= dt) <= 0) { o.tick = PAIR.every; repel(g, o.x, o.z, PAIR.pulse, 10) }
    if (o.t > PAIR.life) { g[n] = null; if (n === 'lapis') burst(g, o, 1); else repel(g, o.x, o.z, [REDS.radius, REDS.damage], REDS.push) }
  }
  // The third colour: whatever it passes over has never been.
  const V = g.purple
  if (V) {
    const go = PURPLE.speed * dt
    V.x += Math.sin(V.a) * go; V.z += Math.cos(V.a) * go; V.far += go
    for (const m of living(g, V.x, V.z, V.half)) if (!V.hit.has(m)) { V.hit.add(m); damage(g, m, m.boss ? PURPLE.boss[+V.great] : PURPLE.damage, 0, 0, 'purple') }
    for (const o of g.orbs) if (Math.hypot(o.x - V.x, o.z - V.z) < V.half + 0.5) o.t = ORB.life
    if ((V.step += go) > 1.5) { V.step = 0; g.events.push({ type: 'erase', x: V.x, z: V.z, a: V.a, r: V.half }) }
    if (Math.hypot(V.x, V.z) > ARENA + 5 && V.far > 8) g.purple = null
  }
  // What his shadow owes.
  for (const e of g.echoes) if ((e.t -= dt) <= 0) {
    const n = strike(g, e.x, e.z, e.a, e.reach, e.half, e.dmg, 3, 'echo')
    g.events.push({ type: 'echo', x: e.x, z: e.z, a: e.a, name: e.name, i: e.i, reach: e.reach, n })
  }
  if (g.echoes.length) g.echoes = g.echoes.filter((e) => e.t > 0)
  const d = g.decoy
  if (d && (d.t += dt) > DECOY.wait) { g.decoy = null; const n = strike(g, d.x, d.z, 0, DECOY.reach, Math.PI, DECOY.damage, 10, 'thorns'); g.events.push({ type: 'thorns', x: d.x, z: d.z, r: DECOY.reach * 0.8, n, decoy: true }) }
  const T = g.thorns
  if (T) {
    const was = T.t, [at, dmg] = THORNS.again
    T.t += dt
    if (was < at && T.t >= at) { const n = strike(g, T.x, T.z, 0, THORNS.radius, Math.PI, dmg, 9, 'thorns'); g.events.push({ type: 'shards', x: T.x, z: T.z, r: THORNS.radius, n }) }
    if (T.t > at + 0.3) g.thorns = null
  }
  // Each sword picks somebody under the cloud; those that find nobody fall where they like.
  const Q = g.rain
  if (Q) {
    Q.tick -= dt
    while (Q.tick <= 0 && Q.n < RAIN.count) {
      const all = living(g, Q.x, Q.z, RAIN.radius), m = g.random() < 0.7 ? all[Math.floor(g.random() * all.length)] : null, a = g.random() * TAU, r = Math.sqrt(g.random()) * RAIN.radius
      g.blades.push({ x: m?.x ?? Q.x + Math.sin(a) * r, z: m?.z ?? Q.z + Math.cos(a) * r, t: RAIN.fall, seed: g.random() })
      g.events.push({ type: 'falling', x: g.blades.at(-1).x, z: g.blades.at(-1).z, n: Q.n })
      Q.n++; Q.tick += RAIN.every
    }
    if (Q.n >= RAIN.count) g.rain = null
  }
  for (const b of g.blades) if ((b.t -= dt) <= 0) { const n = strike(g, b.x, b.z, 0, RAIN.reach, Math.PI, RAIN.damage, 2, 'rain'); g.events.push({ type: 'drop', x: b.x, z: b.z, n }) }
  if (g.blades.length) g.blades = g.blades.filter((b) => b.t > 0)
  const L = g.pillar
  if (L) {
    const was = L.t
    L.t += dt
    if (L.t < PILLAR.wait) drag(g, L.x, L.z, PILLAR.pull, 16, dt)
    else if (was < PILLAR.wait) { const n = strike(g, L.x, L.z, 0, PILLAR.radius, Math.PI, PILLAR.damage, 5, 'pillar'); g.events.push({ type: 'column', x: L.x, z: L.z, r: PILLAR.radius, n }) }
    if (L.t > PILLAR.wait + PILLAR.life) g.pillar = null
  }
  // Before it, the whole field holds its breath; then the sphere passes over everything once.
  if (p.move === 'zero' && p.hit === 0) for (const m of g.mobs) if (alive(m)) { if (m.boss) m.still = Math.max(m.still ?? 0, 0.1); else halt(m, 0.4) }
  const O = g.zero
  if (O) {
    O.r += ZERO.speed * dt
    for (const m of g.mobs) if (alive(m) && m.state !== 'rise' && !O.hit.has(m)) { const dx = m.x - O.x, dz = m.z - O.z, l = Math.hypot(dx, dz) || 1; if (l < O.r) { O.hit.add(m); damage(g, m, ZERO.damage, dx / l * 10, dz / l * 10, 'zero') } }
    if (O.r > ARENA * 2 + 2) g.zero = null
  }
  for (const w of g.fangs) {
    const go = Math.min(FANG.speed * dt, FANG.range - w.far), x = w.x + Math.sin(w.a) * go, z = w.z + Math.cos(w.a) * go
    for (const m of near(g, w.x, w.z, x, z, lerp(...FANG.width, w.far / FANG.range))) if (!w.hit.has(m)) { w.hit.add(m); damage(g, m, FANG.damage, Math.sin(w.a) * 9, Math.cos(w.a) * 9, 'fang') }
    w.x = x; w.z = z; w.far += Math.max(go, 1e-3)
  }
  if (g.fangs.length) g.fangs = g.fangs.filter((w) => w.far < FANG.range - 0.01)
  const E = g.swords
  if (E) {
    E.t += dt; E.a += SWORDS.turn * dt; E.x = p.x; E.z = p.z
    for (const m of living(g, p.x, p.z, SWORDS.radius + SWORDS.width + 0.6)) {
      if (Math.hypot(m.x - p.x, m.z - p.z) < SWORDS.radius - SWORDS.width - 0.6 || (E.hit.get(m) ?? -9) > E.t - SWORDS.every) continue
      const q = wrap((Math.atan2(m.x - p.x, m.z - p.z) - E.a) * SWORDS.count) / SWORDS.count
      if (Math.abs(q) * SWORDS.radius > SWORDS.width) continue
      E.hit.set(m, E.t); damage(g, m, SWORDS.damage, 0, 0, 'orbit'); if (!m.prop) power(g, 0.5)
    }
    for (const o of g.orbs) if (Math.abs(Math.hypot(o.x - p.x, o.z - p.z) - SWORDS.radius) < 0.6) { o.t = ORB.life; g.events.push({ type: 'pop', x: o.x, z: o.z, cut: true }) }
    if (E.t > SWORDS.life || p.dead) { g.swords = null; p.cd.ring = p.most.ring = SWORDS.rest; g.events.push({ type: 'sheathe', x: p.x, z: p.z, a: E.a }) }
  }
  for (const f of g.flights) {
    if ((f.wait -= dt) > 0) continue
    const V = SWORDS.volley, go = V.speed * dt
    if (f.m && alive(f.m) && !f.hit.has(f.m)) f.a += wrap(Math.atan2(f.m.x - f.x, f.m.z - f.z) - f.a) * (1 - Math.exp(-dt * 16))
    const x = f.x + Math.sin(f.a) * go, z = f.z + Math.cos(f.a) * go
    for (const m of near(g, f.x, f.z, x, z, V.wide)) if (!f.hit.has(m)) { f.hit.add(m); damage(g, m, V.damage, Math.sin(f.a) * 6, Math.cos(f.a) * 6, 'swords'); g.events.push({ type: 'pierce', x: m.x, z: m.z, a: f.a }) }
    f.x = x; f.z = z; f.far += go
  }
  if (g.flights.length) g.flights = g.flights.filter((f) => f.far < SWORDS.volley.range)
  const Y = g.breath
  if (Y) {
    Y.t += dt; Y.tick -= dt; Y.k = Math.min(1, Y.t / 0.2); Y.x = p.x; Y.z = p.z; Y.a = p.a
    const reach = Y.reach * (0.35 + 0.65 * Y.k), s = Math.sin(p.a), c = Math.cos(p.a)
    while (Y.tick <= 0) { Y.tick += BREATH.every; strike(g, p.x, p.z, p.a, reach, Y.half, Y.damage, 0.45, 'breath') }
    if ((Y.drop -= dt) <= 0) { Y.drop = 0.16; const d = reach * (0.35 + 0.6 * g.random()), w = (g.random() - 0.5) * Y.half * 1.5; g.fires.push({ x: p.x + Math.sin(p.a + w) * d, z: p.z + Math.cos(p.a + w) * d, t: 0, tick: 0.2, seed: g.random() }) }
  }
  if (p.who === 'drake' && p.awake > 0 && !(p.move === 'blaze' && p.mt > 0.2 && p.mt < 1.5)) for (const m of living(g, p.x, p.z, DRAGON.body + 0.6)) if (!m.boss && !m.prop) { const dx = m.x - p.x, dz = m.z - p.z, d = Math.hypot(dx, dz) || 1; m.x += dx / d * 7 * dt; m.z += dz / d * 7 * dt }
  if (p.move === 'swoop' && p.mt > 0.1 && p.mt < 0.56) {
    if (p.mt - dt <= 0.1) p.swept = new Set()
    for (const m of living(g, p.x, p.z, SWOOP.width)) if (!p.swept?.has(m)) { (p.swept ??= new Set()).add(m); const u = Math.sign(Math.cos(p.a) * (m.x - p.x) - Math.sin(p.a) * (m.z - p.z)) || 1; damage(g, m, SWOOP.damage, Math.cos(p.a) * u * 13 + Math.sin(p.a) * 5, -Math.sin(p.a) * u * 13 + Math.cos(p.a) * 5, 'swoop') }
  }
  if (p.move === 'blaze' && p.mt > BLAZE.from && p.mt < BLAZE.till) {
    const x = p.x + Math.sin(p.a) * BLAZE.ahead, z = p.z + Math.cos(p.a) * BLAZE.ahead
    if (p.mt - dt <= BLAZE.from) p.burn = [0, x, z, 0]
    const B = p.burn ??= [0, x, z, 0]
    if ((B[0] -= dt) <= 0) { B[0] += BLAZE.every; strike(g, x, z, 0, BLAZE.radius, Math.PI, BLAZE.damage, 3, 'blaze') }
    if (!B[3] || Math.hypot(x - B[1], z - B[2]) > 0.95) { B[1] = x; B[2] = z; B[3]++; for (const w of [-0.9, 0.9]) g.fires.push({ x: x + Math.cos(p.a) * w, z: z - Math.sin(p.a) * w, t: -0.1 * g.random(), tick: 0, seed: g.random(), life: 4.6 }) }
  }
  const K = g.comet
  if (K) {
    K.r += COMET.speed * dt
    for (const m of g.mobs) if (alive(m) && m.state !== 'rise' && !K.hit.has(m)) { const dx = m.x - K.x, dz = m.z - K.z, l = Math.hypot(dx, dz) || 1; if (l < K.r) { K.hit.add(m); damage(g, m, COMET.damage, dx / l * 13, dz / l * 13, 'comet') } }
    if (K.r > ARENA * 2 + 2) g.comet = null
  }
  for (const o of g.orbs) {
    if (g.void && Math.hypot(o.x - g.void.x, o.z - g.void.z) < VOID.radius) continue
    o.t += dt; o.x += Math.sin(o.a) * ORB.speed * dt; o.z += Math.cos(o.a) * ORB.speed * dt
    if (o.t < ORB.life && !p.dead && Math.hypot(o.x - p.x, o.z - p.z) < ORB.size + 0.35 && !safe(p)) { o.t = ORB.life; g.events.push({ type: 'pop', x: o.x, z: o.z }); wound(g, null, FOES.shaman.damage) }
    else if (g.blocks.some(([x, z, r]) => Math.hypot(o.x - x, o.z - z) < r)) { o.t = ORB.life; g.events.push({ type: 'pop', x: o.x, z: o.z }) }
  }
  g.orbs = g.orbs.filter((o) => o.t < ORB.life)
  for (const f of g.fires) {
    f.t += dt
    if (f.t < 0 || (f.tick -= dt) > 0) continue
    f.tick = FIRE.every
    for (const m of g.mobs) if (Math.hypot(m.x - f.x, m.z - f.z) < FIRE.radius) damage(g, m, FIRE.damage, 0, 0, 'fire')
  }
  g.fires = g.fires.filter((f) => f.t < (f.life ?? FIRE.life))
}

export function step(g, dt, input) {
  g.t += dt
  if ((g.streakT -= dt) <= 0) g.streak = 0
  stepPlayer(g, dt, input)
  stepMobs(g, dt)
  stepSkills(g, dt)
  if (g.night !== null) { stepGoals(g, dt); stepNight(g, dt) }
  const N = NIGHTS[g.night]
  if (N && g.phase !== 'fight') return
  const want = N ? N.want[0] + (N.want[1] - N.want[0]) * (1 - g.clock / N.time) : Math.min(MAX_MOBS - 10, 34 + g.t * 1.1)
  g.spawnIn -= dt
  if (g.spawnIn <= 0 && !g.player.dead) {
    const living = g.mobs.filter(foe).length
    for (let i = 0; i < 6 && living + i < want && g.mobs.length < MAX_MOBS; i++) { const kind = pick(g); spawn(g, undefined, kind) }
    g.spawnIn = living < want * 0.4 ? 0.35 : 0.9
  }
}
