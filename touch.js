// Fingers instead of keyboard and mouse: the left half of the screen is a stick, the skill pictures on the right are buttons.
const REACH = 70 // pixels the finger moves until the base of the stick follows it

export function createTouch($, live, pause) {
  const body = document.body, stick = { id: null, x: 0, y: 0, dx: 0, dy: 0 }, held = new Map(), tapped = new Set(), knob = $('#stick')
  const set = (on) => { T.on = on; body.classList.toggle('touch', on) }
  const place = () => { knob.classList.toggle('on', stick.id !== null); if (stick.id !== null) { knob.style.left = stick.x + 'px'; knob.style.top = stick.y + 'px'; knob.style.right = knob.style.bottom = 'auto' } else knob.removeAttribute('style'); knob.firstElementChild.style.transform = `translate(${stick.dx * 34}px,${stick.dy * 34}px)` }
  let asked = false

  const T = {
    on: false,
    // On a phone the page takes the whole screen where the browser allows it.
    full() {
      if (document.fullscreenElement || !document.documentElement.requestFullscreen) return
      document.documentElement.requestFullscreen({ navigationUI: 'hide' }).then(() => { asked = true }, () => {})
    },
    stick(e) {
      if (!live() || stick.id !== null || e.clientX > innerWidth * 0.5) return
      Object.assign(stick, { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0 }); place()
    },
    drop() { stick.id = null; stick.dx = stick.dy = 0; held.clear(); tapped.clear(); for (const s of document.querySelectorAll('.slot.down')) s.classList.remove('down'); place() },
    read(i) {
      i.x += stick.dx; i.z += stick.dy
      i.attack ||= held.has('attack') || tapped.has('attack'); i.held ||= held.has('slam')
      for (const n of ['dash', 'ring', 'slam', 'ult']) i[n] ||= tapped.has(n)
      tapped.clear()
    },
  }

  for (const s of document.querySelectorAll('.slot')) {
    const n = s.dataset.skill ?? 'attack'
    s.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'touch' || !live()) return; held.set(n, e.pointerId); tapped.add(n); s.classList.add('down') })
  }
  addEventListener('pointermove', (e) => {
    if (e.pointerType === 'mouse' && T.on && Math.hypot(e.movementX, e.movementY) > 2) return set(false)
    if (e.pointerId === stick.id) {
      let x = e.clientX - stick.x, y = e.clientY - stick.y; const l = Math.hypot(x, y)
      if (l > REACH) { stick.x += x * (1 - REACH / l); stick.y += y * (1 - REACH / l); x *= REACH / l; y *= REACH / l } // the base follows a finger that runs off
      const k = Math.min(1, l / (REACH * 0.55)) / Math.max(l > REACH ? REACH : l, 1), dead = l < 7
      stick.dx = dead ? 0 : x * k; stick.dy = dead ? 0 : y * k; place()
    }
  })
  const end = (e) => {
    if (e.pointerId === stick.id) { stick.id = null; stick.dx = stick.dy = 0; place() }
    for (const [n, id] of held) if (id === e.pointerId) { held.delete(n); document.querySelector(n === 'attack' ? '.slot:not([data-skill])' : `[data-skill=${n}]`).classList.remove('down') }
  }
  addEventListener('pointerup', end); addEventListener('pointercancel', end)
  addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch' && !T.on) set(true) }, true)
  // Leaving the whole screen (the back button on Android) is a pause.
  document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && asked) { asked = false; pause() } })
  if (matchMedia('(hover:none) and (pointer:coarse)').matches) set(true)
  return T
}
