// The game aims by itself, for keyboard and fingers alike: every blow goes for whoever stands in front of the fighter,
// the way they run or, standing still, the way they face. Only when nobody is there does the closest one behind count.
const turn = (a) => Math.abs(Math.atan2(Math.sin(a), Math.cos(a)))
const RANGE = 13, FRONT = 1.25 // metres; radians to either side that still count as in front

export function createAim(seen) {
  let prey = null, away = 0
  return (i, g) => {
    const p = g.player, up = g.mobs.filter((m) => m.state !== 'die' && m.state !== 'rise' && !m.gone && m.kind !== 'jar' && m.kind !== 'kiln'), far = (m) => Math.hypot(m.x - p.x, m.z - p.z), to = (m) => Math.atan2(m.x - p.x, m.z - p.z)
    const run = Math.hypot(i.x, i.z) > 0.1, way = run ? Math.atan2(i.x, i.z) : p.a, skill = i.ring || i.slam || i.ult || i.held || (p.want && p.want !== 'dash')
    let best = null, low = 1e9
    for (const m of up) {
      const d = far(m); if (d > RANGE || !seen(m)) continue
      const off = turn(to(m) - way), crowd = skill ? up.reduce((n, o) => n + (Math.hypot(o.x - m.x, o.z - m.z) < 2.6), 0) + (m.boss ? 6 : 0) : 0 // a skill looks for the thickest group
      const k = d + off * 1.2 + (off > FRONT ? 5 : 0) - crowd * 1.2 - (m === prey ? 1 : 0) + (m.prop ? 0.8 : 0)
      if (k < low) { low = k; best = m }
    }
    prey = best
    i.aim = best ? to(best) : way; i.far = best ? far(best) : 5; i.aimed = Boolean(best)
    // Standing still, a dodge goes away from whoever is closest.
    if (i.dash) { const near = up.reduce((a, m) => (!m.prop && far(m) < a[0] ? [far(m), m] : a), [6, null])[1]; away = near ? to(near) + Math.PI : p.a }
    if (!run && (i.dash || p.want === 'dash')) { i.aim = away; i.far = 7 }
  }
}
