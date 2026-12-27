import { SOFT } from './combat.js'
// Everything is synthesised: no audio files.
let ctx, out, band, noise, last = {}
// What is heard: everything, only the fight, or nothing.
const MUSIC = 0.22, HEARD = ['Nhạc và tiếng', 'Chỉ tiếng đánh', 'Tắt tiếng']
export const sound = { on: true, mode: 0 }
// Building the audio engine takes a tenth of a second, so it happens while loading; the first click only wakes it.
export function startSound() { prepareSound(); ctx.resume() }
export function prepareSound() {
  if (ctx) return
  ctx = new AudioContext()
  const squash = ctx.createDynamicsCompressor(); squash.threshold.value = -16; squash.ratio.value = 5
  out = ctx.createGain(); out.gain.value = 0.55; out.connect(squash).connect(ctx.destination)
  band = ctx.createGain(); band.gain.value = MUSIC; band.connect(out)
  noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate)
  const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
  // Night wind.
  const n = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), l = ctx.createOscillator(), lg = ctx.createGain()
  n.buffer = noise; n.loop = true; f.type = 'bandpass'; f.frequency.value = 320; f.Q.value = 1.4; g.gain.value = 0.05; l.frequency.value = 0.11; lg.gain.value = 150
  l.connect(lg).connect(f.frequency); n.connect(f).connect(g).connect(out); n.start(); l.start()
  for (const [hz, v] of [[55, 0.035], [82.5, 0.018], [65.4, 0.014]]) { const o = ctx.createOscillator(), q = ctx.createGain(); o.type = 'triangle'; o.frequency.value = hz; q.gain.value = v; o.connect(q).connect(out); o.start() }
}
export function mute() {
  sound.mode = (sound.mode + 1) % 3; sound.on = sound.mode < 2
  if (out) { out.gain.setTargetAtTime(sound.on ? 0.55 : 0, ctx.currentTime, 0.05); band.gain.setTargetAtTime(sound.mode ? 0 : MUSIC, ctx.currentTime, 0.05) }
  return HEARD[sound.mode]
}

function hiss({ at = 0, time, from, to, q = 1, gain, type = 'bandpass', rise = 0.01, into = out }) {
  const t = ctx.currentTime + at, n = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain()
  n.buffer = noise; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + time)
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + rise); g.gain.exponentialRampToValueAtTime(0.0008, t + time)
  n.connect(f).connect(g).connect(into); n.start(t, Math.random()); n.stop(t + time + 0.02)
}
function tone({ at = 0, time, from, to = from, gain, type = 'sine', rise = 0.004, into = out }) {
  const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain()
  o.type = type; o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(to, t + time)
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + rise); g.gain.exponentialRampToValueAtTime(0.0008, t + time)
  o.connect(g).connect(into); o.start(t); o.stop(t + time + 0.02)
}
const PLAY = {
  // One cut: a thin edge of air, never twice the same. In the domain they come by the dozen, so each is only a whisper.
  slice: (e) => { const k = 0.8 + Math.random() * 0.5, soft = e.source === 'shred'; hiss({ time: soft ? 0.07 : 0.11, from: 9500 * k, to: 2200 * k, q: 1.5, gain: soft ? 0.34 : 0.62, rise: 0.002 }); if (!soft) tone({ time: 0.07, from: 2600 * k, to: 1500 * k, gain: 0.05, type: 'triangle' }) },
  // The net: a dozen edges in a tenth of a second, then the ground gives way.
  net: () => { for (let i = 0; i < 11; i++) hiss({ at: i * 0.016, time: 0.06, from: 4500 + Math.random() * 5000, to: 1500, q: 1.6, gain: 0.42, rise: 0.001 }); tone({ time: 0.4, from: 150, to: 38, gain: 0.95 }); hiss({ at: 0.05, time: 0.4, from: 1500, to: 160, q: 0.6, gain: 0.6, type: 'lowpass', rise: 0.004 }) },
  // The giant: a drum under the earth, then a voice too low for a man; the drum is one stroke on bronze.
  summon: () => { PLAY.quake(); tone({ time: 1.2, from: 62, to: 41, gain: 0.8, type: 'sawtooth', rise: 0.12 }); tone({ at: 0.1, time: 1.1, from: 93, to: 58, gain: 0.35, type: 'sawtooth', rise: 0.2 }); hiss({ at: 0.1, time: 1, from: 700, to: 200, q: 1.4, gain: 0.5, rise: 0.2 }) },
  drumbeat: () => { for (const [f, v] of [[392, 0.2], [587, 0.14], [1046, 0.09], [1571, 0.05]]) tone({ time: 1.3, from: f, to: f * 0.99, gain: v, type: 'triangle', rise: 0.002 }); hiss({ time: 0.05, from: 5200, to: 2200, q: 3, gain: 0.4, rise: 0.001 }) },
  maul: (e) => { if (e.act === 'cleave') { hiss({ time: 0.2, from: 3600, to: 420, q: 0.9, gain: 0.7, rise: 0.02 }); if (e.n) tone({ time: 0.16, from: 170, to: 60, gain: 0.55 }) } else PLAY.slam() },
  kindle: () => { tone({ time: 0.6, from: 98, to: 196, gain: 0.2, type: 'sawtooth', rise: 0.5 }); hiss({ time: 0.62, from: 260, to: 2600, q: 0.9, gain: 0.45, rise: 0.5 }); for (let i = 0; i < 6; i++) hiss({ at: 0.1 + i * 0.08, time: 0.03, from: 5000, to: 2600, q: 2, gain: 0.2, rise: 0.001 }) },
  loose: () => { hiss({ time: 0.55, from: 4200, to: 320, q: 0.7, gain: 0.95, rise: 0.004 }); tone({ time: 0.4, from: 210, to: 60, gain: 0.7 }) },
  heap: (e) => { const k = 0.8 + Math.random() * 0.5; tone({ time: 0.42, from: 150 * k, to: 36, gain: e.big ? 0.8 : 0.55 }); hiss({ time: 0.36, from: 3600 * k, to: 160, q: 0.5, gain: 0.55, type: 'lowpass', rise: 0.003 }) },
  blast: () => { PLAY.slam(); hiss({ at: 0.1, time: 1.4, from: 1400, to: 240, q: 0.7, gain: 0.4, rise: 0.1 }) },
  // The shrine: bells far below and a breath held; then stone and bone break the ground.
  rite: () => { for (const f of [55, 82.4, 87.3, 116.5]) tone({ time: 1.15, from: f, to: f * 1.06, gain: 0.2, type: 'sawtooth', rise: 0.85 }); for (const at of [0, 0.36, 0.7]) tone({ at, time: 0.9, from: 698, to: 690, gain: 0.09, type: 'triangle', rise: 0.003 }) },
  risen: () => { PLAY.quake(); for (const [f, v] of [[87, 0.4], [131, 0.24], [208, 0.16], [330, 0.09]]) tone({ time: 2.8, from: f, to: f * 0.985, gain: v, type: 'triangle', rise: 0.01 }); for (let i = 0; i < 8; i++) tone({ at: 0.05 + Math.random() * 0.5, time: 0.08, from: 700 + Math.random() * 900, to: 400, gain: 0.12, type: 'triangle' }) },
  glint: () => { for (const [f, v] of [[3520, 0.1], [5274, 0.07]]) tone({ time: 0.45, from: f, gain: v, type: 'triangle' }) },
  edge: () => { hiss({ time: 0.16, from: 9000, to: 1500, q: 1, gain: 1.28, rise: 0.002 }); hiss({ at: 0.28, time: 0.24, from: 6500, to: 2400, q: 6, gain: 0.4, rise: 0.12 }) },
  open: () => PLAY.cut(),
  // The state begins: a drum, a rising fifth, a rush of air. The mage and the swordsman have their own.
  awake: () => { tone({ time: 1.4, from: 110, to: 30, gain: 1 }); hiss({ time: 1.2, from: 300, to: 7000, q: 0.9, gain: 0.7, rise: 0.12 }); for (const [i, k] of [1, 1.5, 2, 3].entries()) tone({ at: 0.04 * i, time: 1.8, from: 220 * k, gain: 0.1, type: 'sawtooth', rise: 0.05 }) },
  asleep: () => { tone({ time: 0.9, from: 440, to: 165, gain: 0.12, type: 'triangle' }); hiss({ time: 0.8, from: 3000, to: 300, q: 0.8, gain: 0.25 }) },
  // The mage. Blue is a deep note sinking, red a crack that leaves, purple both at once.
  blink: () => { hiss({ time: 0.12, from: 900, to: 7000, q: 1.6, gain: 0.4, rise: 0.09 }); tone({ time: 0.3, from: 1760, to: 440, gain: 0.1, type: 'triangle' }); tone({ at: 0.08, time: 0.22, from: 120, to: 50, gain: 0.4 }) },
  blue: () => { tone({ time: 0.5, from: 210, to: 74, gain: 0.34 }); hiss({ time: 0.45, from: 3800, to: 260, q: 3.2, gain: 0.32, rise: 0.05 }) },
  hum: () => { tone({ time: 0.5, from: 62, to: 70, gain: 0.26, type: 'triangle', rise: 0.14 }); hiss({ time: 0.5, from: 420, to: 260, q: 5, gain: 0.26, rise: 0.16 }) },
  ripe: () => { for (const f of [659, 988]) tone({ time: 0.6, from: f, gain: 0.09, type: 'triangle' }) },
  burst: (e) => { const k = 0.5 + 0.6 * e.k; tone({ time: 0.5, from: 150, to: 34, gain: 0.8 * k }); hiss({ time: 0.35, from: 700, to: 5200, q: 0.8, gain: 0.7 * k, rise: 0.012 }) },
  sweep: () => { for (let i = 0; i < 4; i++) hiss({ at: i * 0.5, time: 0.62, from: 260, to: 1500 + i * 260, q: 1.6, gain: 0.42, rise: 0.3 }); tone({ time: 2.1, from: 55, to: 92, gain: 0.34, type: 'triangle', rise: 0.5 }) },
  snap: () => { hiss({ time: 0.05, from: 5200, to: 2600, q: 1.2, gain: 0.8, rise: 0.001 }); hiss({ at: 0.03, time: 0.3, from: 8000, to: 1200, q: 1, gain: 0.45, rise: 0.004 }) },
  repel: () => { hiss({ time: 0.09, from: 9000, to: 1200, q: 0.5, gain: 1, rise: 0.001 }); tone({ time: 0.7, from: 170, to: 30, gain: 0.95 }); hiss({ at: 0.03, time: 0.7, from: 2600, to: 120, q: 0.5, gain: 0.6, type: 'lowpass', rise: 0.004 }) },
  ward: (e) => { for (const f of e.broken ? [1319, 1245, 932] : [2637, 3951]) tone({ time: e.broken ? 0.7 : 0.35, from: f, to: f * (e.broken ? 0.6 : 0.99), gain: 0.1, type: 'triangle' }); hiss({ time: 0.18, from: 6000, to: 3000, q: 4, gain: e.broken ? 0.7 : 0.25 }) },
  // All sound is drawn in, then nothing, then a wide still chord.
  hush: () => { hiss({ time: 0.94, from: 260, to: 7600, q: 1.5, gain: 0.5, rise: 0.88 }); tone({ time: 0.94, from: 55, to: 220, gain: 0.3, type: 'triangle', rise: 0.85 }) },
  voided: () => { tone({ time: 1.8, from: 98, to: 24, gain: 1 }); for (const [f, v] of [[196, 0.14], [294, 0.12], [440, 0.1], [659, 0.08], [988, 0.05]]) tone({ at: 0.08, time: 3.6, from: f, to: f * 1.004, gain: v, type: 'triangle', rise: 0.35 }); hiss({ at: 0.02, time: 2.4, from: 6000, to: 500, q: 0.7, gain: 0.4, rise: 0.01 }) },
  charge: () => { for (const [f, to] of [[73, 147], [110, 233], [156, 311]]) tone({ time: 0.8, from: f, to, gain: 0.16, type: 'sawtooth', rise: 0.7 }); hiss({ time: 0.78, from: 300, to: 6000, q: 2, gain: 0.45, rise: 0.7 }) },
  purple: () => { hiss({ time: 0.12, from: 10000, to: 1500, q: 0.4, gain: 1, rise: 0.001 }); tone({ time: 1.7, from: 130, to: 22, gain: 1 }); tone({ time: 1.1, from: 311, to: 55, gain: 0.2, type: 'sawtooth' }); hiss({ at: 0.04, time: 1.5, from: 3200, to: 90, q: 0.5, gain: 0.85, type: 'lowpass', rise: 0.01 }); for (let i = 0; i < 9; i++) hiss({ at: 0.08 + i * 0.07, time: 0.05, from: 7000, to: 2500, q: 1, gain: 0.3, rise: 0.001 }) },
  dash: () => hiss({ time: 0.3, from: 2600, to: 300, q: 0.8, gain: 0.45, rise: 0.02 }),
  leap: () => hiss({ time: 0.5, from: 250, to: 1600, q: 1, gain: 0.35, rise: 0.2 }),
  hit: () => { hiss({ time: 0.09, from: 1800, to: 300, q: 0.7, gain: 0.935, type: 'lowpass', rise: 0.002 }); tone({ time: 0.12, from: 170, to: 55, gain: 0.765 }); for (const f of [2310, 3470]) tone({ time: 0.13, from: f * (0.95 + Math.random() * 0.1), gain: 0.06, type: 'triangle' }) },
  tick: () => tone({ time: 0.12, from: 1500 + Math.random() * 900, gain: 0.05, type: 'triangle' }),
  slam: () => { tone({ time: 1.1, from: 120, to: 26, gain: 1 }); hiss({ time: 0.9, from: 5000, to: 90, q: 0.5, gain: 0.95, type: 'lowpass', rise: 0.003 }); hiss({ at: 0.06, time: 1.6, from: 900, to: 200, q: 0.6, gain: 0.25 }) },
  ult: () => { for (const f of [41, 61.7, 82.4, 87.3]) tone({ time: 1.6, from: f, to: f * 1.12, gain: 0.26, type: 'sawtooth', rise: 1.1 }); hiss({ time: 1.55, from: 120, to: 3500, q: 2, gain: 0.35, rise: 1.3 }) },
  cut: () => { hiss({ time: 0.35, from: 9000, to: 1200, q: 0.8, gain: 1, rise: 0.002 }); tone({ time: 1.8, from: 90, to: 24, gain: 1 }); hiss({ at: 0.16, time: 2, from: 3000, to: 60, q: 0.5, gain: 0.9, type: 'lowpass' }) },
  // The swordsman: silk, a thin blade ringing, and water that closes over it.
  ink: (e) => { const n = Number(e.name[4]), k = 1.25 - 0.17 * n; hiss({ time: 0.13 + 0.05 * n, from: 7200 * k, to: 900 * k, q: 1.1, gain: 0.72, rise: 0.012 }); tone({ time: 0.32, from: 1870 * k, to: 1790 * k, gain: 0.05, type: 'triangle' }); if (n === 3) tone({ time: 0.3, from: 140, to: 48, gain: 0.5 }) },
  echo: (e) => { hiss({ time: 0.16, from: 2400, to: 380, q: 1.4, gain: 0.3, rise: 0.03 }); if (e.n) tone({ time: 0.1, from: 120, to: 60, gain: 0.25 }) },
  sink: () => { hiss({ time: 0.3, from: 1500, to: 160, q: 1.3, gain: 0.5, rise: 0.04 }); tone({ time: 0.26, from: 300, to: 70, gain: 0.35 }) },
  late: () => { hiss({ time: 0.09, from: 9000, to: 2600, q: 1.6, gain: 0.5, rise: 0.001 }); tone({ time: 0.2, from: 2480, to: 2300, gain: 0.05, type: 'triangle' }) },
  thorns: () => { for (let i = 0; i < 7; i++) hiss({ at: i * 0.014, time: 0.05, from: 3000 + Math.random() * 3600, to: 900, q: 1.5, gain: 0.4, rise: 0.001 }); tone({ time: 0.5, from: 130, to: 34, gain: 0.95 }); hiss({ at: 0.03, time: 0.4, from: 1300, to: 140, q: 0.6, gain: 0.6, type: 'lowpass', rise: 0.003 }) },
  shards: () => { for (let i = 0; i < 9; i++) tone({ at: Math.random() * 0.2, time: 0.25, from: 1300 + Math.random() * 2600, gain: 0.06, type: 'triangle' }); hiss({ time: 0.35, from: 7000, to: 900, q: 0.7, gain: 0.7, rise: 0.002 }) },
  gather: (e) => { const f = 92 + 130 * e.k; tone({ time: 0.34, from: f, to: f * 1.06, gain: 0.16 + 0.1 * e.k, type: 'triangle', rise: 0.12 }); hiss({ time: 0.34, from: 600 + 2600 * e.k, to: 900 + 3600 * e.k, q: 5, gain: 0.2, rise: 0.14 }) },
  brim: () => { for (const f of [988, 1480]) tone({ time: 0.7, from: f, gain: 0.1, type: 'triangle' }) },
  ray: (e) => { const k = 0.55 + 0.45 * e.k; hiss({ time: 0.09, from: 10000, to: 2200, q: 0.5, gain: k, rise: 0.001 }); tone({ time: 0.5 + 0.7 * e.k, from: 190, to: 30, gain: k }); tone({ time: 0.5, from: 1480, to: 370, gain: 0.12 * k, type: 'triangle' }); hiss({ at: 0.03, time: 0.5 + 0.7 * e.k, from: 3400, to: 140, q: 0.5, gain: 0.7 * k, type: 'lowpass', rise: 0.01 }) },
  nightfall: () => { tone({ time: 2.2, from: 82, to: 27, gain: 1 }); for (const [f, v] of [[123, 0.16], [185, 0.13], [262, 0.09], [370, 0.06]]) tone({ at: 0.05, time: 3, from: f * 1.03, to: f, gain: v, type: 'triangle', rise: 0.25 }); hiss({ time: 1.8, from: 4200, to: 180, q: 0.7, gain: 0.55, rise: 0.02 }) },
  drop: () => { hiss({ time: 0.07, from: 6500, to: 1500, q: 1.3, gain: 0.42, rise: 0.001 }); tone({ time: 0.12, from: 210 + Math.random() * 60, to: 70, gain: 0.3 }) },
  column: () => { PLAY.slam(); for (const f of [370, 555, 740]) tone({ time: 1.2, from: f, to: f * 1.02, gain: 0.08, type: 'triangle', rise: 0.02 }) },
  // Everything goes quiet, one string is drawn tighter and tighter, and then only the low note is left.
  silence: () => { hiss({ time: 1.7, from: 5200, to: 90, q: 1.2, gain: 0.45, rise: 0.1 }); tone({ time: 1.75, from: 110, to: 494, gain: 0.13, type: 'triangle', rise: 1.6 }) },
  zero: () => { tone({ time: 2.8, from: 96, to: 20, gain: 1 }); hiss({ time: 0.12, from: 11000, to: 1800, q: 0.4, gain: 0.9, rise: 0.001 }); hiss({ at: 0.05, time: 2.4, from: 2600, to: 60, q: 0.5, gain: 0.95, type: 'lowpass', rise: 0.05 }); for (const [f, v] of [[147, 0.13], [220, 0.1], [311, 0.07]]) tone({ at: 0.2, time: 3.2, from: f, to: f * 0.97, gain: v, type: 'triangle', rise: 0.3 }) },
  // The dragon-man: heavy bright steel, leather wings, a throat full of fire.
  fang: (e) => { const n = Number(e.name[4]), k = 1.2 - 0.14 * n; hiss({ time: 0.12 + 0.05 * n, from: 6400 * k, to: 700 * k, q: 0.9, gain: 0.8, rise: 0.01 }); for (const f of [1180, 1770]) tone({ time: 0.3, from: f * k, to: f * k * 0.97, gain: 0.05, type: 'triangle' }); if (n === 3) { tone({ time: 0.45, from: 170, to: 46, gain: 0.7 }); hiss({ at: 0.05, time: 0.5, from: 1200, to: 3600, q: 1.4, gain: 0.45, rise: 0.1 }) } },
  flap: () => { hiss({ time: 0.26, from: 1300, to: 170, q: 0.8, gain: 0.8, rise: 0.03 }); tone({ time: 0.2, from: 120, to: 48, gain: 0.45 }) },
  drawn: () => { for (let i = 0; i < 8; i++) { tone({ at: i * 0.035, time: 0.7, from: 1320 * 1.06 ** i, gain: 0.05, type: 'triangle' }); hiss({ at: i * 0.035, time: 0.1, from: 7600, to: 4000, q: 4, gain: 0.2, rise: 0.002 }) } },
  volley: () => { for (let i = 0; i < 8; i++) hiss({ at: i * 0.045, time: 0.16, from: 8200, to: 1300, q: 1.5, gain: 0.5, rise: 0.002 }); tone({ time: 0.3, from: 220, to: 90, gain: 0.4 }) },
  pierce: () => { hiss({ time: 0.09, from: 9000, to: 1800, q: 1.2, gain: 0.5, rise: 0.001 }); tone({ time: 0.16, from: 240, to: 70, gain: 0.35 }) },
  breath: (e) => { hiss({ time: 0.3, from: 200, to: 1800, q: 0.7, gain: 0.8, rise: 0.08 }); tone({ time: 0.5, from: e.great ? 70 : 92, to: 60, gain: 0.4, type: 'sawtooth', rise: 0.05 }) },
  burning: () => { hiss({ time: 0.4, from: 900, to: 620, q: 0.5, gain: 0.55, rise: 0.12 }); hiss({ time: 0.36, from: 2900, to: 1700, q: 0.9, gain: 0.22, rise: 0.1 }); tone({ time: 0.38, from: 66, to: 58, gain: 0.25, type: 'sawtooth', rise: 0.1 }) },
  roar: () => { for (const [f, v] of [[92, 0.42], [117, 0.26], [186, 0.17]]) { tone({ time: 0.5, from: f * 0.8, to: f * 1.5, gain: v, type: 'sawtooth', rise: 0.16 }); tone({ at: 0.36, time: 1.3, from: f * 1.5, to: f * 0.62, gain: v, type: 'sawtooth', rise: 0.06 }) } hiss({ time: 1.6, from: 600, to: 260, q: 1.6, gain: 0.7, rise: 0.22 }); hiss({ at: 0.1, time: 1.2, from: 2400, to: 900, q: 1, gain: 0.3, rise: 0.2 }) },
  rend: () => { for (let i = 0; i < 3; i++) hiss({ at: i * 0.022, time: 0.15, from: 4600 - 800 * i, to: 380, q: 0.9, gain: 0.6, rise: 0.004 }); tone({ time: 0.22, from: 150, to: 44, gain: 0.7 }) },
  gale: () => { hiss({ time: 0.75, from: 260, to: 1900, q: 0.7, gain: 0.95, rise: 0.05 }); tone({ time: 0.6, from: 130, to: 30, gain: 0.9 }); hiss({ at: 0.2, time: 1, from: 1500, to: 220, q: 0.8, gain: 0.45, rise: 0.1 }) },
  soaring: () => { PLAY.flap(); PLAY.roar(); hiss({ at: 1.1, time: 0.62, from: 380, to: 5200, q: 1.6, gain: 0.7, rise: 0.55 }); tone({ at: 1.1, time: 0.6, from: 700, to: 150, gain: 0.25, type: 'sawtooth', rise: 0.4 }) },
  comet: () => { PLAY.quake(); PLAY.zero(); hiss({ at: 0.05, time: 2.6, from: 2400, to: 200, q: 0.5, gain: 0.8, rise: 0.05 }) },
  // What stands on the field.
  goal: (e) => { if (e.kind === 'altar' || e.kind === 'kiln') PLAY.quake(); for (const [i, f] of [294, 440].entries()) tone({ at: 0.1 + i * 0.16, time: 1.4, from: f, gain: 0.12, type: 'triangle', rise: 0.01 }) },
  reached: () => { for (const [i, f] of [440, 587, 740, 880].entries()) tone({ at: i * 0.08, time: 1.3, from: f, gain: 0.11, type: 'triangle', rise: 0.01 }) },
  kindling: () => { hiss({ time: 0.6, from: 700, to: 2600, q: 0.8, gain: 0.35, rise: 0.25 }) },
  brazier: () => { PLAY.boom(); tone({ time: 2.4, from: 147, to: 145, gain: 0.35, type: 'triangle' }) },
  moonburst: () => { PLAY.boom(); for (const f of [523, 784, 1046]) tone({ time: 1.6, from: f, gain: 0.09, type: 'triangle', rise: 0.02 }) },
  calling: () => { for (const f of [73, 77.8, 110]) tone({ time: 1.1, from: f, to: f * 1.12, gain: 0.13, type: 'sawtooth', rise: 0.5 }) },
  batter: (e) => { tone({ time: 0.16, from: 190, to: 70, gain: 0.5 }); hiss({ time: 0.1, from: 2400, to: 500, q: 0.8, gain: 0.5, type: 'lowpass', rise: 0.001 }); if (e.kind === 'kiln') PLAY.quake() },
  clang: () => { for (const [f, v] of [[620, 0.14], [930, 0.09], [1490, 0.06]]) tone({ time: 0.6, from: f, gain: v, type: 'triangle' }) },
  crumble: () => { PLAY.quake(); PLAY.boom(); for (let i = 0; i < 9; i++) hiss({ at: 0.1 + Math.random() * 0.7, time: 0.12, from: 1500 + Math.random() * 1400, to: 300, q: 1, gain: 0.35, rise: 0.002 }) },
  // Kills climb a five-note scale while the streak lasts.
  kill: (e) => { const f = 330 * 2 ** ([0, 3, 5, 7, 10][e.streak % 5] / 12 + Math.min(2, Math.floor(e.streak / 5) % 3)); tone({ time: 0.22, from: f, gain: 0.07, type: 'triangle' }); hiss({ time: 0.16, from: 900, to: 160, q: 0.6, gain: e.m.big ? 0.7 : 0.3, type: 'lowpass', rise: 0.002 }); if (e.m.big) tone({ time: 0.5, from: 95, to: 30, gain: 0.7 }) },
  split: () => { hiss({ time: 0.16, from: 7500, to: 1400, q: 1.4, gain: 0.935, rise: 0.002 }); tone({ time: 0.25, from: 1900, to: 1500, gain: 0.085, type: 'triangle' }) },
  break: () => { for (const f of [196, 294, 523]) tone({ time: 0.9, from: f, to: f * 0.97, gain: 0.16, type: 'triangle' }); hiss({ time: 0.3, from: 2500, to: 200, gain: 0.6, type: 'lowpass', rise: 0.002 }) },
  perfect: () => { for (const [i, f] of [1175, 1760, 2349].entries()) tone({ at: i * 0.035, time: 1, from: f, gain: 0.11, type: 'triangle' }); hiss({ time: 0.7, from: 5000, to: 300, q: 1.5, gain: 0.3 }) },
  full: () => { for (const [i, f] of [220, 330, 440, 660].entries()) tone({ at: i * 0.05, time: 0.9, from: f, gain: 0.13, type: 'sawtooth', rise: 0.03 }); hiss({ time: 0.8, from: 300, to: 5000, q: 1, gain: 0.55, rise: 0.2 }) },
  cool: () => hiss({ time: 0.6, from: 3000, to: 400, q: 0.8, gain: 0.2 }),
  streak: () => { for (const [i, f] of [523, 659, 784].entries()) tone({ at: i * 0.07, time: 0.7, from: f, gain: 0.12, type: 'triangle' }) },
  lost: () => tone({ time: 0.5, from: 330, to: 140, gain: 0.16, type: 'triangle' }),
  charged: () => { for (const f of [294, 440, 587, 880]) tone({ time: 1.1, from: f, gain: 0.08, type: 'triangle', rise: 0.05 }) },
  night: () => { for (const at of [0, 0.42]) { tone({ at, time: 1.6, from: 96, to: 38, gain: 0.9 }); hiss({ at, time: 0.08, from: 1800, to: 300, q: 0.6, gain: 0.4, type: 'lowpass', rise: 0.001 }) } for (const f of [146.8, 220, 233.1]) tone({ at: 0.42, time: 2.4, from: f, gain: 0.06, type: 'triangle', rise: 0.2 }) },
  last: () => { for (const f of [73.4, 110, 116.5]) tone({ time: 2, from: f * 0.94, to: f, gain: 0.16, type: 'sawtooth', rise: 0.35 }); hiss({ time: 1.8, from: 260, to: 700, q: 2, gain: 0.25, rise: 0.5 }) },
  dawn: () => { for (const [i, f] of [294, 370, 440, 587, 740, 880].entries()) tone({ at: i * 0.13, time: 2.6, from: f, gain: 0.11, type: 'triangle', rise: 0.02 }); hiss({ time: 1.6, from: 400, to: 5200, q: 0.8, gain: 0.2, rise: 0.7 }) },
  won: () => { PLAY.dawn(); for (const [i, f] of [147, 220, 294, 440].entries()) tone({ at: 0.9 + i * 0.05, time: 3.6, from: f, gain: 0.13, type: 'triangle', rise: 0.3 }) },
  // The general: a war gong with a horn under it; bronze bursting; a heavy blade; the ground giving way.
  boss: () => { for (const [f, v] of [[58, 0.5], [87, 0.25], [139, 0.16], [211, 0.1], [330, 0.05]]) tone({ time: 3.2, from: f, to: f * 0.985, gain: v, type: 'triangle', rise: 0.01 }); for (const f of [73.4, 110]) tone({ at: 0.5, time: 2.4, from: f * 0.9, to: f, gain: 0.17, type: 'sawtooth', rise: 0.5 }); hiss({ time: 2.2, from: 90, to: 420, q: 0.7, gain: 0.7, type: 'lowpass', rise: 0.4 }) },
  bare: () => { PLAY.break(); PLAY.boom(); for (let i = 0; i < 8; i++) tone({ at: 0.05 + Math.random() * 0.6, time: 0.6, from: 500 + Math.random() * 1900, gain: 0.06, type: 'triangle' }) },
  heave: () => { hiss({ time: 0.35, from: 260, to: 1700, q: 1.1, gain: 0.55, rise: 0.12 }); tone({ time: 0.3, from: 120, to: 55, gain: 0.35 }) },
  quake: () => { tone({ time: 1.1, from: 105, to: 24, gain: 1 }); hiss({ time: 0.9, from: 2400, to: 70, q: 0.5, gain: 0.8, type: 'lowpass', rise: 0.003 }) },
  felled: () => { PLAY.quake(); for (const [i, f] of [220, 165, 110, 82.5].entries()) tone({ at: 0.3 + i * 0.35, time: 2.2, from: f, to: f * 0.98, gain: 0.17, type: 'triangle', rise: 0.03 }) },
  howl: () => { tone({ time: 0.9, from: 240, to: 520, gain: 0.1, type: 'sawtooth', rise: 0.25 }); tone({ at: 0.55, time: 0.9, from: 520, to: 210, gain: 0.09, type: 'sawtooth', rise: 0.08 }); hiss({ time: 1.2, from: 700, to: 420, q: 5, gain: 0.14, rise: 0.3 }) },
  pounce: () => { tone({ time: 0.22, from: 330, to: 120, gain: 0.13, type: 'sawtooth' }); hiss({ time: 0.25, from: 500, to: 1500, q: 1.2, gain: 0.25, rise: 0.05 }) },
  orb: () => { tone({ time: 0.6, from: 620, to: 310, gain: 0.09, type: 'triangle', rise: 0.05 }); tone({ time: 0.6, from: 655, to: 325, gain: 0.07, type: 'triangle', rise: 0.05 }); hiss({ time: 0.4, from: 500, to: 1900, q: 2, gain: 0.2, rise: 0.08 }) },
  pop: () => { hiss({ time: 0.2, from: 5000, to: 900, q: 1, gain: 0.35, rise: 0.002 }); tone({ time: 0.3, from: 900, to: 280, gain: 0.08, type: 'triangle' }) },
  block: () => { for (const [f, g] of [[1240, 0.09], [1870, 0.06], [2790, 0.045]]) tone({ time: 0.35, from: f * (0.97 + Math.random() * 0.06), gain: g, type: 'triangle' }); hiss({ time: 0.05, from: 6000, to: 2000, gain: 0.68, rise: 0.001 }) },
  boom: () => { tone({ time: 0.8, from: 130, to: 28, gain: 0.9 }); hiss({ time: 0.8, from: 4000, to: 90, q: 0.5, gain: 0.8, type: 'lowpass', rise: 0.003 }) },
  thud: () => tone({ time: 0.14, from: 100, to: 45, gain: 0.3 }),
  heart: () => { for (const at of [0, 0.16]) tone({ at, time: 0.16, from: 62, to: 40, gain: 0.7 }) },
  hurt: () => { tone({ time: 0.25, from: 210, to: 70, gain: 0.675, type: 'sawtooth' }); hiss({ time: 0.12, from: 900, to: 200, gain: 0.6 }) },
  growl: () => { const f = 65 + Math.random() * 40; tone({ time: 0.55, from: f * 1.6, to: f, gain: 0.09, type: 'sawtooth', rise: 0.12 }); hiss({ time: 0.5, from: 500, to: 220, q: 3, gain: 0.12, rise: 0.1 }) },
  fall: () => { for (const f of [110, 130.8, 155.6]) tone({ time: 3, from: f, to: f / 2, gain: 0.14, type: 'triangle', rise: 0.2 }) },
}
// ---------- the war drums ----------
// Sixteen steps a bar at 104 beats a minute. Each line joins in once the fight is hot enough: [from how hot, the bar, what sounds].
const skin = (at, v, f = 1) => { tone({ at, time: 0.5, from: 128 * f, to: 44 * f, gain: v, into: band }); hiss({ at, time: 0.05, from: 1500 * f, to: 300, q: 0.6, gain: v * 0.45, type: 'lowpass', rise: 0.001, into: band }) }
const wood = (at, v) => { tone({ at, time: 0.05, from: 980, to: 720, gain: v * 0.5, type: 'triangle', into: band }); hiss({ at, time: 0.035, from: 3600, to: 1800, q: 2, gain: v, rise: 0.001, into: band }) }
const gong = (at, v) => { for (const [f, k] of [[98, 1], [147, 0.6], [233, 0.4], [349, 0.22]]) tone({ at, time: 3, from: f, to: f * 0.985, gain: v * k, type: 'triangle', rise: 0.01, into: band }) }
// A plucked string over a five-note scale on D.
const pluck = (at, v, n) => { const f = 146.8 * 2 ** ([0, 3, 5, 7, 10][n % 5] / 12 + Math.floor(n / 5)); tone({ at, time: 1.3, from: f * 1.012, to: f, gain: v, type: 'triangle', rise: 0.003, into: band }); tone({ at, time: 0.35, from: f * 2, gain: v * 0.35, type: 'triangle', rise: 0.002, into: band }) }
const LINES = [
  [0.05, 'X.........x.....', (at, v) => skin(at, 0.75 * v)],
  [0.3, '......x.....x.x.', (at, v) => skin(at, 0.5 * v, 1.35)],
  [0.42, '..x.x...x.x...x.', (at, v) => wood(at, 0.2 * v)],
  [0.62, 'x..x..x.x..x..x.', (at, v) => skin(at, 0.34 * v, 1.9)],
  [0.78, 'xxxxxxxxxxxxxxxx', (at, v, i) => wood(at, (i % 4 ? 0.09 : 0.16) * v)],
]
const DUEL = [[0, 'X..x..X.......x.', (at, v) => skin(at, 0.9 * v, 0.85)], [0, '........x...x...', (at, v) => skin(at, 0.55 * v, 1.25)], [0, '....x.......x...', (at, v) => wood(at, 0.26 * v)]]
const TUNES = [[0, 6, 10, 5], [7, 6, 4, 5], [0, 3, 5, 2], [10, 9, 7, 5]]
const STEP = 60 / 104 / 4
let beatAt = 0, beatN = 0, heat = 0
// Called every frame with how hot the fight is; writes the next moment of music just ahead of time.
export function march(level, duel = false) {
  if (!ctx || sound.mode || ctx.state !== 'running') return
  const t = ctx.currentTime
  if (beatAt < t - 0.1) { beatAt = t + 0.05; beatN = Math.ceil(beatN / 16) * 16 } // after a pause it comes back in on the bar
  for (; beatAt < t + 0.12; beatAt += STEP, beatN++) {
    const i = beatN % 16, bar = Math.floor(beatN / 16), at = Math.max(0, beatAt - t)
    heat += (level - heat) * 0.06
    for (const [from, line, hit] of duel ? DUEL : LINES) if (line[i] !== '.' && heat > from) hit(at, (line[i] === 'X' ? 1.15 : 0.9) * Math.min(1, 0.45 + (heat - from) * 2), i)
    if (heat < 0.04) continue
    if (i === 0 && bar % (duel ? 2 : 4) === 0) gong(at, duel ? 0.16 : 0.1)
    // The tune: a few notes, then silence for as long.
    if (i % 4 === 0 && bar % 4 < 2 && (bar % 2 === 0 || i > 4)) pluck(at + (i === 12 ? STEP : 0), duel ? 0.07 : 0.1, TUNES[(bar >> 2) % TUNES.length][i / 4] + (bar % 2 ? 1 : 0))
  }
}
const GAP = { slice: 0.045, heap: 0.055, shed: 0.12, howl: 2, pounce: 0.12, orb: 0.1, pop: 0.06, block: 0.07, boom: 0.12, hit: 0.045, tick: 0.05, growl: 0.5, hurt: 0.12, kill: 0.05, split: 0.09, ward: 0.09, repel: 0.08, burst: 0.06, hum: 0.34, break: 0.25, echo: 0.06, late: 0.05, drop: 0.045, gather: 0.24, glint: 0.1, burning: 0.26, pierce: 0.05, batter: 0.09, clang: 0.12, roar: 0.4, thud: 0.09, heart: 0.9 }
export function cue(name, e) {
  if (!ctx || !sound.on) return
  if (ctx.currentTime - (last[name] ?? -9) < (GAP[name] ?? 0.03)) return
  last[name] = ctx.currentTime
  PLAY[name](e)
}
// Which sound a move starts with, and which one its blow makes.
const START = { dash: 'dash', summon: 'rite', net: 'dash', flare: 'kindle', inferno: 'kindle', shrine: 'rite', world: 'ult', blink: 'blink', blue: 'blue', red: 'dash', void: 'hush', purple: 'charge', fade: 'sink', thorns: 'dash', nightfall: 'hush', pillar: 'dash', zero: 'silence', soar: 'flap', dive: 'flap', swords: 'drawn', ascend: 'rite', swoop: 'flap', gale: 'flap', blaze: 'flap', comet: 'soaring', maw3: 'flap' }
const LANDS = { flare: 'loose', inferno: 'loose', shrine: 'risen', world: 'edge', red: 'snap', sweep: 'sweep', void: 'voided', lapis: 'blue', ruby: 'snap', purple: 'purple', nightfall: 'nightfall', edge1: 'ink', edge2: 'ink', edge3: 'ink', fang1: 'fang', fang2: 'fang', fang3: 'fang', dive: 'slam', ascend: 'roar', maw1: 'rend', maw2: 'rend', maw3: 'slam' }
export function hear(e) {
  if (e.type === 'move') START[e.name] && cue(START[e.name])
  else if (e.type === 'swing') LANDS[e.name] && cue(LANDS[e.name], e)
  else if (e.type === 'hit') cue(SOFT.has(e.source) ? 'tick' : 'hit')
  else if (e.type === 'strike') cue(['call', 'pounce'].includes(e.act) || (e.act === 'cuts' && e.n === 3) ? 'quake' : 'heave')
  else if (e.type === 'omen') cue('growl')
  else if (e.type === 'leap') cue('pounce')
  else if (e.type === 'new') cue(e.kind === 'hound' ? 'howl' : 'growl')
  else if (e.type === 'rise') Math.random() < 0.25 && cue('growl')
  else if (e.type === 'warn') cue('growl')
  else if (e.type === 'kill') { cue('kill', e); if (e.m.how === 'split') cue('split') }
  else if (PLAY[e.type] && !(e.type === 'awake' && e.who !== 'knight')) cue(e.type, e)
}
