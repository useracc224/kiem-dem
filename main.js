import * as THREE from 'three'
import { U, LITE, clamp, smooth } from './shared.js'
import { createTouch } from './touch.js'
import { createAim } from './aim.js'
import { createGame, step, spawn, alive, SOULS, AWAKE, KITS, FOES, NIGHTS, REST, BOSS } from './combat.js'
import { KILN, current } from './goals.js'
import { createWorld } from './world.js'
import { loadHero } from './hero.js'
import { loadMobs } from './mobs.js'
import { createVfx, play, fires } from './vfx.js'
import { createPost } from './post.js'
import { startSound, prepareSound, hear, mute, cue, march } from './sound.js'

const $ = (s) => document.querySelector(s)
const query = new URLSearchParams(location.search)
const canvas = $('canvas'), renderer = new THREE.WebGLRenderer({ canvas, powerPreference: 'high-performance', antialias: false })
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap
renderer.info.autoReset = false
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(38, 1, 0.5, 100)
const world = createWorld(scene, renderer), post = createPost(renderer, scene, camera), fx = createVfx(scene)

// ---------- camera ----------
const cam = { x: 0, z: 0, y: 0, dist: 19, want: LITE ? 17 : 19, tall: 0, shake: 0, punch: 0, title: 1, t: 0, kx: 0, kz: 0 }
let stop = 0, rest = 0, slow = 0, cleft = 9, calm = localStorage.kiemDemCalm === '1'
const view = {
  shake(k) { cam.shake = Math.max(cam.shake, calm ? k * 0.25 : k) },
  punch(k) { cam.punch = Math.max(cam.punch, k) },
  ink() { post.u.uInk.value = calm ? 0 : 1; stop = 0.15 },
  hurt() { post.u.uHurt.value = 1 },
  // One stroke through the whole picture along a blow; the halves slide apart and close again.
  cleave(a) { const x = Math.sin(a), y = -Math.cos(a) * 0.76, l = Math.hypot(x, y); post.u.uCut.value.set(-y / l, x / l, 0, 0); cleft = 0 },
  // The frame is shoved along the blow and swings back.
  kick(a, k) { if (!calm) { cam.kx = Math.sin(a) * k; cam.kz = Math.cos(a) * k } },
}
function moveCamera(dt, p) {
  cam.t += dt
  const k = 1 - Math.exp(-dt * 7), ahead = playing ? 1.5 : 0
  // In the duel the frame leans toward the boss, so both stay in sight.
  const foe = playing && !p.dead && g.mobs.find((m) => m.boss), fx = foe ? clamp((foe.x - p.x) * 0.3, -3, 3) : 0, fz = foe ? clamp((foe.z - p.z) * 0.3, -3, 3) : g.shrine || g.void ? clamp(((g.shrine ?? g.void).z - 5 - p.z) * 0.4, -3, 2) : 0, soft = foe ? k * 0.45 : k
  cam.x += (p.x + fx + lead.x * 0.07 * ahead - cam.x) * soft; cam.z += (p.z + fz + lead.z * 0.07 * ahead - cam.z) * soft
  const wyrm = p.who === 'drake' && p.awake > 0
  cam.title += ((playing ? 0 : 1) - cam.title) * (1 - Math.exp(-dt * 3.2))
  const rite = p.move === 'world' ? smooth(0, 0.5, p.mt) * (1 - smooth(0.85, 1.05, p.mt)) : p.move === 'void' ? smooth(0, 0.4, p.mt) * (1 - smooth(0.9, 1.05, p.mt)) : p.move === 'purple' ? 0.55 * smooth(0, 0.5, p.mt) * (1 - smooth(0.78, 0.9, p.mt)) : p.move === 'ascend' ? 0.8 * smooth(0, 0.5, p.mt) * (1 - smooth(0.9, 1.1, p.mt)) : 0, sky = p.move === 'comet' ? -smooth(0, 0.5, p.mt) * (1 - smooth(1.9, 2.5, p.mt)) : 0
  cam.dist += ((p.dead ? 9 : cam.want + (playing && g.mobs.some((m) => m.boss) ? 3 : 0) + (g.shrine || g.void || wyrm ? 3 : 0)) - rite * 6 - sky * 4 - cam.dist) * (1 - Math.exp(-dt * 6))
  const near = 1 - smooth(4, 13, cam.dist), T = smooth(0, 1, cam.title)
  const dist = cam.dist * (1 - T) + 5.2 * T, pitch = (0.87 - 0.56 * near - rite * 0.18 - sky * 0.3) * (1 - T) + 0.13 * T, yaw = 0.55 * T
  const look = 0.7 + 0.5 * near + 0.35 * T + rite * 1.2 + U.uHero.value.y * 0.35
  cam.shake = Math.max(0, cam.shake - dt * 1.9); cam.punch = Math.max(0, cam.punch - dt * 3.2)
  const back = Math.exp(-dt * 13); cam.kx *= back; cam.kz *= back
  const s = cam.shake ** 2 * 0.22, t = cam.t * 31
  camera.position.set(cam.x + cam.kx + Math.sin(yaw) * Math.cos(pitch) * dist + Math.sin(t) * s, look + Math.sin(pitch) * dist + Math.sin(t * 1.31 + 2) * s, cam.z + cam.kz + Math.cos(yaw) * Math.cos(pitch) * dist + Math.cos(t * 0.93) * s)
  // On the title screen the knight stands to the right of the words.
  const side = 1.5 * T * (1 - cam.tall), low = 0.95 * T * cam.tall
  camera.lookAt(cam.x + cam.kx + Math.sin(t * 1.1) * s * 0.4 - Math.cos(yaw) * side, look - low, cam.z + cam.kz + Math.sin(yaw) * side)
  camera.rotateZ(Math.sin(t * 0.83) * cam.shake ** 2 * 0.022); camera.rotateX(Math.sin(t * 1.17 + 1) * cam.shake ** 2 * 0.012)
  U.uHeroDepth.value = T > 0.05 ? 0 : dist
}

// ---------- input ----------
const keys = new Set(), press = new Set(), spot = new THREE.Vector3(), lead = { x: 0, z: 0 } // lead: the picture looks ahead the way one runs
// Nobody gets hit off the screen.
const aimAt = createAim((m) => { spot.set(m.x, 0.8, m.z).project(camera); return Math.abs(spot.x) < 1.04 && Math.abs(spot.y) < 1.04 })
let down = false, playing = false, paused = false
addEventListener('keydown', (e) => {
  if (e.repeat) return
  if (e.code === 'Space') e.preventDefault()
  if (!playing && ready && ['ArrowUp', 'ArrowDown', 'KeyW', 'KeyS'].includes(e.code)) { const open = [...NIGHTS.keys()].filter((n) => n <= lit()).concat(null), i = open.indexOf(from) + (e.code === 'ArrowUp' || e.code === 'KeyW' ? -1 : 1); return start(open[(i + open.length) % open.length]) }
  if (!playing && ready && ['ArrowLeft', 'ArrowRight', 'KeyA', 'KeyD', 'Digit1', 'Digit2', 'Digit3', 'Digit4'].includes(e.code)) { const all = Object.keys(KITS), turn = e.code === 'ArrowLeft' || e.code === 'KeyA' ? -1 : 1; return choose(all[e.code[5] - 1] ?? all[(all.indexOf(who) + turn + all.length) % all.length]) }
  if (!playing && ready && (e.code === 'Enter' || e.code === 'Space')) return begin()
  if (e.code === 'KeyM') $('#mute').textContent = `M · ${mute()}`
  if (e.code === 'KeyN') { calm = !calm; localStorage.kiemDemCalm = calm ? '1' : '0'; showCalm() }
  if (paused) return ['KeyP', 'Enter', 'Space'].includes(e.code) ? pause(false) : undefined
  if (e.code === 'KeyP' || e.code === 'Escape') return pause(true)
  if (card > 0 && card < CARD - 0.3) card = 0
  if (/\b(dead|won)\b/.test(document.body.className) && (e.code === 'Enter' || e.code === 'KeyR')) return restart()
  keys.add(e.code); press.add(e.code)
})
addEventListener('keyup', (e) => keys.delete(e.code))
addEventListener('blur', () => pause(true))
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(true) })
// While a fight is on the mouse belongs to the game: it cannot leave the window and click something else. Esc lets it go
// (the browser's own rule) and pauses, and so does switching to another program.
const locked = () => document.pointerLockElement === canvas, fighting = () => playing && !/\b(dead|won)\b/.test(document.body.className)
// The browser refuses for about a second after Esc; the next click on the picture asks again.
const grab = () => { if (touch.on) touch.full(); else if (!locked()) canvas.requestPointerLock()?.catch?.(() => {}) }
const release = () => { if (locked()) document.exitPointerLock() }
function pause(on) {
  keys.clear(); press.clear(); down = false; touch.drop()
  paused = on && fighting()
  document.body.classList.toggle('paused', paused)
  if (paused) release(); else if (!on && fighting()) { startSound(); grab() }
}
document.addEventListener('pointerlockchange', () => { document.body.classList.toggle('locked', locked()); if (!locked()) pause(true) })
addEventListener('contextmenu', (e) => e.preventDefault())
canvas.addEventListener('pointerdown', (e) => { if (paused) return pause(false); if (e.pointerType === 'touch') { if (card > 0 && card < CARD - 0.3) card = 0; return touch.stick(e) } if (fighting()) grab(); if (e.button === 0) { if (card > 0 && card < CARD - 0.3) card = 0; down = true; press.add('Mouse') } })
addEventListener('pointerup', (e) => { if (e.pointerType !== 'touch') down = false })
addEventListener('wheel', (e) => { cam.want = clamp(cam.want * (1 + Math.sign(e.deltaY) * 0.1), 4, 27) }, { passive: true })
const showCalm = () => { const s = `Rung và chớp: ${calm ? 'ít' : 'đủ'}`; $('#calm').textContent = 'N · ' + s; $('#still').textContent = s }
showCalm()
$('#start').onclick = () => begin()
$('#again').onclick = () => restart()
$('#swap').onclick = $('#quit').onclick = () => toTitle()
$('#stop').onclick = () => pause(true); $('#go').onclick = () => pause(false)
$('#noise').onclick = () => { $('#noise').textContent = mute() }
$('#still').onclick = () => { calm = !calm; localStorage.kiemDemCalm = calm ? '1' : '0'; showCalm() }
const touch = createTouch($, () => fighting() && !paused, () => pause(true))
for (const b of document.querySelectorAll('[data-who]')) b.onclick = () => { choose(b.dataset.who); b.blur() }
function readInput() {
  const k = (...c) => c.some((x) => keys.has(x)), hit = (c) => press.has(c), p = g.player
  const i = { x: k('KeyD', 'ArrowRight') - k('KeyA', 'ArrowLeft'), z: k('KeyS', 'ArrowDown') - k('KeyW', 'ArrowUp'), attack: down || hit('Mouse') || k('KeyJ'), dash: hit('Space') || hit('ShiftLeft'), ring: hit('KeyQ'), slam: hit('KeyE'), held: k('KeyE'), ult: hit('KeyR') }
  touch.read(i)
  const l = Math.hypot(i.x, i.z); if (l > 1) { i.x /= l; i.z /= l }
  aimAt(i, g); lead.x = i.x * 5; lead.z = i.z * 5
  press.clear()
  return i
}

// ---------- game ----------
// How each fighter plays: attack, dash, Q, E, the two uses of R, the gauge.
const HOW = {
  knight: { attack: 'Vết chém mở ngay trên con quái trước mặt, đánh từ xa, vừa đi vừa chém. Giữ càng lâu chém càng nhanh', dash: 'Sát lúc quái vồ: chém cả vòng quanh mình, có lại lướt ngay',
    ring: 'Gọi Thần Trống Đồng ra trước mặt. Nó tự đánh trong 15 giây, mỗi hồi trống sau lưng là một lần mạnh lên', slam: 'Phượng hoàng lửa bay ra còn nhỏ, càng bay càng lớn, hút quái theo rồi nổ tung. Tro trên sân dính lửa cũng nổ, nổ lan sang đống bên cạnh',
    ult: ['Mở lãnh địa: rừng ngà trồi lên, quái trong vòng bị chém liên tục. Q thành lưới chém quanh mình, E thành phượng hoàng giáng xuống hút cả lãnh địa vào', 'Cắt Chân Trời, chém toàn bản đồ, khép lãnh địa'], own: 'Quái bị chém chết để lại tro, mỗi con chết hồi chút máu. Tro càng nhiều, phượng hoàng nổ càng lớn' },
  mage: { attack: 'Vầng trăng mọc giữa bầy quái trước mặt, hút chúng vào. Giữ để hút mãi, thả tay thì hất văng', dash: 'Dịch chuyển theo hướng đang chạy, đứng yên thì lùi khỏi con gần nhất. Sát lúc quái vồ: mọi thứ quanh mình đứng khựng',
    ring: 'Vầng trăng lớn bay vòng quanh mình, gom cả bầy lại', slam: 'Mặt trời: bắn ra, đẩy bật mọi thứ',
    ult: ['Mở lãnh địa, quái trong vòng đứng im. Q đặt mặt trăng, E đặt mặt trời, trăng và mặt trời chập lại thành Nhật Nguyệt bay thẳng tới trước, xóa sạch một đường', 'Đại Nhật Nguyệt, to gấp rưỡi, khép lãnh địa'], own: 'Quái tới gần thì chậm lại, đòn dừng trước người. Mỗi đòn ăn bớt thanh này, hết thanh thì bị thương' },
  shade: { attack: 'Ba nhát kiếm mực, nhát sau dài hơn nhát trước, nhát ba chém trọn vòng. Cái bóng chém lại y hệt sau một nhịp', dash: 'Chìm xuống bóng rồi trồi lên chỗ khác, con nào bị lướt qua thì bị chém sau. Sát lúc quái vồ: để lại cái bóng nổ gai, nhát kế mạnh gấp đôi',
    ring: 'Gai sơn đen đâm lên giữa bầy trước mặt, ghim quái tại chỗ rồi vỡ tung', slam: 'Giữ để dồn sáng vào kiếm, thả để bắn một luồng xuyên sân. Dồn càng lâu càng to, vẫn đi chậm được',
    ult: ['Nhật thực mở dưới chân: hai cái bóng cùng chém, kiếm dài thêm. Q thành mưa kiếm, E thành cột sáng hút quái vào rồi nổ', 'Mặt trời đen nuốt cả sân'], own: 'Chém trúng thì đầy. Đầy sẵn thì E bắn ra là to nhất, khỏi cần giữ' },
  drake: { attack: 'Ba nhát long kiếm. Nhát ba xoay người, phóng ba vuốt kiếm khí chạy xa phía trước', dash: 'Vỗ cánh lướt qua đầu quái. Đang bay nhấn đánh thì bổ nhào cắm kiếm xuống. Sát lúc quái vồ: để lại vệt lửa, nhát kế mạnh gấp đôi',
    ring: 'Tám thanh kiếm bay vòng quanh mình, chạm là chém, chém rơi cả lửa đang bay. Nhấn lần nữa: phóng hết ra, mỗi thanh tìm một con', slam: 'Giữ để phun long tức, vừa phun vừa xoay được, lửa đọng lại trên đất. Long huyết đầy thì gầm một tiếng choáng cả bầy, lửa rộng và xa hơn',
    ult: ['Hóa kim long 12 giây, đòn nào cũng nhẹ đi. Chuột: vuốt, vuốt, quật đuôi. Cách: bay xuyên bầy. Q: vỗ cánh hất tung. E: bay thấp phun lửa một đường', 'Long Tinh Giáng Thế: bay vút lên rồi lao xuống, lửa quét toàn sân, trở lại hình người'], own: 'Chém trúng và né chuẩn thì đầy' },
}
const OWN = { knight: 'Tro máu', mage: 'Khoảng lặng', shade: 'Ánh trai', drake: 'Long huyết' }
// Skill pictures of the other two; the knight's are in the page.
// The moon with its seas, the sun with its rays, and the two in one disc.
const MOON = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#dfe6f4"/><path d="M${x + r * 0.2} ${y - r * 0.98}A${r} ${r} 0 0 1 ${x + r * 0.2} ${y + r * 0.98}A${r * 1.25} ${r * 1.25} 0 0 0 ${x + r * 0.2} ${y - r * 0.98}Z" fill="#7f8db4"/><circle cx="${x - r * 0.35}" cy="${y - r * 0.2}" r="${r * 0.24}" fill="#aab6d2"/><circle cx="${x - r * 0.1}" cy="${y + r * 0.42}" r="${r * 0.17}" fill="#aab6d2"/>`
const SUN = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#b8560c"/><path d="${Array.from({ length: 20 }, (_, i) => { const a = i * Math.PI / 10, q = r * (i % 2 ? 0.4 : 0.94); return (i ? 'L' : 'M') + (x + Math.sin(a) * q).toFixed(1) + ' ' + (y - Math.cos(a) * q).toFixed(1) }).join('')}Z" fill="#ffd36a"/>`
const PAIR = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#dfe6f4"/><path d="M${x} ${y - r}A${r} ${r} 0 0 1 ${x} ${y + r}A${r / 2} ${r / 2} 0 0 1 ${x} ${y}A${r / 2} ${r / 2} 0 0 0 ${x} ${y - r}Z" fill="#f0a52c"/><circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="#fff3d6" stroke-width="2"/>`
// Inside her domain Q and E hold other things; both pictures are always there and the page shows one.
const ART = { mage: {
  attack: `<path d="M8 32C10 14 32 4 48 16M52 28C52 48 28 58 13 45" stroke="#9fb4e6" stroke-width="4" fill="none" stroke-linecap="round"/>${MOON(30, 30, 13)}`,
  dash: '<path d="M14 12v36M22 8v44" stroke="#5a7fd0" stroke-width="4" stroke-linecap="round" stroke-dasharray="7 6"/><path d="M42 8 48 30 42 52 36 30Z" fill="#d5ecff"/><path d="M28 30h7M50 30h6" stroke="#d5ecff" stroke-width="3"/>',
  ring: `<g class="out"><ellipse cx="30" cy="30" rx="24" ry="24" fill="none" stroke="#3f74dd" stroke-width="3.5" stroke-dasharray="26 9"/><path d="M30 22v16M24 38h12" stroke="#d5ecff" stroke-width="4" stroke-linecap="round"/><circle cx="30" cy="19" r="4.5" fill="#d5ecff"/>${MOON(48, 17, 10)}</g><g class="in">${MOON(30, 30, 21)}</g>`,
  slam: `<g class="out"><path d="M30 3v11M30 46v11M3 30h11M46 30h11M11 11l8 8M41 41l8 8M49 11l-8 8M19 41l-8 8" stroke="#ffb03a" stroke-width="4" stroke-linecap="round"/>${SUN(30, 30, 12)}</g><g class="in">${SUN(30, 30, 21)}</g>`,
  ult: `<g class="out"><circle cx="30" cy="25" r="15" fill="#e6ecf6"/><path d="M29 38c1-6 1-9 0-13-7 1-9-6-4-8 0-6 10-6 10 0 6 2 3 9-3 8-1 4 0 8 2 13Z" fill="#3f4f6e"/><path d="M6 45H54M13 51H47M21 57H39" stroke="#8fc2ff" stroke-width="3" stroke-linecap="round"/><path d="M12 10l2 4M48 9l-2 4M30 5v5M7 21l4 2M53 21l-4 2" stroke="#dbe9ff" stroke-width="2.6" stroke-linecap="round"/></g><g class="in">${PAIR(33, 30, 19)}<path d="M3 20h12M1 30h12M3 40h12" stroke="#ffe2a8" stroke-width="4" stroke-linecap="round"/></g>`,
}, shade: {
  attack: '<path d="M6 44C14 18 34 6 56 10 38 16 24 28 18 50Z" fill="#0c1114" stroke="#5fe0cf" stroke-width="2.6"/><path d="M16 54C26 34 40 26 56 26" stroke="#e58fc4" stroke-width="3" fill="none" stroke-linecap="round"/>',
  dash: '<ellipse cx="30" cy="46" rx="25" ry="8" fill="#0a1214" stroke="#5fe0cf" stroke-width="2.4"/><path d="M22 45C20 30 24 16 31 9 38 17 41 31 38 45Z" fill="#11191d" stroke="#8ff0e2" stroke-width="2"/><path d="M27 24h7M8 30h9M44 24h9" stroke="#e58fc4" stroke-width="2.6" stroke-linecap="round"/>',
  ring: '<g class="out"><path d="M30 4 36 48H24ZM15 16 24 50H12ZM46 14 48 50H36Z" fill="#0d1417" stroke="#5fe0cf" stroke-width="2.2" stroke-linejoin="round"/><path d="M5 34 14 52H6ZM55 32 54 52H46Z" fill="#0d1417" stroke="#e58fc4" stroke-width="2"/><path d="M4 53H56" stroke="#8ff0e2" stroke-width="3" stroke-linecap="round"/></g><g class="in"><path d="M14 4v30l4 8 4-8V4ZM36 8v32l4 8 4-8V8Z" fill="#0d1417" stroke="#5fe0cf" stroke-width="2.2"/><path d="M9 32h18M31 38h18" stroke="#e58fc4" stroke-width="3" stroke-linecap="round"/><path d="M8 54h20M32 56h18" stroke="#8ff0e2" stroke-width="2.4" stroke-linecap="round"/></g>',
  slam: '<g class="out"><path d="M4 56 50 10" stroke="#5fe0cf" stroke-width="15" stroke-linecap="round" opacity=".45"/><path d="M4 56 50 10" stroke="#eafffa" stroke-width="9" stroke-linecap="round"/><path d="M4 56 50 10" stroke="#0a1012" stroke-width="5" stroke-linecap="round"/><path d="M38 6l4 8M54 22l-8-4M50 2v5M58 10h-5" stroke="#e58fc4" stroke-width="3" stroke-linecap="round"/></g><g class="in"><path d="M20 3h20l3 44H17Z" fill="#0a1012" stroke="#5fe0cf" stroke-width="3"/><path d="M27 6v38M34 6v38" stroke="#e58fc4" stroke-width="2"/><ellipse cx="30" cy="49" rx="24" ry="7" fill="none" stroke="#8ff0e2" stroke-width="3"/></g>',
  ult: '<g class="out"><circle cx="30" cy="30" r="20" fill="none" stroke="#5fe0cf" stroke-width="7" opacity=".4"/><circle cx="30" cy="30" r="17" fill="#05080a" stroke="#eafffa" stroke-width="2.6"/><path d="M30 2v7M30 51v7M2 30h7M51 30h7" stroke="#e58fc4" stroke-width="3" stroke-linecap="round"/></g><g class="in"><circle cx="30" cy="30" r="27" fill="#05080a" stroke="#eafffa" stroke-width="3"/><path d="M30 12v24M25 34h10M30 36v9" stroke="#8ff0e2" stroke-width="4" stroke-linecap="round"/></g>',
}, drake: {
  attack: '<path d="M8 52C10 30 22 12 40 4 34 18 24 34 8 52Z" fill="#d98a1e"/><path d="M20 56C22 36 34 18 52 10 46 24 36 42 20 56Z" fill="#ffd36a"/><path d="M34 58C36 44 44 30 58 22 54 36 46 48 34 58Z" fill="#d98a1e"/><path d="M12 48C16 32 26 18 37 9M25 51C28 37 38 24 49 15" stroke="#fff3cf" stroke-width="1.8" fill="none"/>',
  dash: '<path d="M30 34C24 14 12 8 2 10 8 14 9 18 8 23 13 23 15 26 15 31 20 30 23 33 25 38ZM30 34C36 14 48 8 58 10 52 14 51 18 52 23 47 23 45 26 45 31 40 30 37 33 35 38Z" fill="#c67a1c" stroke="#ffd98a" stroke-width="1.6"/><path d="M30 18 35 40 30 56 25 40Z" fill="#ffe6a8"/>',
  ring: `<g class="out"><circle cx="30" cy="30" r="21" fill="none" stroke="#a8641a" stroke-width="2" stroke-dasharray="5 6"/>${Array.from({ length: 8 }, (_, i) => `<path transform="rotate(${i * 45} 30 30)" d="M30 1 33 6 32 17H35V19H25V17H28L27 6Z" fill="${i % 2 ? '#e09a30' : '#ffe09a'}"/>`).join('')}<circle cx="30" cy="30" r="4.5" fill="#fff3cf"/></g><g class="in"><path d="M30 40C26 16 14 8 1 12 9 17 10 21 9 27 15 27 17 31 17 36 22 35 26 37 28 43ZM30 40C34 16 46 8 59 12 51 17 50 21 51 27 45 27 43 31 43 36 38 35 34 37 32 43Z" fill="#d98a1e" stroke="#ffe09a" stroke-width="1.8"/><path d="M8 48C20 43 40 43 52 48M14 55C24 51 36 51 46 55" stroke="#ffe09a" stroke-width="3" fill="none" stroke-linecap="round"/></g>`,
  slam: '<g class="out"><path d="M4 12C12 4 24 5 30 13L22 17 31 21 24 25C14 28 5 24 4 12Z" fill="#c67a1c" stroke="#ffd98a" stroke-width="1.6"/><circle cx="15" cy="13" r="2.2" fill="#2a0c04"/><path d="M27 18C40 20 52 32 58 56 46 50 30 46 22 26Z" fill="#d8401a"/><path d="M28 21C38 26 46 36 50 49 40 44 30 38 25 27Z" fill="#ffb648"/><path d="M29 24C35 28 40 34 42 41 35 37 30 33 28 28Z" fill="#fff3cf"/></g><g class="in"><path d="M2 14C16 2 36 4 46 12 36 12 28 16 24 24Z" fill="#c67a1c" stroke="#ffd98a" stroke-width="1.6"/><path d="M40 14 58 20 44 22Z" fill="#ffe09a"/><path d="M4 56C6 44 10 40 12 32 16 38 17 42 20 44 21 36 26 32 27 24 34 32 34 40 37 44 40 38 43 36 44 30 50 38 54 46 56 56Z" fill="#d8401a"/><path d="M14 56C15 49 18 46 21 42 25 47 28 48 30 40 34 46 36 50 42 46 45 50 46 53 46 56Z" fill="#ffc452"/></g>',
  ult: '<g class="out"><path d="M46 8C36 2 22 5 17 15L4 24 8 33 20 31C24 38 22 48 14 57H48C56 44 58 20 46 8Z" fill="#d98a1e" stroke="#ffe09a" stroke-width="2"/><path d="M38 6 52 1 47 12ZM46 15 58 15 50 24ZM49 29 60 33 50 38Z" fill="#ffe9b8"/><path d="M22 18 31 21 24 24Z" fill="#fff"/><path d="M6 27 20 25M9 31l2-3 3 3 2-3 3 3" stroke="#3a1606" stroke-width="2" fill="none"/><path d="M30 34C35 40 35 50 31 57M40 30C45 38 45 50 42 57" stroke="#7a3f0c" stroke-width="2.4" fill="none"/></g><g class="in"><path d="M56 2 30 26M46 1 28 18M59 14 42 30" stroke="#ffb03a" stroke-width="4" stroke-linecap="round"/><path d="M22 22C34 22 42 30 40 42 38 53 24 58 14 50 6 43 8 26 22 22Z" fill="#d8401a"/><path d="M23 29C31 29 35 35 33 42 31 49 22 51 17 46 12 41 14 31 23 29Z" fill="#ffd36a"/><path d="M1 57H59" stroke="#ffe9b8" stroke-width="3" stroke-linecap="round"/></g>',
} }
let who = KITS[localStorage.kiemDemWho] ? localStorage.kiemDemWho : 'knight', fighters = {}
let g = createGame(), hero, mobs, ready = false
g.mobs = []; g.events = []
const pictures = Object.fromEntries([...document.querySelectorAll('.slot')].map((s) => [s.dataset.skill ?? 'attack', s.querySelector('svg')])), drawn = Object.fromEntries(Object.entries(pictures).map(([n, s]) => [n, s.innerHTML]))
function choose(name) {
  who = localStorage.kiemDemWho = name
  hero = fighters[who]; g.player.who = who
  for (const n in fighters) fighters[n].show(n === who)
  for (const n of ['mage', 'shade', 'drake']) document.body.classList.toggle(n, who === n)
  post.u.uCool.value = { knight: 0, mage: 1, shade: 0.7, drake: 0 }[who]
  for (const b of document.querySelectorAll('[data-who]')) b.setAttribute('aria-checked', b.dataset.who === who)
  for (const n in pictures) pictures[n].innerHTML = ART[who]?.[n] ?? drawn[n]
  const H = HOW[who]
  $('#keys').innerHTML = [['W A S D', 'Chạy và quay mặt. Mọi đòn tự nhắm quái trước mặt'], ['Giữ chuột trái', H.attack], ['Phím cách', H.dash], ['Q', H.ring], ['E', H.slam], ['R', `<i>Đủ 60 hồn</i> ${H.ult[0]}<br><i>Lần nữa</i> ${H.ult[1]}`], [OWN[who], H.own], ['Con lăn · Esc', 'Kéo góc nhìn · tạm dừng và thả chuột']].map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')
}
// ---------- the five nights ----------
const TALE = [
  'Cổng trăng vỡ. Những kẻ bò lên đầu tiên là những kẻ chết đói.',
  'Chó đào mộ, thầy mo gọi lửa. Đừng để hắn đứng yên phía sau bầy.',
  'Lò nguội đã lâu mà bụng chúng vẫn cháy. Để chúng nổ giữa đồng bọn.',
  'Lính canh mộ chỉ sợ kẻ đứng sau lưng.',
  'Cổng ngay trước mặt. Đêm nay mọi thứ cùng tràn ra.',
]
const CLOSING = ['Con đầu đàn đã tới', 'Bầy cuối cùng', 'Cả lò sắp nổ', 'Đất dưới mộ rung lên', 'Cổng trút hết ra']
const ENDING = { knight: 'Kiếm nguội dần. Trong rừng có tiếng chim.', mage: 'Trăng lặn. Bên kia cổng không còn ai gọi tên.', shade: 'Bóng rút về dưới chân. Không ai biết đêm qua ai đã đứng đây.', drake: 'Vảy vàng tắt dần dưới nắng. Trên ngọn cây cao nhất còn một vết vuốt.' }
const CARD = 2.8 // seconds the black card stays; any key cuts it short
const lamp = (state) => `<svg class="lamp ${state}" viewBox="0 0 26 34" aria-hidden="true"><use href="#lamp"/></svg>`
const lamps = (done, now) => NIGHTS.map((_, i) => lamp(i < done ? 'lit' : i === now ? 'now' : '')).join('')
const lit = () => clamp(Number(localStorage.kiemDemDen) || 0, 0, NIGHTS.length)
let from = lit() < NIGHTS.length ? lit() : 0, card = 0, tale = { time: 0, kills: 0, best: 0, falls: 0, from: 0 }
// from: the night the next run starts at; null is the endless arena.
function start(n) {
  from = n
  $('#from').innerHTML = [...NIGHTS.map((N, i) => `<button role="radio" data-n="${i}" aria-checked="${i === from}" ${i > lit() ? 'disabled' : ''}>${lamp(i < lit() ? 'lit' : i === from ? 'now' : '')}${N.name}</button>`), `<button role="radio" data-n="" aria-checked="${from === null}">Vô tận</button>`].join('')
}
$('#from').onclick = (e) => { const b = e.target.closest('button'); if (b && !b.disabled) start(b.dataset.n === '' ? null : Number(b.dataset.n)) }
function showNight(n) {
  $('#night div').innerHTML = $('#card div').innerHTML = lamps(n, n)
  $('#night span').textContent = `Đêm ${n + 1} · ${NIGHTS[n].name}`; $('#card h2').textContent = NIGHTS[n].name; $('#card p').textContent = TALE[n]
  post.u.uNight.value.setRGB(...TINT[n]); post.u.uDawn.value = 0; fx.clear(); cam.x = g.player.x; cam.z = g.player.z
  if (query.has('test')) return
  card = CARD; document.body.classList.add('card'); cue('night')
}
// Colour of each night, multiplied over the picture.
const TINT = [[1, 1, 1], [0.78, 1.14, 0.9], [1.42, 0.92, 0.66], [1.16, 1.06, 0.72], [1.3, 0.78, 1.05]]
const span = (s) => (s >= 60 ? `${Math.floor(s / 60)} phút ` : '') + `${Math.round(s) % 60} giây`
// Adds this stretch to the run and shows how it ended.
function ending(won) {
  const duel = !won && g.mobs.some((m) => m.boss)
  tale.duel = duel; tale.time += g.t; tale.kills += g.kills; tale.best = Math.max(tale.best, g.best); tale.falls += !won
  const all = `${tale.kills} yêu ma trong ${span(tale.time)}. Chuỗi dài nhất: ${tale.best}.`
  $('#over h2').textContent = won ? 'Trời đã sáng' : 'Đêm nuốt chửng'
  $('#score').innerHTML = won ? `${ENDING[who]}<br>${tale.from ? `Từ ${NIGHTS[tale.from].name}: ` : 'Trọn năm đêm: '}${all} ${tale.falls ? `Ngã ${tale.falls} lần.` : 'Không ngã lần nào.'}` : g.night === null ? all : `${duel ? 'Ngã trước Tướng Đất Nung' : `Ngã ở đêm ${g.night + 1}, ${NIGHTS[g.night].name}`}.<br>${all}`
  $('#again').textContent = won ? 'Đi lại từ đêm đầu' : g.night === null ? 'Đánh lại' : duel ? 'Đấu lại' : `Đánh lại đêm ${g.night + 1}`
  from = won ? 0 : g.night
  document.body.classList.add(won ? 'won' : 'dead'); touch.drop(); release()
}
// While somebody is new to a fighter, one line at a time names a button they have not used yet; using it ticks it off.
const TEACH = {
  knight: { summon: ['Nhấn Q', 'gọi Thần Trống Đồng đánh cùng'], flare: ['Nhấn E', 'phượng hoàng lửa lớn dần, hút quái vào rồi nổ'], shrine: ['Nhấn R', 'mở lãnh địa, rừng ngà chém mọi thứ trong vòng'], net: ['Trong lãnh địa · nhấn Q', 'lưới chém quanh mình'], inferno: ['Trong lãnh địa · nhấn E', 'phượng hoàng lớn hút cả lãnh địa vào'], world: ['Nhấn R lần nữa', 'Cắt Chân Trời, chém toàn bản đồ'] },
  mage: { blue: ['<span class="mouse">Giữ chuột trái</span><span class="tap">Giữ nút Đánh</span>', 'trăng hút cả bầy trước mặt, thả tay thì hất văng'], sweep: ['Nhấn Q', 'trăng lớn gom quái quanh mình'], red: ['Nhấn E', 'mặt trời đẩy bật mọi thứ'], void: ['Nhấn R', 'mở lãnh địa, quái trong vòng đứng im'], lapis: ['Trong lãnh địa · nhấn Q', 'đặt mặt trăng'], ruby: ['Trong lãnh địa · nhấn E', 'đặt mặt trời, chập với trăng thành Nhật Nguyệt'], purple: ['Nhấn R lần nữa', 'Đại Nhật Nguyệt, khép lãnh địa'] },
  shade: { thorns: ['Nhấn Q', 'gai đen ghim cả đám trước mặt'], ray: ['Giữ E rồi thả', 'dồn sáng vào kiếm, bắn xuyên sân'], nightfall: ['Nhấn R', 'mở nhật thực, hai cái bóng cùng chém'], rain: ['Trong nhật thực · nhấn Q', 'mưa kiếm xuống bầy trước mặt'], pillar: ['Trong nhật thực · nhấn E', 'cột sáng hút quái vào rồi nổ'], zero: ['Nhấn R lần nữa', 'mặt trời đen nuốt cả sân'] },
  drake: { swords: ['Nhấn Q', 'tám thanh kiếm bay vòng quanh mình'], volley: ['Nhấn Q lần nữa', 'phóng cả tám thanh vào bầy trước mặt'], breath: ['Giữ E', 'phun long tức, vừa phun vừa xoay'], dive: ['Đang lướt · nhấn đánh', 'bổ nhào cắm kiếm xuống đất'], ascend: ['Nhấn R', 'hóa kim long'], gale: ['Kim long · nhấn Q', 'vỗ cánh hất tung cả bầy'], blaze: ['Kim long · nhấn E', 'bay thấp phun lửa một đường dài'], comet: ['Nhấn R lần nữa', 'bay lên rồi lao xuống, lửa quét toàn sân'] },
}
const SLOT = {}
for (const k in KITS) { const { attack, ring, slam, inside, awake, ult } = KITS[k]; if (k === 'mage') SLOT[attack] = 'attack'; Object.assign(SLOT, { [inside.ring]: 'ring', [inside.slam]: 'slam', [ring]: 'ring', [slam]: 'slam', [awake]: 'awake', [ult]: 'ult' }) }
Object.assign(SLOT, { volley: 'volley', dive: 'dive' }) // the second halves of Q and of the leap
const known = new Set((localStorage.kiemDemBiet ?? '').split(',').filter(Boolean))
let lesson = null, lessonT = 0, told = null
function learned(name) {
  if (!SLOT[name] || known.has(name)) return
  known.add(name); localStorage.kiemDemBiet = [...known].join()
  if (name === lesson) { lesson = null; lessonT = 1.6 }
}
// Only what can be done right now is worth saying, and never in a duel.
function teach(real) {
  const p = g.player, can = (n) => { const s = SLOT[n], K = KITS[who].inside; if (s === 'attack') return true; if (n === 'volley') return Boolean(g.swords); if (n === 'dive') return !p.cd.dash && !(p.awake > 0); if (n === 'swords' && g.swords) return false; if (K && (s === 'ring' || s === 'slam') && (Object.values(K).includes(n)) !== p.awake > 0) return false; return s === 'awake' ? p.souls >= SOULS && !(p.awake > 0) : s === 'ult' ? p.awake > 0 : !p.cd[s] }
  lessonT -= real
  if (lesson && (lessonT < 0 || p.dead || !(can(lesson) || lessonT > 6))) { lesson = null; lessonT = 2.5 }
  if (!lesson && lessonT < 0 && g.t > 3 && g.phase === 'fight' && !p.dead) {
    // The finisher cannot wait; the transformation comes after a first taste of Q and E; the same line never twice in a row.
    const all = Object.keys(TEACH[who]), open = all.filter((n) => !known.has(n) && can(n)), few = all.filter((n) => known.has(n)).length < 2
    lesson = open.find((n) => ['lapis', 'ruby', 'net', 'inferno', 'rain', 'pillar', 'volley', 'gale', 'blaze'].includes(n)) ?? open.find((n) => SLOT[n] === 'ult') ?? open.find((n) => n !== told && !(few && SLOT[n] === 'awake')) ?? open[0] ?? null; lessonT = lesson ? 9 : 1; told = lesson
  }
  if (seen.lesson === lesson) return
  seen.lesson = lesson; $('#lesson').classList.toggle('on', Boolean(lesson))
  if (lesson) $('#lesson').innerHTML = `<b>${TEACH[who][lesson][0]}</b> ${TEACH[who][lesson][1]}`
}
// Short words over the fight; the bigger the moment, the longer they stay.
function call(text, time = 900) { const el = $('#call'); el.textContent = text; el.animate([{ opacity: 0, transform: 'translateX(-50%) scale(1.5)' }, { opacity: 1, transform: 'translateX(-50%) scale(1)', offset: 0.12 }, { opacity: 1, transform: 'translateX(-50%) scale(1)', offset: 0.7 }, { opacity: 0, transform: 'translateX(-50%) translateY(-14px)' }], { duration: time, easing: 'ease-out' }) }
// What each night asks for: said when it begins, when it is done, and in few words under the lamps all the while.
const ASK = {
  brazier: { call: (e) => (e.n ? 'Đỉnh kế tiếp · theo mũi tên' : 'Thắp đỉnh đồng · đứng gần cho lửa bén'), done: (e) => (e.over ? 'Ba đỉnh đã cháy · hồi máu' : `Đỉnh thứ ${e.done} đã cháy`), line: (G) => `Thắp đỉnh đồng ${G.done}/${G.total}` },
  altar: { call: (e) => (e.n ? 'Bàn thờ khác trồi lên' : 'Bàn thờ gọi xác · phá nó đi'), done: (e) => (e.over ? 'Không còn ai gọi · hồi máu' : `Đã phá ${e.done} bàn thờ`), line: (G) => `Phá bàn thờ xương ${G.done}/${G.total}` },
  kiln: { call: () => 'Cửa lò chỉ vỡ vì nổ · dụ quỷ bụng lửa tới, đánh vỡ hũ dầu', done: () => 'Cửa lò đã sập · hồi máu', line: (G) => (G.over ? 'Cửa lò đã sập' : `Cho nổ cạnh cửa lò, còn ${G.items[0].m ? Math.max(0, G.items[0].m.hp) : KILN.booms} lần`) },
  moon: { call: () => 'Ánh trăng rơi xuống · đứng trong đó mà đánh', done: () => 'Cổng no ánh trăng · hồi máu', line: (G) => `Đứng trong ánh trăng ${Math.floor(G.items[0].k * 100)}%` },
}
// The first time a kind shows up, one line says how to deal with it.
const NEW = { hound: 'Chó xương · né lúc nó phóng tới', shaman: 'Thầy mo ma trơi · chém vỡ lửa đang bay', bloat: 'Quỷ bụng lửa · giết trước khi nó tự nổ', guard: 'Lính đất nung · vòng ra sau hoặc phá khiên' }
const SAY = { awake: (e) => ({ knight: 'Lãnh địa · Rừng Ngà', mage: 'Lãnh địa · Đáy Trời', shade: 'Nhật thực', drake: 'Hóa kim long' })[e.who], last: (e) => CLOSING[e.n], bare: () => 'Khiên vỡ · đánh dồn lúc hắn quỵ', boss: () => 'Tránh vùng đỏ · khiên chỉ che mặt trước', dawn: () => 'Trời hửng · đèn đá sáng lại', perfect: () => ({ knight: 'Né chuẩn · Chém trả!', mage: 'Né chuẩn · Lặng', shade: 'Né chuẩn · Chỉ là cái bóng', drake: 'Né chuẩn · Vệt rồng' })[who], full: () => ({ drake: 'Long huyết đầy · E gầm rồi phun' })[who] ?? 'Ánh trai đầy · E bắn ngay', ward: (e) => (e.broken ? 'Khoảng lặng vỡ · lùi ra' : null), break: (e) => (e.m.kind === 'guard' ? 'Vỡ khiên!' : 'Vỡ thế!'), new: (e) => NEW[e.kind], streak: (e) => `${e.n} hạ liền · hồi máu`, goal: (e) => ASK[e.kind].call(e), reached: (e) => ASK[e.kind].done(e) }
// Frozen frames per happening; repeated small ones are rationed by "rest", or a volley would turn to slow motion.
const HOLD = { awake: 0.12, comet: 0.14, dive: 0.06, gale: 0.07, roar: 0.08, brazier: 0.07, crumble: 0.12, moonburst: 0.06, net: 0.07, summon: 0.08, blast: 0.1, open: 0.14, thorns: 0.05, column: 0.09, late: 0.03, boom: 0.05, repel: 0.06, break: 0.11, kill: 0 }
function toTitle() { paused = false; document.body.classList.remove('paused'); touch.drop(); release(); document.body.classList.remove('dead', 'won', 'card', 'playing'); U.uEclipse.value = 0; post.u.uGrey.value = 0; post.u.uDawn.value = 0; post.u.uNight.value.setRGB(1, 1, 1); playing = false; card = 0; tale = { time: 0, kills: 0, best: 0, falls: 0, from: 0 }; start(from); g = createGame(); g.mobs = []; g.events = []; choose(who) }
function begin() { startSound(); fx.clear(); lesson = null; lessonT = 0; g = createGame(Math.random, world.blocks, who, from); g.events = g.events.filter((e) => e.type !== 'night'); if (!tale.time) tale.from = from ?? 0; post.u.uDawn.value = 0; document.body.classList.toggle('endless', from === null); if (from !== null) showNight(from); if (tale.duel) { g.clock = 0.5; tale.duel = false; g.mobs = []; g.solid = []; $('#card p').textContent = 'Hắn vẫn đứng đợi giữa mộ.' } playing = true; document.body.classList.add('playing'); press.clear(); grab() }
function restart() { if (document.body.classList.contains('won')) tale = { time: 0, kills: 0, best: 0, falls: 0, from: 0 }; document.body.classList.remove('dead', 'won'); U.uEclipse.value = 0; post.u.uGrey.value = 0; begin() }

function tick(real, input) {
  // The black card between nights: the fight waits behind it, then cuts straight in.
  if (card > 0 || document.body.classList.contains('card')) { if ((card -= real) > 0) return; card = 0; document.body.classList.remove('card'); press.clear(); down = false }
  // A few frozen frames sell the weight of a blow.
  rest -= real; stop = Math.max(0, stop - real); slow = Math.max(0, slow - real)
  const p = g.player, dt = real * (stop > 0 ? 0.04 : slow > 0 ? 0.35 : p.dead ? 0.45 : 1)
  U.uTime.value += dt
  if (playing) {
    step(g, dt, input ?? readInput())
    let landed = 0
    for (const e of g.events) {
      play(fx, e, g, hero, view); hear(e)
      if (e.type === 'move') { learned(e.name); if (e.name === 'purple') call(g.player.great ? 'Đại Nhật Nguyệt' : 'Nhật Nguyệt', 1100); const words = { summon: 'Thần Trống Đồng', world: 'Cắt Chân Trời', zero: 'Mặt trời đen', comet: 'Long Tinh Giáng Thế', volley: 'Vạn kiếm' }[e.name]; if (words) call(words, 1200) }
      if (e.type === 'swing' && e.n) landed = Math.max(landed, { edge1: 0.03, edge2: 0.035, edge3: 0.07, fang1: 0.03, fang2: 0.035, fang3: 0.07, dive: 0.09, soar: 0.03, maw1: 0.05, maw2: 0.05, maw3: 0.09 }[e.name] ?? 0)
      if (e.type === 'ray' && e.n) landed = Math.max(landed, 0.03 + 0.07 * e.k)
      if (e.type === 'zero' || (e.type === 'open' && e.great) || e.type === 'comet') slow = 0.55
      if (e.type === 'awake') slow = 0.3
      if (e.type === 'swing' && e.name === 'purple') { stop = 0.12; slow = p.great ? 0.7 : 0.35 }
      if (e.type === 'swing' && e.n && e.name.startsWith('edge')) view.kick(e.a, e.name === 'edge3' ? 0.4 : 0.2)
      if (e.type === 'swing' && e.n && /^(fang|maw)/.test(e.name)) view.kick(e.a, e.name[0] === 'm' ? 0.45 : 0.22)
      if (e.type === 'swing' && ['flare', 'red'].includes(e.name)) view.kick(e.a, 0.6)
      if (e.type === 'swing' && e.boost > 1 && e.n) landed = 0.14
      if (e.type === 'night') showNight(e.n)
      if (e.type === 'dawn' || e.type === 'won') { localStorage.kiemDemDen = Math.max(lit(), e.n + 1); $('#night div').innerHTML = lamps(e.n + 1, -1); slow = 0.7; const now = g; if (e.type === 'won') setTimeout(() => { if (g === now) ending(true) }, 4500) }
      if (e.type === 'bare') slow = 0.6
      if (e.type === 'kill' && e.m.boss) slow = 1.1
      if (e.type === 'perfect') slow = 0.5
      const words = SAY[e.type]?.(e); if (words) call(words, { break: 600, new: 2200, last: 1800, dawn: 2600, boss: 2600, bare: 2200, awake: 1500, goal: 2600, reached: 1700 }[e.type] ?? 1100)
      const hold = e.type === 'kill' && e.m.big ? 0.08 : e.type === 'burst' ? 0.07 * e.k * Boolean(e.n) : HOLD[e.type]
      if (hold && rest <= 0) { stop = Math.max(stop, hold); rest = 0.16 }
      if (e.type === 'fall') { const now = g; setTimeout(() => { if (g === now) ending(false) }, 1500) }
    }
    // Every cut pauses a little; only finishers shake, so big moments stay big.
    if (landed) { stop = Math.max(stop, landed); if (landed > 0.04) view.shake(landed * 4) }
    g.events.length = 0
    fires(fx, g, dt, hero)
    if (g.blue) cue('hum')
    if (g.ray && p.mt > 0.1) cue('gather', g.ray)
    if (g.breath || (p.move === 'blaze' && p.mt > 0.3 && p.mt < 1.3)) cue('burning')
    if (p.hp < 30 && !p.dead) cue('heart')
    teach(real)
    // The drums follow the fight: how full the field is, how long the streak, whether anything great is going on.
    const boss = g.mobs.some((m) => m.boss)
    march(p.dead || g.phase === 'rest' || g.phase === 'won' ? 0 : boss ? 0.8 : clamp(0.12 + g.mobs.filter((m) => alive(m) && !m.prop).length / 130 + Math.min(g.streak, 60) / 300 + (g.phase === 'last' ? 0.25 : 0) + (p.awake > 0 ? 0.3 : 0)), boss)
  }
  const boom = p.move && { summon: 0.4, net: 0.24, flare: 0.5, inferno: 0.5, shrine: 0.9, world: 0.05, sweep: 0.3, void: 0.8, purple: 0.05, thorns: 0.24, ray: 0.5, nightfall: 0.7, pillar: 0.3, zero: 0.05, volley: 0.17, breath: 0.4, dive: 0.26, fang3: 0.4, ascend: 0.6, comet: 1.7 }[p.move]
  hero.update(dt, p, boom !== undefined && boom !== null && p.mt > boom ? 1 : 0); mobs.update(g, dt, cam.dist * (1 - cam.title)); fx.update(dt, g, hero, mobs.head)
  const DUSK = { world: 1.17, zero: 1.8, comet: 1.66 }, end = DUSK[p.move], dark = end ? smooth(0.05, 0.5, p.mt) * (1 - smooth(end, end + 0.26, p.mt)) : ['shrine', 'nightfall', 'ascend'].includes(p.move) ? 0.8 * smooth(0, 0.25, p.mt) * (1 - smooth(0.52, 0.8, p.mt)) : 0
  U.uEclipse.value += (Math.max(dark, g.shrine || g.zero || (who === 'shade' && p.awake > 0) ? 0.3 : 0) - U.uEclipse.value) * (1 - Math.exp(-real * 10))
  if (dark && p.mt < end - 0.04) { U.uLights.value[3].set(p.x, 3.5, p.z, 9); U.uGlow.value[3].setRGB(...{ knight: [3.2, 0.2, 0.26], shade: [0.5, 2, 1.8], drake: [2.6, 1.3, 0.3] }[who].map((c) => c * dark)) } else if (who !== 'mage') U.uGlow.value[3].multiplyScalar(Math.exp(-dt * 6))
  const u = post.u
  u.uDawn.value += ((playing && (g.phase === 'rest' || g.phase === 'won') ? 1 : 0) - u.uDawn.value) * (1 - Math.exp(-real * 1.1))
  cleft += real; u.uCut.value.w = smooth(0, 0.05, cleft) * (1 - smooth(0.42, 0.62, cleft)) * (calm ? 0.35 : 1)
  u.uInk.value = stop > 0.035 && u.uInk.value > 0.5 ? 1 : 0
  u.uHurt.value += ((p.hp < 30 && !p.dead ? 0.45 : 0) - u.uHurt.value) * (1 - Math.exp(-real * 4))
  u.uGrey.value += ((p.dead ? 0.9 : 0) - u.uGrey.value) * (1 - Math.exp(-real * 1.6))
  moveCamera(real, p)
  u.uSplit.value = cam.shake * 0.9 + cam.punch * 0.8; u.uPunch.value = cam.punch
  world.follow(p)
  hud()
}

// The browser builds its own shaders the first time it paints each kind of shape or text, and the whole picture waits
// about 0.15 s. So every state of the bars, icons and words is painted once, almost invisibly, while loading.
async function warmPage() {
  const body = document.body, frames = (n) => new Promise((r) => { const f = () => (n-- > 0 ? requestAnimationFrame(f) : r()); f(); setTimeout(r, 1500) })
  const all = [...document.querySelectorAll('.slot')], word = $('#call'), bars = [$('#boss i'), $('#boss u'), $('#hp'), $('#power i'), $('#streak > i')]
  body.classList.add('warm'); $('#boss').classList.add('on'); word.style.opacity = 1; $('#score').textContent = '0123456789 yêu ma đã ngã xuống'
  $('#night div').innerHTML = $('#card div').innerHTML = lamps(2, 2); $('#night span').textContent = 'Đêm 1 · ' + NIGHTS.map((N) => N.name).join(' '); $('#night b').textContent = 'Hạ nốt 0123456789 con :'; $('#card h2').textContent = 'Mộ đất nung'; $('#card p').textContent = TALE[0]; $('#task').textContent = 'Thắp đỉnh đồng Phá bàn thờ xương Cho nổ cạnh cửa lò, còn Đứng trong ánh trăng 0123456789/%'; $('#task').classList.add('on')
  for (const kind in KITS) {
    choose(kind); body.classList.toggle('won', kind === 'mage'); word.textContent = 'Né chuẩn · Phản đòn! 0123456789 × Đỡ được Đúng nhịp Lãnh địa · Rừng Ngà Tro đầy sân · E gọi phượng hoàng Cắt Chân Trời Thần Trống Đồng Đáy Trời Đại Nhật Nguyệt Khoảng lặng vỡ · lùi ra Nhật thực Mặt trời đen Chỉ là cái bóng Ánh trai đầy · E bắn ngay Hóa kim long Long Tinh Giáng Thế Vạn kiếm Vệt rồng Long huyết đầy · E gầm rồi phun ' + Object.values(ASK).map((A) => A.call({ n: 0 }) + A.done({ over: true })).join(' ') + Object.values(NEW).join(' ')
    for (const v of [1, 0.63, 0.31, 0]) {
      for (const b of bars) b.style.setProperty('--v', v)
      all.forEach((s, i) => { s.style.setProperty('--v', v); s.classList.toggle('ready', (i + v * 4) % 2 < 1) }); slots.ult.classList.toggle('late', v < 0.5); $('#lesson').classList.add('on'); $('#lesson').innerHTML = `<b>${TEACH[kind][KITS[kind].ring][0]}</b> ${Object.values(TEACH[kind]).flat().join(' ')}`
      body.classList.toggle('inside', v > 0.4); $('#power').classList.toggle('full', v < 0.5); $('#streak').classList.toggle('on', v < 1)
      $('#kills').textContent = $('#streak b').textContent = Math.round(1234567890 * (v + 0.1)) % 1000
      word.animate([{ opacity: 0.4, transform: 'translateX(-50%) scale(1.5)' }, { opacity: 1, transform: 'translateX(-50%) scale(1)' }], 60); $('#streak b').animate([{ transform: 'scale(1.22)' }, { transform: 'scale(1)' }], 60)
      await frames(4)
    }
  }
  all.forEach((s, i) => { s.style.removeProperty('--v'); s.classList.toggle('ready', i === 0) }); slots.ult.classList.remove('late'); $('#lesson').classList.remove('on'); for (const b of bars) b.style.removeProperty('--v')
  $('#power').classList.remove('full'); $('#streak').classList.remove('on'); $('#boss').classList.remove('on'); word.style.opacity = ''; word.textContent = $('#streak b').textContent = $('#night b').textContent = ''; $('#task').textContent = ''; $('#task').classList.remove('on'); $('#kills').textContent = 0; for (const k in seen) delete seen[k] // the bars are drawn afresh from here
  body.classList.remove('warm', 'won')
}

const seen = {}
const set = (key, el, prop, v) => { if (seen[key] !== v) { seen[key] = v; el.style.setProperty(prop, v) } }
const slots = Object.fromEntries(['dash', 'ring', 'slam', 'ult'].map((n) => [n, $(`[data-skill=${n}]`)]))
function hud() {
  const p = g.player
  set('hp', $('#hp'), '--v', (p.hp / p.maxHp).toFixed(3)); set('soul', slots.ult, '--v', (1 - (p.awake > 0 ? p.awake / AWAKE : p.souls / SOULS)).toFixed(2))
  for (const n of ['dash', 'ring', 'slam']) set(n, slots[n], '--v', (p.cd[n] / (p.most[n] || 1)).toFixed(2))
  set('power', $('#power i'), '--v', (p.power / 100).toFixed(3)); const full = (who !== 'mage' && p.power >= 100) || Boolean(g.void); if (seen.full !== full) { seen.full = full; $('#power').classList.toggle('full', full); if (full && who === 'knight') { call('Tro đầy sân · E gọi phượng hoàng'); cue('charged') } }
  const run = g.streak >= 5; if (seen.run !== run) { seen.run = run; $('#streak').classList.toggle('on', run) }
  if (run) { set('streak', $('#streak > i'), '--v', clamp(g.streakT / 3).toFixed(2)); if (seen.n !== g.streak) { seen.n = g.streak; $('#streak b').textContent = g.streak; $('#streak b').animate([{ transform: 'scale(1.22)' }, { transform: 'scale(1)' }], 140) } }
  for (const n in slots) { const on = n === 'ult' ? p.souls >= SOULS || p.awake > 0 : !p.cd[n]; if (seen[n + '!'] !== on) { seen[n + '!'] = on; slots[n].classList.toggle('ready', on); if (on && n === 'ult' && g.t > 1 && !(p.awake > 0)) { call({ knight: 'Đủ hồn · R mở lãnh địa', mage: 'Đủ hồn · R mở lãnh địa', shade: 'Đủ hồn · R mở nhật thực', drake: 'Đủ hồn · R hóa kim long' }[who], 1300); cue('charged') } } }
  const inside = Boolean(g.void || g.shrine || ((who === 'shade' || who === 'drake') && p.awake > 0)); if (seen.inside !== inside) { seen.inside = inside; document.body.classList.toggle('inside', inside) }
  const late = p.awake > 0 && p.awake < 2.5; if (seen.late !== late) { seen.late = late; slots.ult.classList.toggle('late', late); if (late) call({ knight: 'R · Cắt Chân Trời', mage: 'R · Đại Nhật Nguyệt', shade: 'R · Mặt trời đen', drake: 'R · Long Tinh Giáng Thế' }[who], 1500) }
  if (g.night !== null) {
    const left = g.phase === 'last' ? g.due.length + g.mobs.filter((m) => m.last && !m.prop && m.state !== 'die').length : 0
    const text = g.phase === 'fight' ? `${Math.floor(Math.ceil(g.clock) / 60)}:${String(Math.ceil(g.clock) % 60).padStart(2, '0')}` : g.phase === 'last' ? (NIGHTS[g.night].end.general ? 'Tướng Đất Nung' : `Hạ nốt ${left} con`) : g.phase === 'won' ? 'Cổng đã đóng' : 'Nghỉ lấy sức'
    if (seen.clock !== text) { seen.clock = text; $('#night b').textContent = text }
    // The task of the night, gold while it waits for him.
    const G = g.goal, task = G && (g.phase === 'fight' || g.phase === 'last') ? ASK[G.kind].line(G) : ''
    if (seen.task !== task) { seen.task = task; $('#task').textContent = task }
    const busy = Boolean(current(g)); if (seen.busy !== busy) { seen.busy = busy; $('#task').classList.toggle('on', busy) }
  }
  const boss = g.mobs.find((m) => m.boss), there = Boolean(boss && boss.state !== 'die')
  if (seen.boss !== there) { seen.boss = there; $('#boss').classList.toggle('on', there) }
  if (there) { set('bossHp', $('#boss i'), '--v', (boss.state === 'rise' ? clamp(boss.t / BOSS.rise) : boss.hp / boss.max).toFixed(3)); set('bossShield', $('#boss u'), '--v', (boss.bare ? 0 : clamp(boss.shield / (FOES.general.shield * BOSS.tough[who]))).toFixed(3)) }
  if (seen.kills !== g.kills) { seen.kills = g.kills; $('#kills').textContent = g.kills }
}

// ---------- resolution follows the graphics card ----------
let ratio = Math.min(devicePixelRatio, 1.5)
if (LITE) { ratio = Math.min(ratio, Math.sqrt(1.1e6 / (innerWidth * innerHeight))); post.lighten() }
function resize() {
  const w = innerWidth, h = innerHeight
  camera.aspect = w / h; camera.fov = 38 + 22 * smooth(1.15, 0.6, w / h); cam.tall = 1 - smooth(0.75, 1.1, w / h); camera.updateProjectionMatrix()
  renderer.setPixelRatio(ratio); renderer.setSize(w, h, false); post.size(w, h, ratio); world.pixel(h * ratio); U.uAspect.value = w / h
}
addEventListener('resize', resize)
let spent = 0, frames = 0, before = 0, settled = false
function adapt(real) {
  if (document.hidden || real > 0.25) { spent = frames = 0; return }
  spent += real; if (++frames < 90) return
  const ms = (spent / frames) * 1000; spent = frames = 0
  // Weak card: give up edge smoothing and the brush first, sharpness after that.
  if (ms > 21 && !post.light) { post.lighten(); resize() } else if (ms > 21 && ratio > 0.55 && !settled) {
    // Fewer pixels did not help (a phone saving its battery draws 30 a second whatever we do): give the sharpness back.
    if (before && ms > before * 0.95) { settled = true; ratio /= 0.84; return resize() }
    before = ms; ratio = Math.max(0.55, ratio * 0.84); world.turf.geometry.instanceCount = Math.max(LITE ? 2500 : 6000, world.turf.geometry.instanceCount * 0.8); resize() }
}
function draw() { renderer.info.reset(); post.composer.render() }

resize()
// How much has come down so far, for whoever plays over a slow line.
const label = $('#start').textContent, loading = setInterval(() => { $('#start').textContent = `Đang tải ${Math.round(performance.getEntriesByType('resource').reduce((n, e) => n + e.decodedBodySize, 0) / 1e6)} MB…` }, 300)
Promise.all([loadHero(scene, 'knight'), loadHero(scene, 'mage'), loadHero(scene, 'shade'), loadHero(scene, 'drake'), loadMobs(scene), fx.shrine.load(), fx.summons.load(), fx.props.load()]).then(async ([knight, mage, shade, drake, m]) => {
  clearInterval(loading); $('#start').textContent = 'Đang dựng cảnh…'; await new Promise((r) => setTimeout(r, 50))
  fighters = { knight, mage, shade, drake }; mobs = m
  // Draw one of everything behind the title, so no shader is built in the middle of a fight.
  const full = createGame(), hidden = []
  for (const kind in FOES) spawn(full, false, kind)
  full.orbs.push({ x: 0, z: 2, a: 0, t: 0.5, seed: 0.5 })
  full.mobs.forEach((x) => { x.hp /= 2; x.state = 'run' })
  full.lapis = { x: 0, z: 0, t: 1, tick: 9 }; full.void = { x: 0, z: 0, t: 1 }; full.purple = { x: 0, z: 0, a: 0, far: 1, half: 1 }; full.shrine = { x: 0, z: 0, t: 1, tick: 9 }; full.ash.push({ x: 0, z: 0, t: 1, big: false, lit: null, seed: 0.5 }); full.player.awake = 5
  full.swords = { t: 1, a: 0, x: 0, z: 0, hit: new Map() }; full.fangs = [{ x: 0, z: 2, a: 0, far: 3 }]; full.breath = { t: 1, k: 1, great: false, reach: 8, half: 0.4, x: 0, z: 0, a: 0 }; full.comet = { x: 0, z: 0, r: 6 }
  full.beast = { x: 0, z: 0, y: 0, a: 0, act: 'cleave', at: 0.4, turns: 1 }; full.flare = { x: 0, z: 0, a: 0, over: 0.1, wait: 1, pull: 6, young: 0.3, grown: 1 }
  for (const f of [knight, mage, shade, drake]) { f.update(0.016, full.player); f.ghosts.drop([0, 0, 0]); f.ghosts.update(0) }
  mobs.update(full, 0.016); fx.update(0, full, knight)
  scene.traverse((o) => { if (!o.visible) { hidden.push(o); o.visible = true } })
  // Twice: shadows are drawn before the lights are counted, so the first picture of all builds shadow shaders for no lights, which no later one uses.
  draw(); draw(); hidden.forEach((o) => { o.visible = false })
  const chosen = who
  choose(who); for (let i = 0; i < 40; i++) tick(0.05, {}) // let the trial effects burn out before anyone sees the picture
  draw()
  await warmPage(); prepareSound()
  choose(chosen)
  tick(0.016, {}); draw()
  start(from)
  ready = true; $('#start').textContent = label
  document.body.classList.add('ready')
  if (query.has('test')) { window.demo = { THREE, scene, camera, renderer, post, world, fighters, choose, mobs, fx, view, cam, U, tick, draw, begin, resize, toTitle, start, ending, lamps, get hero() { return hero }, get g() { return g }, ratio(r) { ratio = r; resize() } }; return }
  let last = performance.now()
  renderer.setAnimationLoop((now) => {
    const real = (now - last) / 1000; last = now
    if (paused) return
    adapt(real); tick(Math.min(real, 1 / 20)); draw()
  })
}).catch((e) => { clearInterval(loading); console.error(e); $('#start').textContent = 'Không tải được: ' + e.message })
