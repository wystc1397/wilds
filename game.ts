import * as T from 'three'
import {
  ground,
  slope,
  start,
  clamp,
  hypot,
  sin,
  cos,
  PI,
  min,
  max,
  abs,
  rnd,
} from './terrain'
import {
  scene,
  camera,
  obstacles,
  updateSun,
  buildWorld,
  animateWorld,
  landColor,
  part,
  shapes,
} from './art'
import { hero, monster, loot } from './actors'
const $ = <E extends HTMLElement = HTMLElement>(q: string) =>
  document.querySelector<E>(q)!
const screen = $<HTMLCanvasElement>('#screen'),
  dialog = $<HTMLDialogElement>('dialog')
if (
  !screen.getContext('webgl2', {
    antialias: true,
    alpha: false,
    powerPreference: 'high-performance',
  })
) {
  document.body.innerHTML =
    '<p style="text-align:center;margin:25vh 10%;color:#183639">风境需要 WebGL 2。请关闭占用图形资源的页面并重试，或使用支持 WebGL 2 的设备。</p>'
  throw new Error('WebGL 2 unavailable')
}
const renderer = new T.WebGLRenderer({
  canvas: screen,
  antialias: true,
  alpha: false,
  powerPreference: 'high-performance',
})
renderer.shadowMap.enabled = true
renderer.shadowMap.autoUpdate = false
renderer.shadowMap.type = T.PCFShadowMap
let resolution = 1
function resize() {
  const w = innerWidth,
    h = innerHeight
  renderer.setPixelRatio(
    min(devicePixelRatio, 1.65, Math.sqrt(1600000 / w / h)) * resolution,
  )
  renderer.setSize(w, h, false)
  camera.aspect = w / h
  camera.fov = w < h ? 74 : 56
  camera.updateProjectionMatrix()
}
resize()
addEventListener('resize', resize)
buildWorld()
const player = hero(),
  saveKey = 'windRealm-v03'
const save = {
  x: start.x,
  z: start.z,
  hp: 5,
  food: 2,
  opened: [] as number[],
  dead: [] as number[],
  power: 1,
}
try {
  Object.assign(save, JSON.parse(localStorage.getItem(saveKey) || '{}'))
} catch {}
if (save.hp <= 0) {
  save.x = start.x
  save.z = start.z
  save.hp = 5
}
let x = save.x,
  z = save.z,
  y = ground(x, z),
  vy = 0,
  heading = 0,
  pitch = 0.197,
  face = 0,
  zoom = 6.85
let energy = 100,
  air = false,
  glide = false,
  climb = false,
  swim = false,
  grip = false,
  drop = 0,
  t = 0,
  walk = 0
let climbView = 0,
  gripSince = 0
let block = false,
  bow = false,
  attack = false,
  slash = 0,
  roll = 0,
  inv = 0,
  notice = 0,
  nextShot = 0
let mx = 0,
  mz = 0,
  stick = -1,
  look = -1,
  lx = 0,
  ly = 0,
  lastSave = 0
const down = new Set<string>()
const dist = (a: { x: number; z: number }) => hypot(x - a.x, z - a.z)
const direction = (a: { x: number; z: number }) => Math.atan2(a.x - x, z - a.z)
function message(s: string, d = 2) {
  $('#notice').textContent = s
  notice = t + d
}
function store() {
  if (!air && !climb && !swim && !grip && save.hp > 0 && slope(x, z) < 0.8) {
    save.x = x
    save.z = z
  }
  try {
    localStorage.setItem(saveKey, JSON.stringify(save))
  } catch {
    message('此浏览器无法保存进度')
  }
}
function ring(color: number, inner: number, outer: number) {
  const m = new T.Mesh(
    new T.RingGeometry(inner, outer, 48).rotateX(-PI / 2),
    new T.MeshBasicMaterial({
      color,
      side: T.DoubleSide,
      transparent: true,
      opacity: 0.73,
      depthTest: false,
      depthWrite: false,
    }),
  )
  scene.add(m)
  m.visible = false
  return m
}
function enemy(x: number, z: number, k: number, id: number) {
  const hp = [3, 5, 3, 48][k],
    model = monster(k),
    warning = ring(0xff4626, 0.94, 1)
  const e = {
    ...model,
    x,
    z,
    id,
    k,
    hp,
    total: hp,
    home: { x, z },
    cool: 1,
    wind: 0,
    hit: 0,
    warning,
    alive: !save.dead.includes(id),
    targetX: x,
    targetZ: z,
  }
  e.root.visible = e.sh.visible = e.alive
  e.root.position.set(x, ground(x, z), z)
  return e
}
const boss = enemy(22, -25, 3, 0),
  enemies = [boss]
const sites = [
  [2, 54],
  [14, 27],
  [-10, -69],
  [39, 4],
  [64, 55],
  [3, 119],
  [-45, 90],
  [93, 8],
  [-85, -144],
  [49, -106],
  [-123, 90],
  [180, -68],
  [-230, 107],
  [218, 205],
  [40, 291],
]
for (const [i, [a, b]] of sites.entries())
  enemies.push(enemy(a, b, i % 3, i + 1))
const items = [
  [2.79, 85.1, 0],
  [-2.8, 85.54, 1],
  [9, 45, 1],
  [-4, 33, 0],
  [89, 9, 0],
  [-69, -167, 0],
  [-13, -71, 0],
  [22, 144, 0],
  [-140, 10, 0],
  [6, -39, 1],
  [22, -17, 1],
  [121, -201, 0],
  [3, 75, 1],
  [7, 6, 1],
  [0, -9, 1],
]
for (let i = 0; i < 68; i++) {
  const a = rnd() * 660 - 330,
    b = rnd() * 660 - 330
  if (ground(a, b) > 1 && slope(a, b) < 0.6) items.push([a, b, i % 4 ? 1 : 0])
}
const pickups = items.map(([a, b, c], i) => {
  const o = loot(a, b, c)
  o.g.visible = !save.opened.includes(i)
  return o
})
const buckets = new Map<string, typeof obstacles>()
for (const o of obstacles)
  for (let i = -1; i <= 1; i++)
    for (let j = -1; j <= 1; j++) {
      const k = Math.floor(o.x / 12) + i + ',' + (Math.floor(o.z / 12) + j)
      if (!buckets.has(k)) buckets.set(k, [])
      buckets.get(k)!.push(o)
    }
function collide() {
  const cells = buckets.get(Math.floor(x / 12) + ',' + Math.floor(z / 12)) || []
  for (const o of cells) {
    const d = dist(o)
    if (d < o.r + 0.27 && y < ground(o.x, o.z) + o.h) {
      const a = direction(o)
      x = o.x - sin(a) * (o.r + 0.27)
      z = o.z + cos(a) * (o.r + 0.27)
    }
  }
  if (boss.alive && dist(boss) < 4.36 && y < boss.root.position.y + 7) {
    const a = direction(boss)
    x = boss.x - sin(a) * 4.36
    z = boss.z + cos(a) * 4.36
  }
}
let nearby = -1
function collect() {
  if (nearby < 0) return
  const o = pickups[nearby]
  o.g.visible = false
  save.opened.push(nearby)
  if (o.type) {
    save.food++
    message('获得风果 × 1')
  } else if (save.power < 4) {
    save.power++
    message('获得锐刃符石 · 攻击力 +1')
  } else {
    save.food += 3
    message('获得风果 × 3')
  }
  nearby = -1
  store()
}
function respawn() {
  x = start.x
  z = start.z
  y = ground(x, z)
  heading = face = vy = 0
  pitch = 0.197
  save.hp = 5
  energy = 100
  grip = swim = air = climb = glide = false
  inv = 2
  boss.hp = boss.total
  store()
}
function hurt(n: number, fall = false) {
  if (inv > 0 || roll > 0 || save.hp <= 0) return
  if (!fall && block && energy >= 16) {
    energy -= 16
    inv = 0.46
    message('格挡', 0.48)
    return
  }
  save.hp = max(0, save.hp - n)
  inv = 1.22
  grip = false
  $('#flash').style.opacity = '1'
  setTimeout(() => ($('#flash').style.opacity = '0'), 170)
  if (!save.hp) panel('death')
}
const draft = ring(0x80f5ff, 0.53, 1)
draft.material.opacity = 0.18
const projectiles: {
  m: T.Mesh
  v: T.Vector3
  life: number
  hostile: boolean
}[] = []
function fire(pos: T.Vector3, to: T.Vector3, hostile: boolean) {
  const m = part(
    scene,
    hostile ? 0x8b4838 : -0xffdd77,
    0,
    0,
    0,
    hostile ? 0.98 : 0.083,
    hostile ? 0.98 : 0.083,
    1.33,
    hostile ? shapes.rock : shapes.box,
  )
  m.position.copy(pos)
  m.lookAt(to)
  projectiles.push({
    m,
    v: to
      .sub(pos)
      .normalize()
      .multiplyScalar(hostile ? 16 : 57),
    life: 2,
    hostile,
  })
}
const slashArc = new T.Mesh(
  new T.RingGeometry(1.62, 1.79, 22, 0.32, 2.44).rotateX(-PI / 2),
  new T.MeshBasicMaterial({
    color: 0xfff1b2,
    transparent: true,
    side: T.DoubleSide,
    depthWrite: false,
  }),
)
scene.add(slashArc)
const sparks = Array.from({ length: 12 }, (_, i) =>
  part(
    scene,
    i % 3 ? -0xffc754 : -0xfffced,
    0,
    0,
    0,
    0.094,
    0.27,
    0.09,
    shapes.gem,
  ),
)
let impact = -1
const origin = new T.Vector3()
function hit(e: typeof boss, n: number) {
  impact = t
  origin.copy(e.root.position)
  origin.y += e === boss ? clamp(y - origin.y + 1.6, 2, 8) : 0.9
  if (e === boss) {
    origin.x -= sin(direction(e)) * 2.65
    origin.z += cos(direction(e)) * 2.65
  }
  const before = e.hp
  e.hit = 0.18
  e.hp -= n
  if (e === boss && before > 32 && e.hp <= 32)
    message('外甲已破 · 靠近跳跃攀爬', 2.4)
  if (e === boss && before >= 15 && e.hp < 15)
    message('巨兽狂暴 · 环形气流升起', 2.4)
  if (e.hp > 0) return
  e.alive = e.root.visible = e.sh.visible = e.warning.visible = false
  save.dead.push(e.id)
  save.food++
  store()
  if (e === boss) {
    if (grip) inv = 1.5
    grip = false
    message('岩脊巨兽已倒下 · 风境重归宁静', 5)
  } else message('魔物已清除 · 风果 +1', 1.4)
}
function strike() {
  if (roll > 0 || climb || swim || block || nextShot > t) return
  const candidates = enemies
    .filter(
      (e) =>
        e.alive &&
        dist(e) < (bow ? 86 : e.k === 3 ? 7.4 : 3.6) &&
        abs(y - e.root.position.y) < (bow ? 45 : e.k === 3 ? 12 : 3.7),
    )
    .sort((a, b) => dist(a) - dist(b))
  slash = 0.32
  nextShot = t + (bow ? 0.67 : 0.44)
  if (bow) {
    const aim = camera.getWorldDirection(new T.Vector3()),
      pos = new T.Vector3(x, y + 1.42, z)
    let target = pos.clone().addScaledVector(aim, 80),
      best = 0.83
    for (const e of candidates) {
      const point = e.root.position.clone()
      point.y += e.k === 3 ? 5.7 : 0.83
      const score = point.clone().sub(pos).normalize().dot(aim)
      if (score > best) {
        target = point
        best = score
      }
    }
    face = heading
    fire(pos, target, false)
  } else {
    if (air && !grip) {
      glide = false
      vy = -17
    }
    const e = candidates[0]
    if (e) {
      face = direction(e)
      const core = e === boss && y > e.root.position.y + 5
      hit(e, (core ? 5 : 1) * save.power + (air ? 2 : 0))
      if (core && e.alive) message('晶核重击', 0.42)
    }
  }
}
function jump() {
  if (grip || climb) {
    if (climb && energy > 18) {
      energy -= 18
      for (let i = 0; i < 36; i++) {
        const dx = sin(face) * 0.055,
          dz = -cos(face) * 0.055
        if (ground(x + dx, z + dz) - y > 3) break
        x += dx
        z += dz
      }
      y = max(y, ground(x, z)) + 0.24
    }
    grip = climb = false
    drop = 0.18
    air = true
    vy = 6
    return
  }
  if (swim || roll > 0) return
  if (air) {
    glide = !glide && energy > 2
    if (glide) vy = max(vy, -1)
    return
  }
  if (boss.alive && dist(boss) < 6.7 && energy > 10 && boss.hp <= 32) {
    grip = true
    gripSince = t
    message('攀上巨兽 · 攻击背部晶核')
    return
  }
  air = true
  vy = 8.4
}
function dodge() {
  if (climb || grip) {
    drop = 0.65
    grip = climb = false
    air = true
    vy = -2
    return
  }
  if (energy >= 12 && !swim && !air && roll <= 0) {
    roll = 0.36
    energy -= 12
    inv = 0.42
    slash = 0
  }
}
function action(id: string, on: boolean) {
  if (dialog.open) return
  if (id === 'attack') {
    attack = on
    if (on) strike()
  }
  if (id === 'block') block = on
  if (!on) return
  if (id === 'jumpBtn') jump()
  if (id === 'dodge') dodge()
  if (id === 'switch') {
    bow = !bow
    message(bow ? '长弓 · 自动辅助瞄准' : '单手剑', 1)
  }
  if (id === 'take') collect()
}
for (const [id, icon, label] of [
  ['jumpBtn', 'jump', '跳跃 / 展翼'],
  ['attack', 'blade', '攻击'],
  ['block', 'guard', '格挡'],
  ['dodge', 'dash', '闪避 / 松手'],
  ['switch', 'bow', '切换武器'],
  ['take', 'pickup', '拾取'],
]) {
  const b = document.createElement('button')
  b.id = id
  b.setAttribute('aria-label', label)
  b.innerHTML = '<svg><use href="#' + icon + '"/></svg>'
  $('#pad').append(b)
  b.onpointerdown = (e) => {
    b.setPointerCapture(e.pointerId)
    b.classList.add('down')
    action(id, true)
  }
  b.onlostpointercapture = () => {
    b.classList.remove('down')
    action(id, false)
  }
}
const keys: Record<string, string> = {
  Space: 'jumpBtn',
  KeyJ: 'attack',
  KeyK: 'block',
  ShiftLeft: 'dodge',
  KeyQ: 'switch',
  KeyE: 'take',
}
addEventListener('keydown', (e) => {
  if (dialog.open || e.repeat) return
  down.add(e.code)
  if (keys[e.code]) {
    e.preventDefault()
    action(keys[e.code], true)
  }
  if (e.code === 'KeyM') panel('map')
  if (e.code === 'KeyB') panel('bag')
  if (e.code === 'Escape') panel('pause')
})
addEventListener('keyup', (e) => {
  down.delete(e.code)
  action(keys[e.code], false)
})
const stickEl = $('#stick')
function move(e: PointerEvent) {
  if (e.pointerId === stick) {
    const b = stickEl.getBoundingClientRect(),
      a = e.clientX - b.left - b.width / 2,
      c = e.clientY - b.top - b.height / 2,
      l = max(b.width * 0.31, hypot(a, c))
    mx = a / l
    mz = -c / l
    $('#stick i').style.transform =
      'translate(' + mx * b.width * 0.29 + 'px,' + -mz * b.width * 0.29 + 'px)'
  } else if (e.pointerId === look) {
    heading += (e.clientX - lx) * 0.006
    pitch = clamp(pitch + (e.clientY - ly) * 0.004, -0.46, 1.21)
    lx = e.clientX
    ly = e.clientY
  }
}
function release(e: PointerEvent) {
  if (e.pointerId === stick) {
    stick = -1
    mx = mz = 0
    $('#stick i').style.transform = ''
  }
  if (e.pointerId === look) look = -1
}
for (const el of [stickEl, screen]) {
  el.onpointerdown = (e) => {
    el.setPointerCapture(e.pointerId)
    if (
      el === stickEl ||
      (e.pointerType === 'touch' &&
        e.clientX < innerWidth * 0.39 &&
        e.clientY > innerHeight * 0.48 &&
        stick < 0)
    ) {
      stick = e.pointerId
      move(e)
    } else {
      look = e.pointerId
      lx = e.clientX
      ly = e.clientY
    }
  }
  el.onpointermove = move
  el.onlostpointercapture = release
}
screen.onwheel = (e) => (zoom = clamp(zoom + e.deltaY * 0.006, 4, 11))
document.oncontextmenu = (e) => e.preventDefault()
function simulate(dt: number) {
  const key = (a: string) => Number(down.has(a))
  heading += dt * 2.1 * (key('ArrowRight') - key('ArrowLeft'))
  pitch = clamp(pitch + dt * (key('ArrowDown') - key('ArrowUp')), -0.46, 1.21)
  const a = mx + key('KeyD') - key('KeyA'),
    b = mz + key('KeyW') - key('KeyS'),
    mag = min(1, hypot(a, b))
  const dir = heading + Math.atan2(a, b)
  if (mag > 0.05 && slash <= 0 && roll <= 0) face = dir
  if (bow || block) face = heading
  roll -= dt
  inv -= dt
  slash -= dt
  drop -= dt
  if (attack) strike()
  if (grip) {
    y = min(boss.root.position.y + 8.4, y + dt * 4.3)
    face = direction(boss)
    const r = clamp(5.2 - (y - boss.root.position.y) * 0.32, 2.6, 5)
    x = boss.x - sin(face) * r
    z = boss.z + cos(face) * r
    energy -= dt * 14
    if (energy <= 0 || !boss.alive) {
      grip = false
      air = true
    }
  } else {
    const speed =
      roll > 0 ? 14 : glide ? 13.5 : mag * (swim ? 3.9 : block ? 3 : 7.7)
    const angle = roll > 0 ? face : glide && mag < 0.05 ? heading : dir
    let dx = sin(angle) * speed * dt,
      dz = -cos(angle) * speed * dt
    const h = ground(x, z),
      rise = ground(x + dx, z + dz) - h
    const steep = rise > hypot(dx, dz) * 1.04 && y < h + 0.22
    climb =
      (steep || (climb && mag < 0.05 && slope(x, z) > 1.04)) &&
      energy > 0 &&
      drop <= 0 &&
      vy <= 0 &&
      roll <= 0
    if (climb) {
      const factor = min(1, (dt * 3.9) / max(0.001, rise))
      dx *= factor
      dz *= factor
      energy -= dt * (mag < 0.05 ? 1.5 : 10)
      glide = air = false
      vy = 0
    } else if (steep && vy <= 0) {
      dx = dz = 0
    }
    if (!climb && vy <= 0 && (energy <= 0 || drop > 0) && slope(x, z) > 1.04) {
      const gx = ground(x + 1, z) - ground(x - 1, z),
        gz = ground(x, z + 1) - ground(x, z - 1)
      dx = -gx * dt
      dz = -gz * dt
    }
    x = clamp(x + dx, -397, 397)
    z = clamp(z + dz, -397, 397)
    collide()
    const floor = ground(x, z)
    swim = floor < -0.72 && y <= -0.55
    if (swim) {
      y = -0.61
      vy = 0
      air = glide = false
      energy -= dt * 6
      if (energy <= 0) {
        hurt(5, true)
        energy = 0
      }
    } else if (climb) y = floor
    else {
      if (glide) {
        energy -= dt * 5
        vy = max(-1.52, vy - dt * 14)
        if (boss.alive && boss.hp < 15 && dist(boss) > 7 && dist(boss) < 16)
          vy = min(8, vy + dt * 27)
        if (energy <= 0) glide = false
      } else vy -= dt * 22
      y += vy * dt
      if (
        y <= floor ||
        (!air && vy <= 0 && y - floor < hypot(dx, dz) * 1.08 + 0.0001)
      ) {
        if (vy < -18) hurt(min(5, Math.floor((-vy - 13) / 4)), true)
        y = floor
        vy = 0
        air = glide = false
        if (roll <= 0 && !block && (!steep || energy > 0) && slope(x, z) < 1.05)
          energy += dt * 20
      } else air = true
    }
    if (speed > 0.1) walk += dt * (climb ? 7 : 11)
  }
  energy = clamp(energy, 0, 100)
  for (const e of enemies) {
    if (!e.alive) continue
    const isBoss = e === boss,
      d = dist(e),
      floor = ground(e.x, e.z)
    e.hit -= dt
    if (d > (isBoss ? 290 : 66)) {
      e.root.visible = e.sh.visible = e.warning.visible = false
      continue
    }
    e.root.visible = e.sh.visible = true
    e.root.rotation.y = -direction(e) + (isBoss && grip ? PI : 0)
    const active = d < (isBoss ? 34 : 14) && abs(y - floor) < 16
    if (active && e.wind <= 0) {
      e.cool -= dt
      if (e.cool <= 0 && d < (isBoss ? 30 : e.k === 2 ? 14 : 2.5)) {
        e.wind = isBoss ? 1.35 : 0.62
        e.targetX = x
        e.targetZ = z
      } else if (
        !isBoss &&
        d > 1.64 &&
        e.k !== 2 &&
        hypot(x - e.home.x, z - e.home.z) < 21
      ) {
        const speed = dt * (e.k === 1 ? 4.2 : 2.55)
        e.x -= sin(direction(e)) * speed
        e.z += cos(direction(e)) * speed
      }
    }
    e.root.position.set(
      e.x,
      floor + (e.k === 2 ? 1.8 + 0.4 * sin(t * 3) : 0),
      e.z,
    )
    e.sh.position.set(e.x, floor + 0.12, e.z)
    e.body.scale.setScalar(e.hit > 0 ? 1.09 : 1)
    e.body.position.y = sin(t * (isBoss ? 2 : 5)) * 0.1
    const ranged =
      e.k === 2 || (isBoss && hypot(e.targetX - e.x, e.targetZ - e.z) > 10)
    if (e.wind > 0) {
      e.wind -= dt
      if (!ranged) {
        e.warning.visible = true
        e.warning.position.set(e.x, floor + 0.25, e.z)
        e.warning.scale.setScalar(isBoss ? 10 : 2.9)
      }
      if (e.wind <= 0) {
        e.warning.visible = false
        if (ranged)
          fire(
            e.root.position.clone().add(new T.Vector3(0, isBoss ? 7 : 1, 0)),
            new T.Vector3(e.targetX, y + 0.9, e.targetZ),
            true,
          )
        else if (grip && isBoss) {
          if (t - gripSince > 2.3) {
            grip = false
            air = true
            vy = 5
            message('巨兽甩动 · 展翼缓降', 1)
          }
        } else if (d < (isBoss ? 10 : 2.9) && y - floor < 1.25)
          hurt(isBoss ? 2 : 1)
        e.cool = isBoss ? (e.hp < 15 ? 0.65 : 1.55) : 1.44
      }
    }
    for (const [j, l] of e.limbs.entries()) {
      if (isBoss) l.rotation.x = -(e.wind > 0 ? 2.32 : active ? 0.39 : 0.07)
      else l.rotation.z = (j ? 1 : -1) * sin(9 * t) * 0.66
    }
  }
  draft.visible = boss.alive && boss.hp < 15
  if (draft.visible) {
    draft.position.copy(boss.root.position)
    draft.position.y += 0.3
    draft.scale.setScalar(14 + sin(4 * t))
  }
  for (let i = projectiles.length - 1; i >= 0; i--) {
    const p = projectiles[i],
      v = p.m.position
    v.addScaledVector(p.v, dt)
    p.life -= dt
    if (p.hostile) {
      if (hypot(v.x - x, v.y - y - 1, v.z - z) < 1.31) {
        hurt(1)
        p.life = 0
      }
    } else
      for (const e of enemies) {
        if (
          e.alive &&
          hypot(
            v.x - e.x,
            v.y - e.root.position.y - (e.k === 3 ? 5.7 : 0.83),
            v.z - e.z,
          ) < (e.k === 3 ? 3.7 : 1.16)
        ) {
          hit(e, save.power)
          p.life = 0
          break
        }
      }
    if (p.life <= 0 || v.y < ground(v.x, v.z)) {
      p.m.removeFromParent()
      projectiles.splice(i, 1)
    }
  }
  nearby = -1
  for (const [i, o] of pickups.entries()) {
    if (save.opened.includes(i)) continue
    o.g.visible = dist(o) < 85
    o.spark.position.y = 1.38 + 0.21 * sin(t * 3 + i)
    if (dist(o) < 2.35 && abs(y - o.g.position.y) < 2.5) nearby = i
  }
  animate(mag)
}
function animate(mag: number) {
  const age = t - impact
  for (const [i, o] of sparks.entries()) {
    o.visible = age < 0.32
    if (o.visible) {
      const r = age * (3 + (i % 4))
      o.position.copy(origin)
      o.position.x += sin(i * 2.4) * r
      o.position.z += cos(i * 2.4) * r
      o.position.y += age * (i * 0.75 - 2) - age * age * 8
      o.rotation.z = i * 2.4
      o.scale.set(0.12, 0.43, 0.12).multiplyScalar(1 - age / 0.32)
    }
  }
  slashArc.visible = slash > 0 && !bow
  if (slashArc.visible) {
    slashArc.position.set(x, y + 1.12, z)
    slashArc.rotation.set(-0.24, -face + (slash - 0.16) * 6, 0.22, 'YXZ')
    slashArc.material.opacity = sin((slash / 0.32) * PI) * 0.85
  }
  const { root, body, legs, arms, wings, cape, shield, sword, sh } = player
  root.position.set(x, y, z)
  root.rotation.y = PI - face
  const moving = grip || climb,
    step = sin(grip ? t * 8 : walk) * (moving ? 1 : mag)
  body.position.y =
    roll > 0
      ? 0.82 - 0.82 * cos((roll / 0.36) * 2 * PI)
      : 0.04 * abs(step) + 0.02 * sin(t * 3)
  body.rotation.x =
    roll > 0 ? (-roll / 0.36) * 2 * PI : swim ? 1.07 : glide ? 0.31 : 0
  body.rotation.y = slash > 0 && !bow ? sin((slash / 0.32) * PI) * 1.38 : 0
  for (let i = 0; i < 2; i++) {
    const s = i === 0 ? 1 : -1
    legs[i].rotation.x = air ? 0.37 * s + 0.21 : step * 0.76 * s
    arms[i].rotation.x = glide
      ? -2.83
      : moving
        ? -2.25 - step * 0.56 * s
        : bow
          ? -1.45
          : block
            ? -1.21
            : slash > 0 && i === 0
              ? -slash * 5
              : step * 0.64 * s
    arms[i].rotation.z = glide ? -0.46 * s : -0.084 * s
  }
  cape.rotation.x = 0.29 + mag * 0.52 + 0.14 * sin(t * 5) + (glide ? 0.76 : 0)
  shield.visible = sword.visible = !bow && !climb && !glide && !swim
  player.bow.visible = bow && !glide && !moving
  wings.visible = glide
  sh.visible = !swim
  sh.position.set(x, ground(x, z) + 0.085, z)
  const combat = boss.alive && dist(boss) < 19
  const focus = y + (glide ? 1.82 : combat && !grip ? 3.25 : 1.41)
  const length = zoom * (glide ? 1.39 : combat && !grip ? 1.96 : 1)
  // Orbit independently from the movement heading when a rock face blocks the boom.
  const clear = (a: number, p: number) => {
    for (let i = 0.55; i < length; i += 0.44) {
      if (
        ground(x - sin(a) * cos(p) * i, z + cos(a) * cos(p) * i) >
        focus + sin(p) * i - 0.32
      )
        return i
    }
    return length
  }
  let yaw = heading,
    tilt = pitch,
    reach = clear(yaw, tilt)
  if (reach < 3.3 || (climbView && reach < 4.3)) {
    const gx = ground(x + 1, z) - ground(x - 1, z),
      gz = ground(x, z + 1) - ground(x, z - 1)
    const uphill = Math.atan2(gx, -gz)
    yaw = uphill
    tilt = clamp(pitch, -0.1, 0.7)
    reach = clear(yaw, tilt)
    climbView = 1
  } else climbView = 0
  while (reach < 3.3 && tilt < 1.49) {
    tilt += 0.11
    reach = clear(yaw, tilt)
  }
  camera.position.set(
    x - sin(yaw) * cos(tilt) * reach,
    focus + sin(tilt) * reach,
    z + cos(yaw) * cos(tilt) * reach,
  )
  camera.lookAt(x, focus, z)
  for (const item of pickups) {
    if (!item.g.visible) continue
    const dx = item.x - x,
      dz = item.z - z
    const behind = dz * cos(yaw) - dx * sin(yaw)
    if (
      behind > 0.4 &&
      behind < reach &&
      abs(dx * cos(yaw) + dz * sin(yaw)) < 1.15
    )
      item.g.visible = false
  }
  animateWorld(t, x, z)
}
const map = $<HTMLCanvasElement>('#map canvas'),
  atlas = document.createElement('canvas')
atlas.width = atlas.height = 800
const ctx = atlas.getContext('2d')!
for (let u = 0; u < 800; u += 3)
  for (let v = 0; v < 800; v += 3) {
    const a = u - 400,
      b = v - 400,
      h = ground(a, b)
    ctx.fillStyle =
      h < 0 ? '#4ba6b4' : '#' + landColor(a, b, h, slope(a, b)).toString(16)
    ctx.fillRect(u, v, 3, 3)
    ctx.fillStyle =
      'rgba(41,58,47,' + (h < 0 ? 0.12 : 0.15 + 0.24 * (1 - sin(h * 0.5))) + ')'
    ctx.fillRect(u, v, 3, 3)
  }
function drawMap(el: HTMLCanvasElement, full = false) {
  const c = el.getContext('2d')!,
    r = el.width / 2,
    s = full ? 1 : r / 104
  c.save()
  c.fillStyle = '#384f50'
  c.fillRect(0, 0, r * 2, r * 2)
  c.translate(r, r)
  c.scale(s, s)
  if (!full) {
    c.rotate(-heading)
    c.translate(-x, -z)
  }
  c.drawImage(atlas, -400, -400)
  function marker(a: number, b: number, color: string, size: number) {
    c.save()
    c.translate(a, b)
    c.rotate(PI / 4)
    c.fillStyle = color
    c.strokeStyle = 'ivory'
    c.lineWidth = 2
    c.fillRect(-size, -size, size * 2, size * 2)
    c.strokeRect(-size, -size, size * 2, size * 2)
    c.restore()
  }
  for (const [i, o] of pickups.entries())
    if (!save.opened.includes(i) && !o.type)
      marker(o.x, o.z, '#ffc44a', full ? 5 : 3.2)
  for (const e of enemies)
    if (e.alive && e !== boss) marker(e.x, e.z, '#b63021', full ? 4 : 2.1)
  if (full || dist(boss) < 91) {
    if (boss.alive) marker(boss.x, boss.z, '#ef3922', 9)
  } else if (boss.alive)
    marker(
      x + ((boss.x - x) * 86) / dist(boss),
      z + ((boss.z - z) * 86) / dist(boss),
      '#ef3922',
      6,
    )
  c.translate(x, z)
  c.rotate(heading)
  c.fillStyle = '#fffbe2'
  c.strokeStyle = '#283737'
  c.lineWidth = 2
  c.beginPath()
  c.moveTo(0, -14)
  c.lineTo(10, 11)
  c.lineTo(0, 6)
  c.lineTo(-10, 11)
  c.closePath()
  c.fill()
  c.stroke()
  c.restore()
  if (!full) {
    c.save()
    c.translate(r, r)
    c.rotate(-heading)
    c.translate(0, -125)
    c.rotate(heading)
    c.font = 'bold 29px Georgia'
    c.textAlign = 'center'
    c.fillStyle = 'white'
    c.shadowBlur = 5
    c.shadowColor = 'black'
    c.fillText('N', 0, 11)
    c.restore()
  }
}
function panel(mode: string) {
  attack = block = false
  mx = mz = 0
  down.clear()
  const content = $('#content'),
    footer = $('footer')
  content.innerHTML = ''
  footer.innerHTML = ''
  const button = (name: string, fn: () => void) => {
    const b = document.createElement('button')
    b.textContent = name
    b.onclick = fn
    footer.append(b)
  }
  const close = () => dialog.close()
  $('h2').textContent = (
    {
      bag: '行囊',
      pause: '风境 · WILDS',
      map: '风境全图',
      death: '旅途暂歇',
    } as Record<string, string>
  )[mode]
  if (mode === 'bag') {
    content.innerHTML =
      '单手剑 · 木盾 · 长弓<br>攻击力 ' +
      save.power +
      '　 风果 ' +
      save.food +
      '　 已击败 ' +
      save.dead.length +
      '<br>靠近宝箱，点 ＋ 获取装备强化'
    if (save.food > 0 && save.hp < 5)
      button('吃风果 +2 ♥', () => {
        save.food--
        save.hp = min(5, save.hp + 2)
        store()
        close()
      })
  } else if (mode === 'map') {
    const a = document.createElement('canvas')
    a.width = a.height = 800
    content.append(a)
    drawMap(a, true)
    content.append('金色为宝箱 · 红色为敌人 · 大红菱形为巨兽')
  } else if (mode === 'death') {
    content.innerHTML = '风会带你回到初始高地'
    button('返回高地', () => {
      respawn()
      close()
    })
  } else {
    content.innerHTML =
      '左侧摇杆移动，右侧拖动转向。迎着陡坡移动可攀岩。<br>跳起后再跳展翼，靠近巨兽跳上背部攻击。<br>按住盾牌格挡，双箭头闪避，点弓剑切换武器。<br>电脑用 WASD 移动，空格跳跃，J 攻击，K 防御<br>Shift 闪避，Q 换武器，E 拾取，B 背包，M 地图'
    button('返回高地', () => {
      respawn()
      close()
    })
  }
  if (mode !== 'death') button('继续旅程', close)
  if (!dialog.open) dialog.showModal()
}
dialog.oncancel = (e) => {
  if (!save.hp) e.preventDefault()
}
screen.addEventListener('webglcontextlost', (e) => {
  e.preventDefault()
  store()
  message('图形恢复中…', 60)
})
screen.addEventListener('webglcontextrestored', () => {
  renderer.shadowMap.needsUpdate = true
  message('已恢复')
})
$('#map').onclick = () => panel('map')
$('#bagBtn').onclick = () => panel('bag')
$('#pause').onclick = () => panel('pause')
document.onvisibilitychange = () => {
  if (document.hidden) {
    store()
    if (!dialog.open) panel('pause')
  }
}
addEventListener('pagehide', store)
let lastHp = -1,
  region = '',
  uiTime = -1
function ePhase() {
  return (
    '岩脊巨兽 · ' + (boss.hp > 32 ? '岩甲' : boss.hp >= 15 ? '破甲' : '狂暴')
  )
}
function hud() {
  if (lastHp !== save.hp) {
    $('#hearts').innerHTML = Array.from(
      { length: 5 },
      (_, i) =>
        '<svg viewBox="0 0 28 26"><path ' +
        (i >= save.hp ? 'fill="#27343f88"' : '') +
        ' d="M14 24 4 14C-5 4 7-3 14 5 21-3 33 4 24 14Z"/></svg>',
    ).join('')
    lastHp = save.hp
  }
  $('#stamina i').style.width = energy + '%'
  $('#stamina i').style.backgroundColor = energy < 22 ? '#ff8753' : ''
  $('#take').hidden = nearby < 0
  $('#aim').hidden = !bow
  const icon = (id: string, name: string) =>
    $('#' + id + ' use').setAttribute('href', '#' + name)
  icon('attack', bow ? 'bow' : 'blade')
  icon('switch', bow ? 'blade' : 'bow')
  icon('jumpBtn', air ? 'wing' : 'jump')
  const target = enemies
    .filter((e) => e.alive && dist(e) < (e === boss ? 43 : 12))
    .sort((a, b) => dist(a) - dist(b))[0]
  $('#place').hidden = !!target
  $('#enemy').hidden = !target
  if (target) {
    $('#enemy span').textContent =
      ['青团兽', '赤牙兽', '暮翼兽', ePhase()][target.k] +
      (target.wind > 0 ? ' · 危险' : '')
    $('#enemy i').style.width = (target.hp / target.total) * 100 + '%'
  }
  const [name, en] =
    y > 67
      ? ['霜冠山巅', 'FROST PEAK']
      : z < -150
        ? ['赤沙峡谷', 'SUNDERED PASS']
        : x < -30 && z < 80
          ? ['镜湖湿地', 'MIRROR LAKE']
          : z > 79 && abs(x) < 60
            ? ['风起高地', 'WINDRISE HEIGHTS']
            : x > 65
              ? ['琥珀山林', 'AMBER WOODS']
              : ['长风草原', 'GALE MEADOWS']
  if (name !== region) {
    $('#place span').textContent = region = name
    $('#place small').textContent = en
  }
  $('#quest span').textContent = boss.alive
    ? '讨伐岩脊巨兽　' + Math.round(dist(boss)) + ' m'
    : '巨兽已击败 · 自由探索'
  if (t > notice) $('#notice').textContent = ''
  $('#hint').textContent =
    nearby >= 0
      ? '＋ 拾取' + (pickups[nearby].type ? '风果' : '宝箱')
      : grip
        ? '攻击晶核 · 闪避松手'
        : climb
          ? '攀爬中 · 闪避松手'
          : swim
            ? '游泳中'
            : glide
              ? '再次跳跃收翼'
              : air
                ? '再跳一次展开风翼'
                : dist(boss) < 6.7 && boss.alive
                  ? boss.hp <= 32
                    ? '跳跃攀上巨兽'
                    : '击碎外甲 · 解锁攀爬'
                  : t < 15 && dist(start) < 13
                    ? '向前跃下 · 再跳一次展开风翼'
                    : ''
  drawMap(map)
}
let last = 0,
  frames = 0,
  windowStart = 0
function frame(now: number) {
  requestAnimationFrame(frame)
  if (now - last < 14) return
  let dt = min(0.083, (now - last) / 1000)
  last = now
  if (dialog.open) return
  t += dt
  while (dt > 0 && !dialog.open) {
    const sub = min(dt, 1 / 60)
    simulate(sub)
    dt -= sub
  }
  if (dialog.open || t - uiTime > 0.09) {
    hud()
    uiTime = t
  }
  if (t - lastSave > 4) {
    store()
    lastSave = t
  }
  if (updateSun(x, z)) renderer.shadowMap.needsUpdate = true
  renderer.render(scene, camera)
  frames++
  if (t - windowStart > 3) {
    const fps = frames / (t - windowStart),
      next = clamp(
        resolution + (fps < 29 ? -0.13 : fps > 54 ? 0.05 : 0),
        0.6,
        1,
      )
    if (next !== resolution) {
      resolution = next
      resize()
    }
    windowStart = t
    frames = 0
  }
}
requestAnimationFrame(frame)
