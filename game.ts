import { startOffline, offlinePanel } from './offline'
import { stage, failBoot, safeMode } from './boot'
import { arsenal, weapons } from './weapons'
import { grove } from './harvest'
import { fireField } from './brush'
import { pony, pasture } from './horse'
import { pier, wildlife } from './wildlife'
import { cargo } from './cargo'
import { slipstream } from './slipstream'
import { camp, makeCamp, lamps } from './camp'
import { rangeStart, shootingRange } from './range'
import { outfits, tailor } from './colors'
import {
  marks,
  launch as shrineGate,
  courtyard,
  shrine,
  featherRun,
} from './highland'
import { shade, skyLight } from './studio/light'
import { skyState } from './landscape'
import { photoMode } from './photo'
import { terrainTextures } from './textures'
import { kinetics } from './motion'
import { course, launchHeight } from './course'
import { weather, forecast, climate } from './weather'
import { windTowers } from './beacons'
import { arrow, launch, gravity, drag, lineClear } from './archery'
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
  localShade,
  buildWorld,
  worldDetail,
  sun,
  animateWorld,
  landColor,
  part,
  shapes,
} from './art'
import { monster, loot } from './actors'
import { combatants, fighter, moves, phase, Blade } from './fighter'
import { sound, unlock, toggle, muted } from './fx'
const $ = <E extends HTMLElement = HTMLElement>(q: string) =>
  document.querySelector<E>(q)!
const screen = $<HTMLCanvasElement>('#screen'),
  dialog = $<HTMLDialogElement>('dialog')
if (
  !screen.getContext('webgl2', {
    antialias: !safeMode,
    alpha: false,
    powerPreference: 'high-performance',
  })
) {
  failBoot('WebGL 2 不可用，请关闭其他图形页面后重试')
  throw new Error('WebGL 2 unavailable')
}
const renderer = new T.WebGLRenderer({
  canvas: screen,
  antialias: !safeMode,
  alpha: false,
  powerPreference: 'high-performance',
})
stage('graphics')
const textures = terrainTextures(renderer)
renderer.shadowMap.enabled = true
renderer.shadowMap.autoUpdate = false
renderer.shadowMap.type = T.PCFShadowMap
let battery = false
let resolution = 1,
  quality = 1,
  lastRate = 0
try {
  battery = localStorage.getItem('wilds.battery') === '1'
  const preset = localStorage.getItem('wilds.graphics')
  if (preset && /^[012]$/.test(preset)) quality = Number(preset)
} catch {}
if (safeMode) quality = 0
let detail = quality
const profiles = ['流畅', '均衡', '高清']
function resize() {
  const w = innerWidth,
    h = innerHeight
  renderer.setPixelRatio(
    min(
      devicePixelRatio,
      [1.36, 1.88, 2.45][quality],
      Math.sqrt([830000, 1650000, 2350000][quality] / w / h),
    ) * resolution,
  )
  renderer.setSize(w, h, false)
  camera.aspect = w / h
  camera.fov = w < h ? 74 : 56
  camera.updateProjectionMatrix()
}
resize()
addEventListener('resize', resize)
buildWorld()
worldDetail(quality)
stage('world')
const [[knight, rogue, lan], textureMode] = await Promise.all([
  combatants,
  textures,
]).catch((err) => {
  failBoot(err instanceof Error ? err.message : '资源加载失败')
  throw err
})
const player = fighter(knight, knight.animations, lan.scene),
  rival = fighter(rogue, knight.animations, null),
  blade = new Blade(),
  saveKey = 'windRealm-v050'
if (lan.scene.userData.studio) shade(player.root, lan.scene)
const streams = slipstream(player.gear!.wings)
let gustUntil = -1,
  gustReady = -1
const photo = photoMode(
  dialog,
  renderer,
  scene,
  camera,
  player.root,
  player.obj('head'),
  () => skyLight(camera, skyState.value),
)
const save = {
  x: start.x,
  z: start.z,
  hp: 5,
  food: 2,
  opened: [] as number[],
  dead: [] as number[],
  ore: 0,
  meals: 0,
  shieldLv: 0,
  bowLv: 0,
  clock: 300,
  lights: [] as number[],
  contract: 0,
  rangeBest: 0,
  weapon: 0,
  harvested: [] as number[],
  crates: [] as number[],
  broth: 0,
  roast: 0,
  tonic: 0,
  buff: 0,
  remaining: 0,
  tamed: false,
  meat: 0,
  fish: 0,
  timber: 0,
  outfit: 0,
  bestFlight: 0,
  seals: [] as number[],
  feathers: 0,
  power: 1,
  towers: [] as number[],
}
for (const key of [saveKey, 'windRealm-v042', 'windRealm-v03']) {
  try {
    const data = JSON.parse(localStorage.getItem(key) || 'null')
    if (!data || !Number.isFinite(data.x) || !Number.isFinite(data.z)) continue
    if (
      ['opened', 'dead'].some(
        (k) => data[k] !== undefined && !Array.isArray(data[k]),
      )
    )
      continue
    Object.assign(save, data)
    if (key !== saveKey) localStorage.setItem(saveKey, JSON.stringify(save))
    break
  } catch {
    continue
  }
}
if (save.hp <= 0) {
  save.x = start.x
  save.z = start.z
  save.hp = 5
}
for (const key of ['ore', 'meals', 'shieldLv', 'bowLv'] as const) {
  if (!Number.isSafeInteger(save[key]) || save[key] < 0) save[key] = 0
}
save.bowLv = min(2, save.bowLv)
save.shieldLv = min(2, save.shieldLv)
if (!Number.isFinite(save.clock) || save.clock < 0) save.clock = 300
if (!Number.isFinite(save.bestFlight) || save.bestFlight < 0)
  save.bestFlight = 0
save.seals = marks
  .filter((o) => Array.isArray(save.seals) && save.seals.includes(o.id))
  .map((o) => o.id)
if (!Number.isInteger(save.feathers) || save.feathers < 0 || save.feathers > 9)
  save.feathers = 0
const updateShrine = shrine(),
  feather = featherRun()
const updateCamp = makeCamp()
if (![0, 1, 2].includes(save.contract)) save.contract = 0
save.lights = lamps
  .filter((o) => Array.isArray(save.lights) && save.lights.includes(o.id))
  .map((o) => o.id)
if (!Array.isArray(save.crates)) save.crates = []
if (!Number.isSafeInteger(save.timber) || save.timber < 0) save.timber = 0
const resources = grove()
if (!Array.isArray(save.harvested)) save.harvested = []
function resource() {
  return resources.find(
    (o) =>
      o.health > 0 &&
      !save.harvested.includes(o.id) &&
      dist(o) < 2.65 &&
      abs(y - o.y) < 2,
  )
}
const horse = pony()
let mounted = false,
  seat = 0
save.tamed = save.tamed === true
function canRide() {
  return (
    !air && !climb && !swim && !grip && slash <= 0 && roll <= 0 && !range.active
  )
}
function nearPony() {
  return (
    canRide() &&
    dist(horse.root.position) < 3.1 &&
    abs(y - horse.root.position.y) < 1.9
  )
}
function dismount() {
  if (!mounted) return
  mounted = false
  sprinting = false
  pace = 0
  horse.root.position.x += cos(face) * 1.2
  horse.root.position.z += sin(face) * 1.2
  horse.root.position.y = ground(horse.root.position.x, horse.root.position.z)
}
const wild = wildlife()
let biting = false
for (const key of ['meat', 'fish', 'broth', 'roast', 'tonic', 'buff'] as const)
  if (!Number.isSafeInteger(save[key]) || save[key] < 0) save[key] = 0
if (
  !Number.isFinite(save.remaining) ||
  save.remaining < 0 ||
  save.remaining > 120 ||
  save.buff > 3
)
  save.remaining = 0
const effects = ['无', '御寒', '强攻', '耐热']
function bonus(id: number) {
  return save.remaining > 0 && save.buff === id
}
function fishing() {
  return !air && !climb && !swim && wild.nearest(x, z)
}
const field = fireField()
const boxes = cargo()
const range = shootingRange()
if (!Number.isSafeInteger(save.rangeBest) || save.rangeBest < 0)
  save.rangeBest = 0
const dress = tailor(player.body, lan.scene)
if (!Number.isInteger(save.outfit) || !outfits[save.outfit]) save.outfit = 0
dress(save.outfit)
const equip = arsenal(player.root, player.sword)
if (!Number.isInteger(save.weapon) || !weapons[save.weapon]) save.weapon = 0
equip(save.weapon)
const towers = windTowers()
save.towers = towers
  .filter((o) => Array.isArray(save.towers) && save.towers.includes(o.id))
  .map((o) => o.id)
let tracking = -1
const moveBody = kinetics(player.obj, player.body)
const idleZ = player.sword.rotation.z
let x = save.x,
  z = save.z,
  y = ground(x, z),
  vy = 0,
  heading = 0,
  pitch = 0.135,
  face = 0,
  zoom = 4.86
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
let combatUntil = 0,
  pace = 0,
  sprinting = false,
  aimBlend = 0,
  assist = 2
let bowReady = 0,
  sprintSpent = false
let pending = -1,
  drawStart = 0,
  released = -2
try {
  const mode = localStorage.getItem('wilds.aim')
  if (mode !== null && /^[012]$/.test(mode)) assist = Number(mode)
} catch {}
const sight = $('#aim')
const assistNames = ['关闭', '轻度', '标准']
const aimPoint = new T.Vector3(),
  aimDirection = new T.Vector3(),
  eye = new T.Vector3(),
  center = new T.Vector3()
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
  const hp = [3, 5, 3, 48, 28][k],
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
    stun: 0.24,
    poise: 0,
    broken: 0,
    push: 0,
    death: 0,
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
const trainer = enemy(0, 39, 1, 99)
trainer.root.removeFromParent()
trainer.sh.removeFromParent()
Object.assign(trainer, {
  root: rival.root,
  body: rival.body,
  sh: rival.sh,
  total: 14,
  hp: 14,
  alive: true,
})
enemies.push(trainer)
const sentinel = enemy(142, 32, 4, 100)
enemies.push(sentinel)
const approach = { x: 142, z: 44, y: ground(142, 44), name: '北坡哨塔' }
let storm = false,
  stormX = 0,
  stormZ = 0
function sentinelTick(dt: number) {
  const e = sentinel,
    d = dist(e),
    floor = ground(e.x, e.z)
  e.root.visible = e.sh.visible = d < 88
  if (!e.root.visible) {
    e.wind = 0
    e.warning.visible = false
    return
  }
  e.root.rotation.y = -direction(e)
  e.sh.position.set(e.x, floor + 0.09, e.z)
  e.hit = max(0, e.hit - dt)
  e.body.position.y = 0.12 * sin(3 * t)
  e.body.rotation.x = -e.hit * 0.36
  for (const [i, arm] of e.limbs.entries())
    arm.rotation.z = (i ? 1 : -1) * (0.25 * sin(t * 3) + min(1, e.wind) * 0.95)
  if (d > 23 || abs(y - floor) > 12) {
    e.wind = 0
    e.warning.visible = false
    e.cool = 1
    if (d > 36) e.hp = e.total
    return
  }
  const fierce = e.hp <= 14
  if (e.wind <= 0) {
    e.cool -= dt
    if (e.cool > 0) return
    storm = d > 4.4
    stormX = storm ? x : e.x
    stormZ = storm ? z : e.z
    e.wind = storm ? (fierce ? 0.82 : 1.2) : fierce ? 0.57 : 0.86
  }
  const radius = storm ? (fierce ? 3.6 : 2.85) : 4.6
  e.wind -= dt
  e.warning.visible = true
  e.warning.position.set(stormX, ground(stormX, stormZ) + 0.24, stormZ)
  e.warning.scale.setScalar(radius)
  e.warning.material.color.set(
    e.wind < 0.24 ? 0xffdf62 : storm ? 0x6a49ff : 0xff612f,
  )
  if (e.wind <= 0) {
    e.warning.visible = false
    sound('rock', true)
    if (hypot(x - stormX, z - stormZ) < radius && y < ground(x, z) + 1.35)
      hurt(fierce ? 2 : 1)
    e.cool = fierce ? 0.82 : 1.32
  }
}
let locked: typeof boss | undefined
const mark = $('#lockMark'),
  lockBtn = $('#lock')
const markerPos = new T.Vector3()
function lockable(e: typeof boss) {
  return (
    e.alive &&
    !bow &&
    !swim &&
    !climb &&
    !grip &&
    !glide &&
    dist(e) < (e === boss ? 33 : 16) &&
    abs(e.root.position.y - y) < 10
  )
}
function toggleLock() {
  if (locked) {
    locked = undefined
    return
  }
  const score = (e: typeof boss) =>
    dist(e) + 5 * (1 - cos(direction(e) - heading))
  locked = enemies.filter(lockable).sort((a, b) => score(a) - score(b))[0]
  if (!locked) message('附近没有可锁定的近战目标')
}
lockBtn.onclick = toggleLock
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
  const o = loot(a, b, c, lan.scene)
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
const outpost = { x: 105, z: 80, y: ground(105, 80), name: '长风驿站' }
let wall: (typeof obstacles)[number] | undefined
function collide(dx: number, dz: number, dt: number) {
  let support = ground(x, z)
  const previous = wall
  wall = undefined
  const cells = buckets.get(Math.floor(x / 12) + ',' + Math.floor(z / 12)) || []
  for (const o of cells) {
    const d = dist(o)
    const top = ground(o.x, o.z) + o.h
    if (d < o.r + 0.14 && y >= top - 0.04) {
      support = max(support, top)
      continue
    }
    if (d < o.r + 0.28 && y < top) {
      const a = direction(o)
      x = o.x - sin(a) * (o.r + 0.27)
      z = o.z + cos(a) * (o.r + 0.27)
      const push = dx * sin(a) - dz * cos(a)
      if (
        (push > 0.001 || (previous === o && push >= -0.001)) &&
        energy > 0 &&
        drop <= 0 &&
        !swim &&
        !glide &&
        roll <= 0 &&
        slash <= 0 &&
        !block &&
        vy <= 0 &&
        o.h > 0.52
      ) {
        wall = o
        face = a
        climb = true
        air = false
        vy = 0
        const rise = push > 0.001 ? dt * (o.h < 1.3 ? 5 : 2.65) : 0
        energy -= dt * (rise ? 11 : 2)
        y = min(top, y + rise)
        support = y
        if (top - y < 0.12) {
          x += sin(a) * 0.6
          z -= cos(a) * 0.6
          support = y = top
          wall = undefined
          climb = false
          landing = 0.21
        }
      }
    }
  }
  for (const o of enemies) {
    if (
      !o.alive ||
      o === boss ||
      dist(o) > 1.12 ||
      abs(y - o.root.position.y) > 1.85
    )
      continue
    const a = direction(o)
    x = o.x - sin(a) * 1.12
    z = o.z + cos(a) * 1.12
  }
  if (boss.alive && dist(boss) < 4.36 && y < boss.root.position.y + 7) {
    const a = direction(boss)
    x = boss.x - sin(a) * 4.36
    z = boss.z + cos(a) * 4.36
  }
  return max(support, ground(x, z))
}
let nearby = -1,
  gestureUntil = 0,
  gesture = 'PickUp',
  evade = 'Dodge_Forward',
  evadeAngle = 0
function atTower() {
  return towers.find(
    (o) =>
      dist(o) < 2.85 && abs(y - o.y) < 2 && !air && !swim && !climb && !grip,
  )
}
function travelTo(id: number) {
  const o =
    id === -7
      ? pasture
      : id === -6
        ? pier
        : id === -5
          ? outpost
          : id === -4
            ? approach
            : id === -3
              ? camp
              : id === -2
                ? rangeStart
                : id === -1
                  ? { ...courtyard, name: '风庭遗迹' }
                  : towers[id]
  if (id >= 0 && !save.towers.includes(id)) {
    tracking = tracking === id ? -1 : id
    message(tracking < 0 ? '已取消追踪' : '追踪 · ' + o.name + '风塔')
    return
  }
  if (
    air ||
    grip ||
    swim ||
    climb ||
    roll > 0 ||
    slash > 0 ||
    reaction > 0 ||
    enemies.some((e) => e.alive && dist(e) < (e === boss ? 26 : 9))
  ) {
    message('请在安全地面传送')
    return
  }
  cancel()
  dismount()
  range.stop()
  locked = undefined
  resetCounter()
  x = o.x
  z = o.z
  y = o.y
  vy = heading = face = 0
  pitch = 0.135
  bow = false
  energy = 100
  tracking = -1
  store()
  if (id === -6) {
    heading = face = 2.71
    pitch = 0.28
  }
  if (id === -3) {
    pitch = 0.31
    heading = face = -0.28
  }
  if (id === -1) {
    heading = face = 0.18
    pitch = -0.15
  }
  message('抵达 · ' + o.name + (id < 0 ? '' : '风塔'))
  return true
}
function altar() {
  if (air || swim || climb || grip) return
  return marks.find(
    (o) => !save.seals.includes(o.id) && dist(o) < 3.15 && abs(y - o.y) < 2.2,
  )
}
function gateReady() {
  return (
    save.seals.length === 3 &&
    dist(shrineGate) < 3.4 &&
    abs(y - shrineGate.y) < 2.2 &&
    !air &&
    !swim &&
    !climb &&
    !grip
  )
}
function fly() {
  cancel()
  resetCounter()
  x = shrineGate.x
  z = 98
  y = shrineGate.y + 16
  vy = heading = face = pace = 0
  pitch = 0.14
  energy = 100
  air = glide = true
  bow = block = false
  feather.start()
  message('拾风羽 · 左右转向，集齐 6 枚得奖励', 2)
}
function nearCamp() {
  return !air && !climb && !grip && !swim && dist(camp) < 4
}
function wick() {
  return save.contract === 1 && !air && !climb && !grip
    ? lamps.find(
        (o) => !save.lights.includes(o.id) && dist(o) < 3 && abs(y - o.y) < 2,
      )
    : undefined
}
function nearBrush() {
  return !air && !swim && !climb && field.nearest(x, z)
}
function collect() {
  if (mounted) {
    dismount()
    return
  }
  if (nearPony()) {
    if (!save.tamed) {
      if (!save.food) {
        message('需要一枚风果驯服野马')
        return
      }
      save.food--
      save.tamed = true
      store()
      message('已驯服 · 再按 ＋ 骑乘')
      return
    }
    cancel()
    locked = undefined
    bow = block = false
    mounted = true
    message('按住冲刺疾驰 · ＋ 下马')
    return
  }
  if (fishing()) {
    const result = wild.use(t)
    if (result === 'caught') {
      save.fish++
      store()
      sound('guard')
      message('收竿成功 · 溪鱼 +1')
    } else
      message(
        result === 'cast' ? '已抛竿 · 等浮漂跳动再按 ＋' : '太早了 · 重新抛竿',
        1,
      )
    return
  }
  if (nearBrush()) {
    if (skyState.value.z > 0.35) message('雨中无法点燃')
    else {
      field.ignite(x, z, t)
      message('热流升起 · 跳跃展翼')
    }
    return
  }
  const lamp = wick()
  if (lamp) {
    save.lights.push(lamp.id)
    store()
    sound('guard')
    message(
      save.lights.length === 3
        ? '松灯已亮 · 回营地交付'
        : '点亮松灯 ' + save.lights.length + '/3',
    )
    return
  }
  if (nearCamp()) {
    panel('camp')
    return
  }
  const seal = altar()
  if (seal) {
    save.seals.push(seal.id)
    gesture = 'PickUp'
    gestureUntil = t + 0.58
    sound('guard')
    store()
    message(
      save.seals.length === 3
        ? '风庭苏醒 · 到石拱下乘风'
        : seal.name + '风印 · ' + save.seals.length + '/3',
    )
    return
  }
  if (gateReady()) {
    if (roll <= 0 && slash <= 0) fly()
    return
  }
  const tower = atTower()
  if (nearby < 0 && tower) {
    if (!save.towers.includes(tower.id)) {
      save.towers.push(tower.id)
      if (tracking === tower.id) tracking = -1
      store()
      message(
        '点亮' +
          tower.name +
          '风塔 · ' +
          save.towers.length +
          '/3 · 再按 ＋ 乘风',
      )
    } else {
      cancel()
      bow = false
      air = glide = true
      energy = 100
      vy = 12
      z = tower.z - 1.6
      x = tower.x
      y = max(y, ground(x, z)) + 1.5
      heading = face = 0
      message('上升气流 · 推动摇杆转向')
    }
    return
  }
  if (nearby < 0) return
  const o = pickups[nearby]
  if (!air && !swim && !climb && magNow < 0.15) {
    gesture = 'PickUp'
    gestureUntil = t + 0.58
  }
  o.g.visible = false
  save.opened.push(nearby)
  if (!o.type) save.ore += 2
  if (o.type) {
    save.food++
    message('获得风果 × 1')
  } else if (save.power < 4) {
    save.power++
    message('攻击力 +1 · 星矿 +2')
  } else {
    save.food += 3
    message('风果 +3 · 星矿 +2')
  }
  nearby = -1
  store()
}
let move = 0,
  queued = false,
  chainUntil = 0,
  held = 0,
  freeze = 0,
  kick = 0,
  reaction = 0,
  parry = 0,
  landing = 0,
  airTime = 0,
  windSound = false,
  combo = 0,
  lastHit = -2
const touched = new Set<number>()
function cancel() {
  pending = -1
  slash = held = chainUntil = 0
  riposte = false
  queued = attack = false
}
function practice() {
  dismount()
  locked = undefined
  range.stop()
  course.stop()
  feather.stop()
  unlock()
  cancel()
  combatUntil = t + 3
  resetCounter()
  combo = freeze = landing = parry = 0
  lastHit = -2
  x = 0
  z = 41.3
  y = ground(x, z)
  vy = face = heading = 0
  pitch = 0.19
  bow = grip = swim = air = climb = glide = block = false
  energy = 100
  save.hp = 5
  inv = 0.8
  roll = reaction = nextShot = 0
  Object.assign(trainer, {
    x: 0,
    z: 39,
    alive: true,
    hp: trainer.total,
    hit: 0,
    wind: 0,
    cool: 2.5,
    push: 0,
    death: 0,
  })
  trainer.warning.visible = false
  message('轻点连击 · 按住蓄力旋击', 1.25)
}
$('#trial').onclick = practice
addEventListener('pointerdown', unlock, { once: true })
addEventListener('keydown', unlock, { once: true })
function respawn() {
  dismount()
  locked = undefined
  resetCounter()
  range.stop()
  course.stop()
  feather.stop()
  cancel()
  x = start.x
  z = start.z
  y = ground(x, z)
  heading = face = vy = 0
  pitch = 0.135
  save.hp = 5
  energy = 100
  grip = swim = air = climb = glide = false
  bow = false
  inv = 2
  boss.hp = boss.total
  store()
}
// Check at input time, before the roll carries the hero outside the damage radius.
function threat() {
  return enemies.find(
    (e) =>
      e.alive &&
      e.wind > 0 &&
      e.wind <= 0.24 &&
      e.k !== 2 &&
      !(e === sentinel && storm) &&
      (e !== boss || hypot(e.targetX - e.x, e.targetZ - e.z) <= 10) &&
      dist(e) < (e === boss ? 10 : e === sentinel ? 4.6 : 2.9) &&
      abs(y - ground(e.x, e.z)) < 1.25,
  )
}
let reprise: typeof boss | undefined,
  slowUntil = -1,
  riposte = false
function resetCounter() {
  reprise = undefined
  counterUntil = slowUntil = -1
  riposte = false
}
let guardStart = -10,
  counterUntil = -1
function hurt(n: number, fall = false) {
  if (inv > 0 || roll > 0 || save.hp <= 0) return
  if (mounted) dismount()
  const cost = 16 - 4 * save.shieldLv
  if (!fall && block && t - guardStart < 0.2 && energy >= cost) {
    inv = 0.65
    parry = 0.26
    freeze = 0.115
    kick = 0.072
    reprise = undefined
    counterUntil = t + 2
    sound('guard')
    message('精准格挡 · 两秒内近战反击 ×2', 1.5)
    return
  }
  if (!fall && block && energy >= cost) {
    energy -= cost
    inv = 0.46
    parry = 0.26
    freeze = 0.05
    kick = 0.046
    sound('guard')
    message('格挡', 0.48)
    return
  }
  cancel()
  reaction = 0.31
  kick = 0.073
  sound('hurt')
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
  damage: number
  round: number
  stuck?: boolean
}[] = []
function fire(pos: T.Vector3, to: T.Vector3, hostile: boolean, power = 0) {
  const m = hostile
    ? part(scene, 0x8b4838, 0, 0, 0, 0.98, 0.98, 1.33, shapes.rock)
    : arrow(true)
  if (!hostile) scene.add(m)
  m.position.copy(pos)
  m.lookAt(to)
  projectiles.push({
    m,
    v: hostile
      ? to.clone().sub(pos).normalize().multiplyScalar(16)
      : launch(pos, to, 53 + power * 32),
    round: range.session,
    life: hostile ? 2 : 1.25 + power * 0.6,
    hostile,
    damage:
      (save.power + (bonus(2) ? 1 : 0)) * (power >= 0.98 ? 2 : 1) + save.bowLv,
  })
}
function targetPoint() {
  camera.updateMatrixWorld()
  camera.getWorldDirection(aimDirection)
  eye.copy(camera.position)
  aimPoint.copy(eye).addScaledVector(aimDirection, 85)
  let best = Infinity
  for (const e of enemies) {
    if (!e.alive || !e.root.visible) continue
    center.copy(e.root.position)
    center.y +=
      e === boss ? 5.7 : e === trainer ? 1.15 : e === sentinel ? 1.54 : 0.9
    const along =
      (center.x - eye.x) * aimDirection.x +
      (center.y - eye.y) * aimDirection.y +
      (center.z - eye.z) * aimDirection.z
    if (along < 0.2 || along > 90) continue
    const offset = Math.sqrt(
      max(0, eye.distanceToSquared(center) - along * along),
    )
    const radius = e === boss ? 3.7 : 0.87
    const score = max(0, offset - radius) / along
    if (
      score > [0, 0.055, 0.16][assist] ||
      score + along * 0.0001 >= best ||
      !lineClear(eye, center)
    )
      continue
    best = score + along * 0.0001
    if (assist) {
      aimPoint.copy(center)
      const above = eye.y + along * aimDirection.y - center.y
      if (
        above > (e === boss ? 1.5 : 0.38) &&
        above < (e === boss ? 3.7 : 1.05)
      )
        aimPoint.y += e === boss ? 2.45 : 0.61
    }
  }
  if (assist && !range.active && best === Infinity)
    for (const o of wild.animals) {
      if (!o.m.visible) continue
      center.copy(o.m.position)
      center.y += 0.45
      const delta = center.clone().sub(eye),
        d = delta.dot(aimDirection)
      if (
        d > 0 &&
        d < 26 &&
        delta.addScaledVector(aimDirection, -d).length() < 0.65 + d * 0.06 &&
        lineClear(eye, center)
      ) {
        aimPoint.copy(center)
        best = 0
        break
      }
    }
  if (range.active && assist) {
    const offset = center.copy(range.position).sub(eye)
    const d = offset.dot(aimDirection)
    if (
      d > 0 &&
      offset.addScaledVector(aimDirection, -d).length() <
        1.35 + d * (assist === 1 ? 0.035 : 0.09)
    ) {
      aimPoint.copy(range.position)
      best = 0
    }
  }
  sight.classList.toggle('locked', best !== Infinity)
  if (pending >= 0 && (!assist || best === Infinity)) {
    for (let d = 1; d <= 85; d += 0.5) {
      center.copy(eye).addScaledVector(aimDirection, d)
      if (center.y <= ground(center.x, center.z)) {
        aimPoint.copy(center)
        break
      }
    }
  }
}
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
const bloom = document.createElement('canvas')
bloom.width = bloom.height = 128
const ctx2 = bloom.getContext('2d')!,
  glow = ctx2.createRadialGradient(64, 64, 1, 64, 64, 63)
glow.addColorStop(0, '#ffffff')
glow.addColorStop(0.09, '#fff4ae')
glow.addColorStop(0.24, '#ffad4699')
glow.addColorStop(1, '#fe590000')
ctx2.fillStyle = glow
ctx2.fillRect(0, 0, 128, 128)
const flare = new T.Sprite(
  new T.SpriteMaterial({
    map: new T.CanvasTexture(bloom),
    depthWrite: false,
    blending: T.AdditiveBlending,
  }),
)
scene.add(flare)
const pulse = new T.Mesh(
  new T.RingGeometry(0.9, 1, 28),
  new T.MeshBasicMaterial({
    color: 0xffdb88,
    depthWrite: false,
    transparent: true,
    blending: T.AdditiveBlending,
  }),
)
scene.add(pulse)
let impact = -1,
  intensity = 1,
  impactAngle = 0
const origin = new T.Vector3()
function hit(e: typeof boss, n: number, point?: T.Vector3, ranged = false) {
  if (e !== trainer && e !== boss && e !== sentinel && !ranged) {
    if (e.broken > t) {
      n += 3
      e.broken = 0
      message('追击 · 终结重击', 0.85)
    } else {
      e.poise += save.weapon === 2 || move >= 2 ? 2 : 1
      if (e.poise >= 2) {
        e.poise = 0
        e.broken = t + 2
        message('破防 · 近战追加重击', 1)
      }
    }
  }
  impact = t
  origin.copy(e.root.position)
  origin.y += e === boss ? clamp(y - origin.y + 1.6, 2, 8) : 0.9
  if (e === boss) {
    origin.x -= sin(direction(e)) * 2.65
    origin.z += cos(direction(e)) * 2.65
  }
  if (point) origin.copy(point)
  const heavy = point && !ranged && move >= 2
  intensity = heavy ? 1.36 : ranged ? 0.78 : 1
  impactAngle = face
  sound(e === boss ? 'rock' : 'strike', !!heavy)
  freeze = heavy ? 0.09 : 0.046
  kick = heavy ? 0.094 : 0.043
  if (point) {
    combo = t - lastHit < 1.46 ? combo + 1 : 1
    lastHit = t
    $('#hits').textContent = (ranged ? '命中' : combo + ' 连击') + '　−' + n
    $('#hits').hidden = false
  }
  const before = e.hp
  e.hit = heavy ? 0.48 : 0.24
  e.stun = e.hit
  if (e !== boss && e !== sentinel) {
    e.push = heavy ? 8.8 : 2.65
    e.wind = 0
    e.cool = 0.54
    e.warning.visible = false
  }
  e.hp -= n
  if (e === sentinel && before > 14 && e.hp <= 14)
    message('守望者过载 · 加速攻击', 1.4)
  if (e === boss && before > 32 && e.hp <= 32)
    message('外甲已破 · 靠近跳跃攀爬', 2.4)
  if (e === boss && before >= 15 && e.hp < 15)
    message('巨兽狂暴 · 环形气流升起', 2.4)
  if (e.hp > 0) return
  e.alive = e.root.visible = e.sh.visible = e.warning.visible = false
  if (e === trainer) {
    e.death = t
    rival.root.visible = true
    message('对练获胜 · 片刻后重整', 2)
    return
  }
  save.dead.push(e.id)
  save.ore += e === boss ? 5 : e === sentinel ? 4 : 1
  save.food++
  store()
  if (e === sentinel) {
    message('击破苍风守望者 · 星矿 +4 · 风果 +1', 4)
    return
  }
  if (e === boss) {
    if (grip) inv = 1.5
    grip = false
    message('岩脊巨兽已倒下 · 风境重归宁静', 5)
  } else message('风果 +1 · 星矿 +1', 1.4)
}
function strike() {
  if (bow) return
  if (
    roll > 0 ||
    reaction > 0 ||
    climb ||
    swim ||
    block ||
    nextShot > t ||
    slash > 0
  )
    return
  const candidates = enemies
    .filter((e) => e.alive && dist(e) < 86)
    .sort((a, b) => dist(a) - dist(b))
  combatUntil = t + 3
  const target = candidates.find(
    (e) => dist(e) < (e === boss ? 7 : 3.8) && cos(direction(e) - face) > 0.36,
  )
  riposte = !!(
    reprise?.alive &&
    t < counterUntil &&
    !air &&
    !grip &&
    dist(reprise) < (reprise === boss ? 10 : 5.3)
  )
  if (riposte) face = direction(reprise!)
  else if (target) face = direction(target)
  const rush = magNow > 0.86 && !target && chainUntil < t
  move = riposte
    ? 4
    : air && !grip
      ? 5
      : held > 0.38 && energy >= 22 && !grip
        ? 3
        : t < chainUntil && move < 2
          ? move + 1
          : rush
            ? 4
            : 0
  if (!riposte && move !== 5 && move !== 3) {
    if (save.weapon === 2) move = 2
    if (save.weapon === 3) move = 4
  }
  if (move === 3) energy -= 22
  if (move === 5) {
    glide = false
    vy = -17
  }
  slash = moves[move].length
  chainUntil = t + slash + 0.35
  held = 0
  queued = windSound = false
  touched.clear()
}
let magNow = 0
function resolveBlade(dt: number, progress: number) {
  const m = moves[move]
  const live = slash > 0 && progress >= m.from && progress <= m.to
  blade.sample(player.sword, live, dt)
  if (!live) return
  const node = resource()
  if (
    node &&
    !touched.has(-50 - node.id) &&
    cos(direction(node) - face) > -0.25
  ) {
    touched.add(-50 - node.id)
    if (node.tree && save.weapon !== 2) message('行囊 → 更换武器 → 伐木斧')
    else {
      node.health -= save.weapon === 2 ? 2 : 1
      sound('rock', true)
      if (node.health <= 0) {
        node.felled = t
        save.harvested.push(node.id)
        if (node.tree) save.timber += 3
        else save.ore += 2
        store()
        message(node.tree ? '砍伐 · 木材 +3' : '开采 · 星矿 +2')
      }
    }
  }
  if (!windSound) {
    sound('cut', move >= 2)
    windSound = true
  }
  for (const e of enemies) {
    if (!e.alive || touched.has(e.id) || dist(e) > (e === boss ? 8 : 4))
      continue
    const point = e.root.position.clone()
    let contact: T.Vector3 | null = null,
      core = false
    if (e === boss) {
      const a = e.root.rotation.y
      const orb = point
        .clone()
        .add(new T.Vector3(-sin(a) * 2.13, 7.18, -cos(a) * 2.13))
      contact = blade.contact(orb, 1.82)
      core = !!contact
      for (const height of [1.8, 4.5, 7.4]) {
        if (contact) break
        point.y = e.root.position.y + height
        contact = blade.contact(point, height === 7.4 ? 2.68 : 3.82)
      }
    } else {
      for (const h of [0.51, 1.03, 1.56]) {
        point.y = e.root.position.y + h
        contact = blade.contact(point, e === trainer ? 0.63 : 0.76)
        if (contact) break
      }
    }
    if (contact) {
      touched.add(e.id)
      const counter = t < counterUntil
      hit(
        e,
        (m.damage + (save.weapon === 2 ? 1 : 0)) *
          (save.power + (bonus(2) ? 1 : 0)) *
          (core ? 5 : 1) *
          (counter ? 2 : 1),
        contact,
      )
      if (counter) {
        counterUntil = -1
        message(riposte ? '风返 · 双倍突刺' : '回击 · 双倍伤害', 0.95)
        if (riposte) {
          freeze = 0.125
          kick = 0.105
          intensity = 1.65
        }
        reprise = undefined
      }
      if (core && e.alive) message('晶核重击', 0.45)
    }
  }
}
function jump() {
  if (wall && climb && energy >= 12) {
    x -= sin(face) * 0.65
    z += cos(face) * 0.65
    wall = undefined
    climb = false
    air = true
    vy = 7
    drop = 0.42
    energy -= 12
    return
  }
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
    const side = mx + Number(down.has('KeyD')) - Number(down.has('KeyA'))
    const forward = mz + Number(down.has('KeyW')) - Number(down.has('KeyS'))
    const offset =
      Math.hypot(side, forward) > 0.25
        ? heading + Math.atan2(side, forward) - face
        : 0
    const quarter = Math.round(offset / (PI / 2))
    evade = ['Dodge_Forward', 'Dodge_Right', 'Dodge_Backward', 'Dodge_Left'][
      ((quarter % 4) + 4) % 4
    ]
    evadeAngle = face + (quarter * PI) / 2
    const near = threat()
    if (near && !bow && reaction <= 0) {
      reprise = near
      slowUntil = t + 0.29
      counterUntil = t + 1.66
      combatUntil = t + 3
      sound('guard')
      message('瞬避 · 轻点攻击追击', 1.25)
    }
    roll = 0.36
    energy -= 12
    inv = 0.42
    cancel()
  }
}
let diving = false
function freeSky() {
  return glide && !course.active && !feather.active
}
function action(id: string, on: boolean) {
  if (dialog.open) return
  if (mounted && id !== 'sprint' && id !== 'take') {
    if (on) {
      dismount()
      message('已下马')
    }
    return
  }
  if (id === 'block' && freeSky()) {
    diving = on && !attack
    block = false
    return
  }
  if (id === 'sprint') {
    sprinting = on && !glide
    if (on && glide) {
      if (course.active || feather.active)
        message('挑战中保持标准滑翔速度', 0.75)
      else if (t < gustReady) message('风翼正在恢复', 0.65)
      else if (energy < 18) message('体力不足', 0.65)
      else {
        gustUntil = t + 1.05
        gustReady = t + 3.5
        energy -= 18
        vy = max(vy, 3.6)
        sound('cut', true)
      }
    }
  }
  if (id === 'attack' && bow) {
    if (on) {
      if (
        t < nextShot ||
        roll > 0 ||
        reaction > 0 ||
        block ||
        (air && !freeSky()) ||
        climb ||
        swim ||
        grip
      )
        return
      attack = true
      drawStart = t
      held = 0
      bowReady = t + 1
    } else if (attack) {
      pending = clamp((t - drawStart) / 0.8)
      attack = false
      nextShot = t + 0.49
      bowReady = t + 0.72
    }
    return
  }
  if (id === 'attack') {
    attack = on
    if (on) {
      held = 0
      if (slash > 0 || (roll > 0 && t < counterUntil)) queued = true
      else strike()
    }
  }
  if (id === 'block') {
    if (on && !block) guardStart = t
    block = on
    if (on) {
      cancel()
      combatUntil = t + 3
    }
  }
  if (!on) return
  if (id === 'jumpBtn') {
    if (air || bow) cancel()
    jump()
  }
  if (id === 'dodge') {
    if (bow) cancel()
    dodge()
  }
  if (id === 'switch') {
    cancel()
    bow = !bow
    released = -2
    nextShot = t
    combatUntil = t + 3
    bowReady = t + 0.5
    message(bow ? '长弓 · 按住拖动瞄准，松开发射' : weapons[save.weapon], 1)
  }
  if (id === 'take') collect()
}
for (const [id, icon, label] of [
  ['sprint', 'dash', '冲刺'],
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
  let pointer = -1,
    px = 0,
    py = 0
  b.onpointerdown = (e) => {
    if (pointer !== -1) return
    pointer = e.pointerId
    px = e.clientX
    py = e.clientY
    b.setPointerCapture(e.pointerId)
    b.classList.add('down')
    action(id, true)
  }
  b.onpointermove = (e) => {
    if (id !== 'attack' || pointer !== e.pointerId || !bow || !attack) return
    heading += (e.clientX - px) * 0.004
    pitch = clamp(pitch + (e.clientY - py) * 0.0035, -0.46, 1.15)
    px = e.clientX
    py = e.clientY
  }
  b.onpointercancel = () => {
    if (id === 'attack' && bow) cancel()
  }
  b.onlostpointercapture = (e) => {
    if (e.pointerId !== pointer) return
    pointer = -1
    b.classList.remove('down')
    action(id, false)
  }
}
const keys: Record<string, string> = {
  Space: 'jumpBtn',
  KeyJ: 'attack',
  KeyR: 'sprint',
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
  if (e.code === 'KeyL') toggleLock()
  if (e.code === 'KeyM') panel('map')
  if (e.code === 'KeyB') panel('bag')
  if (e.code === 'Escape') panel('pause')
})
addEventListener('keyup', (e) => {
  down.delete(e.code)
  action(keys[e.code], false)
})
const stickEl = $('#stick')
function pointerDrag(e: PointerEvent) {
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
      pointerDrag(e)
    } else {
      look = e.pointerId
      lx = e.clientX
      ly = e.clientY
    }
  }
  el.onpointermove = pointerDrag
  el.onlostpointercapture = release
}
screen.onwheel = (e) => (zoom = clamp(zoom + e.deltaY * 0.006, 4, 11))
document.oncontextmenu = (e) => e.preventDefault()
let temperature = 20,
  exposure = 0
function simulate(dt: number) {
  save.remaining = max(0, save.remaining - dt)
  save.clock = (save.clock + dt) % 720
  if (!glide || course.active || feather.active) gustUntil = -1
  if (!freeSky() || attack || dialog.open) diving = false
  if (freeSky() && bow && attack) energy = max(0, energy - 19 * dt)
  const heat = field.tick(t, x, y, z, skyState.value.z > 0.35)
  const sky = climate(save.clock, z, y)
  temperature = sky.temp + (heat.warm || nearCamp() ? 9 : 0)
  const exposed =
    (temperature <= 0 && !bonus(1)) || (temperature >= 36 && !bonus(3))
  exposure = clamp(exposure + dt * (exposed ? 1 : -4), 0, 12)
  if (exposure >= 12) {
    exposure = 0
    hurt(1, true)
    message(temperature <= 0 ? '严寒 · 需要御寒鱼汤' : '酷暑 · 需要耐热凉饮')
  }
  if (heat.lift && glide) vy = min(12, vy + dt * 50)
  const gust = clamp((gustUntil - t) / 1.05)
  const key = (a: string) => Number(down.has(a))
  heading += dt * 2.1 * (key('ArrowRight') - key('ArrowLeft'))
  pitch = clamp(pitch + dt * (key('ArrowDown') - key('ArrowUp')), -0.46, 1.21)
  const a = mx + key('KeyD') - key('KeyA'),
    b = mz + key('KeyW') - key('KeyS'),
    input = min(1, hypot(a, b))
  pace += (input - pace) * (1 - Math.exp(-dt * (input > pace ? 12 : 20)))
  if (pace < 0.01) pace = 0
  const mag = pace
  const raiseBow = bow && (attack || pending >= 0 || mag < 0.35 || t < bowReady)
  if (energy < 1) sprintSpent = true
  if (energy > 18) sprintSpent = false
  const sprint =
    sprinting &&
    !sprintSpent &&
    mag > 0.5 &&
    energy > 1 &&
    !raiseBow &&
    !block &&
    !air &&
    !climb &&
    !swim &&
    !grip &&
    roll <= 0 &&
    slash <= 0
  if (sprint) energy -= dt * (mounted ? 8 : 13)
  if (locked && !lockable(locked)) locked = undefined
  if (locked) {
    const delta = direction(locked) - heading
    heading += Math.atan2(sin(delta), cos(delta)) * (1 - Math.exp(-dt * 12))
    if (slash <= 0 && roll <= 0) face = direction(locked)
    combatUntil = t + 0.45
  }
  const orbit = bow || locked ? 0 : clamp((8 - dist(trainer)) / 3)
  const dir =
    course.active || feather.active
      ? clamp(a, -1, 1) * 0.85
      : input > 0.02
        ? heading - 1.24 * orbit + Math.atan2(a, b)
        : face
  if (!locked && mag > 0.05 && slash <= 0 && roll <= 0)
    face +=
      Math.atan2(sin(dir - face), cos(dir - face)) * (1 - Math.exp(-dt * 18))
  if (raiseBow || block)
    face = block && orbit > 0 ? direction(trainer) : heading
  roll -= dt
  inv -= dt
  slash -= dt * [1, 1.18, 0.9, 1.04][save.weapon]
  drop -= dt
  magNow = mag
  reaction -= dt
  parry -= dt
  landing -= dt
  if (air) airTime += dt
  else airTime = 0
  if (attack) held += dt
  if (!bow && (queued || (attack && held > 0.38))) strike()
  if (
    bow &&
    (climb || swim || grip || (air && !freeSky()) || roll > 0 || reaction > 0)
  )
    cancel()
  if (slash > 0 && (climb || swim || glide)) cancel()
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
    const speed = mounted
      ? mag * (sprint ? 18 : 11)
      : roll > 0
        ? (t < counterUntil && reprise ? 4.2 : 14) *
          (0.42 + 0.91 * sin((PI * roll) / 0.36))
        : slash > 0 && !air
          ? 1 - slash / moves[move].length < 0.43
            ? riposte && reprise
              ? clamp(dist(reprise) - (reprise === boss ? 4.65 : 1.36), 0, 3) *
                14
              : (moves[move].reach *
                  (1 -
                    cos((2 * PI * (1 - slash / moves[move].length)) / 0.43))) /
                (0.43 * moves[move].length)
            : 0
          : glide
            ? (diving ? 23 : 13.5) + 15 * sin(PI * gust)
            : mag *
              (swim
                ? 3.9
                : block || raiseBow
                  ? 3
                  : sprint
                    ? 10.5
                    : mag < 0.35
                      ? 5.2
                      : 7.7)
    const angle =
      course.active || feather.active
        ? dir
        : roll > 0
          ? evadeAngle
          : slash > 0
            ? face
            : glide && mag < 0.05
              ? heading
              : dir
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
    const floor = collide(dx, dz, dt)
    if (mounted && (climb || floor < -0.3 || y - floor > 1)) dismount()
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
        energy -= dt * (save.feathers >= 6 ? 4 : 5)
        vy = diving ? max(-14, vy - dt * 27) : max(-1.52, vy - dt * 14)
        if (
          !course.active &&
          !feather.active &&
          towers.some(
            (o) => save.towers.includes(o.id) && dist(o) < 7 && y < o.y + 20,
          )
        )
          vy = min(13, vy + dt * 54)
        if (boss.alive && boss.hp < 15 && dist(boss) > 7 && dist(boss) < 16)
          vy = min(8, vy + dt * 27)
        if (energy <= 0) glide = false
      } else vy -= dt * 22
      y += vy * dt
      if (
        y <= floor ||
        (!air && vy <= 0 && y - floor < hypot(dx, dz) * 1.08 + 0.0001)
      ) {
        if (air && airTime > 0.18) landing = 0.21
        if (vy < -18) hurt(min(5, Math.floor((-vy - 13) / 4)), true)
        y = floor
        vy = 0
        air = glide = false
        if (
          !sprint &&
          roll <= 0 &&
          !block &&
          (!steep || energy > 0) &&
          slope(x, z) < 1.05
        )
          energy += dt * 20
      } else air = true
    }
    if (speed > 0.1) walk += dt * (climb ? 7 : 11)
  }
  if (climb && sky.rain > 0.35) {
    energy -= dt * 7
    if (wall) y = max(ground(x, z), y - dt * 0.83)
  }
  energy = clamp(energy, 0, 100)
  for (const e of enemies) {
    if (!e.alive) {
      if (e === trainer) {
        rival.pose(dt, 'Death_A', 1, (t - e.death) / 0.94)
        if (t - e.death > 1.6) e.root.visible = false
        if (t - e.death > 4)
          Object.assign(e, {
            alive: true,
            hp: e.total,
            x: e.home.x,
            z: e.home.z,
            hit: 0,
            push: 0,
            cool: 1.6,
          })
      }
      continue
    }
    if (e === sentinel) {
      sentinelTick(dt)
      continue
    }
    if (e.push > 0.05) {
      const a = direction(e),
        nx = e.x + sin(a) * dt * e.push,
        nz = e.z - cos(a) * dt * e.push
      if (ground(nx, nz) > 0.1 && slope(nx, nz) < 0.9) {
        e.x = nx
        e.z = nz
      }
      e.push *= Math.exp(-5 * dt)
    }
    const isBoss = e === boss,
      d = dist(e),
      floor = ground(e.x, e.z)
    e.hit = max(0, e.hit - dt)
    if (d > (isBoss ? 290 : 66)) {
      e.root.visible = e.sh.visible = e.warning.visible = false
      continue
    }
    e.root.visible = e.sh.visible = true
    e.root.rotation.y = -direction(e) + (isBoss && grip ? PI : 0)
    const active = d < (isBoss ? 34 : 14) && abs(y - floor) < 16
    if (!active && !isBoss && e !== trainer && d < 56 && e.wind <= 0) {
      const a = t * 0.56 + e.id
      const nx = e.home.x + sin(a) * 2.1,
        nz = e.home.z + cos(a) * 1.5
      const rate = min(1, dt * 1.2)
      if (ground(nx, nz) > 0 && slope(nx, nz) < 0.78) {
        e.root.rotation.y = Math.atan2(nx - e.x, nz - e.z)
        e.x += (nx - e.x) * rate
        e.z += (nz - e.z) * rate
      }
    }
    if (active && e.broken <= t && e.wind <= 0 && (isBoss || e.hit <= 0)) {
      e.cool -= dt
      if (e.cool <= 0 && d < (isBoss ? 30 : e.k === 2 ? 14 : 2.5)) {
        e.wind = isBoss ? 1.35 : e === trainer ? 0.53 : 0.62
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
    if (e === trainer) {
      rival.body.rotation.x = -0.33 * clamp(e.hit / 0.16)
      if (e.hit > 0)
        rival.pose(dt, 'Hit_A', 1, clamp(0.24 + 0.7 * (1 - e.hit / e.stun)))
      else if (e.wind > 0)
        rival.pose(dt, moves[2].name, 1, (0.53 - e.wind) * 1.08)
      else if (e.cool > 1.12 && e.cool <= 1.44)
        rival.pose(dt, moves[2].name, 1, 0.58 + (1.44 - e.cool) * 1.3)
      else rival.pose(dt, active && d > 1.64 ? 'Running_A' : 'Idle')
    } else {
      e.body.rotation.x =
        e.broken > t ? 0.62 : isBoss ? -e.hit * 0.15 : -e.hit * 1.45
      e.body.position.y = sin(t * (isBoss ? 2 : 5)) * 0.1 + e.hit * 0.53
    }
    const ranged =
      e.k === 2 || (isBoss && hypot(e.targetX - e.x, e.targetZ - e.z) > 10)
    if (e.wind > 0) {
      e.wind -= dt
      if (!ranged) {
        e.warning.material.color.set(e.wind <= 0.24 ? 0xffe396 : 0xff4626)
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
    p.life -= dt
    if (!p.stuck) {
      const before = v.clone()
      if (!p.hostile) {
        p.v.multiplyScalar(1 - drag * dt)
        p.v.y -= gravity * dt
        p.m.lookAt(before.clone().add(p.v))
      }
      v.addScaledVector(p.v, dt)
      if (p.hostile) {
        if (hypot(v.x - x, v.y - y - 1, v.z - z) < 1.31) {
          if (block && t - guardStart < 0.2 && energy >= 12) {
            energy -= 12
            const foe = enemies
              .filter((e) => e.alive && e !== trainer && dist(e) < 35)
              .sort((a, b) => dist(a) - dist(b))[0]
            if (foe) {
              center.copy(foe.root.position)
              center.y += foe === boss ? 6 : foe.k === 2 ? 2.7 : 1
              fire(v, center, false, 1)
              sound('guard')
              message('精准弹反', 0.8)
            }
          } else hurt(1)
          p.life = 0
        }
      } else {
        const sweep = new T.Line3(before, v),
          contact = new T.Vector3()
        let nearest: typeof boss | undefined,
          distance = Infinity,
          weak = false
        for (const e of enemies) {
          if (!e.alive || !e.root.visible) continue
          const bossShot = e === boss
          center.copy(e.root.position)
          center.y += bossShot
            ? 5.7
            : e === trainer
              ? 1.15
              : e === sentinel
                ? 1.54
                : 0.87
          sweep.closestPointToPoint(center, true, contact)
          const d = before.distanceToSquared(contact)
          if (
            d >= distance ||
            contact.distanceTo(center) > (bossShot ? 3.7 : 1.02)
          )
            continue
          nearest = e
          distance = d
          weak = bossShot
            ? e.hp <= 32 && contact.y > center.y + 1.3
            : contact.y > center.y + 0.37
        }
        if (wild.hunt(sweep, t)) {
          save.meat++
          store()
          message('猎获 · 兽肉 +1')
          p.life = 0
        }
        const points = p.life <= 0 ? 0 : range.cross(before, v, p.round)
        if (points) {
          p.life = 0
          sound('guard')
          message(points === 3 ? '正中靶心 · +3' : '命中 · +1', 0.55)
        } else if (nearest && p.life > 0) {
          hit(nearest, p.damage * (weak ? 2 : 1), v, true)
          if (weak && nearest.alive) message('弱点命中', 0.65)
          p.life = 0
        } else if (v.y <= ground(v.x, v.z)) {
          if (skyState.value.z <= 0.35) field.ignite(v.x, v.z, t)
          v.y = ground(v.x, v.z) - 0.05
          p.m.clear()
          p.stuck = true
          p.life = 3
        }
      }
    }
    if (p.life <= 0 || (p.hostile && v.y < ground(v.x, v.z))) {
      p.m.removeFromParent()
      projectiles.splice(i, 1)
    }
  }
  nearby = -1
  for (const [i, o] of pickups.entries()) {
    if (save.opened.includes(i)) continue
    o.g.visible = dist(o) < 85
    o.spark.position.y = (o.type ? 0.98 : 1.45) + 0.1 * sin(t * 3 + i)
    if (dist(o) < 2.35 && abs(y - o.g.position.y) < 2.5) nearby = i
  }
  for (const o of towers) {
    o.orb.rotation.y = t * 1.8
    o.halo.visible = save.towers.includes(o.id)
    o.halo.position.y = o.y + 0.4 + ((t * 2) % 4)
    ;(o.orb.material as T.MeshBasicMaterial).color.set(
      o.halo.visible ? 0x51ffef : 0xffcc64,
    )
  }
  $('#dodge').classList.toggle(
    'timing',
    roll <= 0 && !bow && !air && energy >= 12 && !!threat(),
  )
  $('#attack').classList.toggle('timing', t < counterUntil && !bow)
  if (range.active && (dist(rangeStart) > 6 || !save.hp)) {
    range.stop()
    message('离开射位 · 训练结束')
  } else if (range.tick(dt)) {
    const reward = range.score >= 8 && save.rangeBest < 8
    if (reward) save.ore += 2
    save.rangeBest = max(range.score, save.rangeBest)
    store()
    message(
      '靶场成绩 ' +
        range.score +
        ' 分 · 最佳 ' +
        save.rangeBest +
        (reward ? ' · 星矿 +2' : ''),
      4,
    )
  }
  boxes(
    dt,
    x,
    y,
    z,
    (id, bx, bz) => {
      if (
        !windSound ||
        slash <= 0 ||
        phase(move, clamp(1 - slash / moves[move].length)) > moves[move].to ||
        touched.has(-10 - id) ||
        cos(direction({ x: bx, z: bz }) - face) < -0.25
      )
        return false
      touched.add(-10 - id)
      save.crates.push(id)
      save.timber++
      store()
      sound('rock')
      message('木箱破碎 · 木材 +1')
      return true
    },
    save.crates,
  )
  for (const o of resources) {
    const age = t - o.felled
    o.m.visible = dist(o) < 90 && (!save.harvested.includes(o.id) || age < 0.86)
    if (o.m.visible && age < 0.86) {
      if (o.tree) o.m.rotation.z = -1.51 * clamp(age / 0.6) ** 2
      o.m.scale.setScalar(1 - clamp((age - 0.61) / 0.25))
    }
  }
  biting = wild.tick(x, z, t, dt)
  updateCamp(x, z, t, save.lights)
  updateShrine(t, x, z, save.seals)
  const outcome = feather.tick(dt, x, y, z, glide && save.hp > 0)
  if (outcome === 'score') sound('guard')
  if (outcome === 'abort') message('拾风羽中止 · 可从地图重新出发')
  if (outcome === 'finish') {
    const reward = save.feathers < 6 && feather.score >= 6
    save.feathers = max(save.feathers, feather.score)
    if (reward) save.ore += 3
    store()
    message(
      '风羽 ' +
        feather.score +
        '/9' +
        (reward
          ? ' · 星矿 +3，滑翔消耗降低 20%'
          : ' · 最佳 ' + save.feathers + '/9'),
      4,
    )
  }
  const result = course.tick(dt, x, y, z, glide && save.hp > 0)
  if (result === 'gate') sound('guard')
  if (result === 'miss') message('挑战结束 · 从地图再次出发')
  if (result === 'win') {
    const first = !save.bestFlight
    if (first) save.ore += 3
    const record = first || course.elapsed < save.bestFlight
    if (record) save.bestFlight = course.elapsed
    store()
    message(
      (record ? '新纪录 · ' : '完成 · ') +
        course.elapsed.toFixed(2) +
        ' 秒' +
        (first ? ' · 星矿 +3' : ''),
      4,
    )
  }
  seat = horse.tick(x, y, z, face, mounted, sprint ? mag : mag * 0.66, t, dt)
  animate(mag, dt, sprint, raiseBow)
}
function animate(mag: number, dt: number, sprint: boolean, raiseBow: boolean) {
  const age = t - impact + 0.026
  pulse.visible = age < 0.195
  if (pulse.visible) {
    pulse.position.copy(origin)
    pulse.quaternion.copy(camera.quaternion)
    pulse.scale.setScalar(intensity * age * 5.4)
    pulse.material.opacity = 0.76 * (1 - age / 0.195)
  }
  flare.visible = age < 0.17
  flare.position.copy(origin)
  flare.scale.setScalar(intensity * 2.25 * (1 - clamp(age / 0.17)))
  for (const [i, o] of sparks.entries()) {
    o.visible = age < 0.32
    if (o.visible) {
      const r = age * (3 + (i % 4)) * intensity
      o.position.copy(origin)
      o.position.x += (sin(i * 2.4) + 0.45 * sin(impactAngle)) * r
      o.position.z += (cos(i * 2.4) - 0.45 * cos(impactAngle)) * r
      o.position.y += age * (i * 0.75 - 2) - age * age * 8
      o.rotation.z = i * 2.4
      o.scale.set(0.12, 0.43, 0.12).multiplyScalar(1 - age / 0.32)
    }
  }
  const { root, body, sword, shield, sh, gear, pose } = player
  root.position.set(x, y + (mounted ? 0.68 + seat : 0), z)
  root.rotation.y = PI - face
  const moving = grip || climb
  const progress = phase(move, clamp(1 - slash / moves[move].length))
  const aiming =
    raiseBow &&
    !block &&
    !moving &&
    !swim &&
    (!air || freeSky()) &&
    roll <= 0 &&
    reaction <= 0
  if (mounted) pose(dt, 'Idle')
  else if (slash > 0) pose(dt, moves[move].name, 1, progress)
  else if (reaction > 0) pose(dt, 'Hit_B', 1, 1 - reaction / 0.31)
  else if (roll > 0) pose(dt, evade, 1, 1 - roll / 0.36)
  else if (block)
    parry > 0
      ? pose(dt, 'Block_Hit', 1, 1 - parry / 0.26)
      : pose(dt, 'Blocking')
  else if (air)
    airTime < 0.145
      ? pose(dt, 'Jump_Start', 1, airTime / 0.145)
      : pose(dt, 'Jump_Idle')
  else if (landing > 0) pose(dt, 'Jump_Land', 1, 1 - landing / 0.21)
  else if (mag > 0.08 || moving)
    pose(
      dt,
      sprint
        ? 'Running_B'
        : aiming && mz < -0.25
          ? 'Walking_Backwards'
          : mag < 0.35 || aiming
            ? 'Walking_A'
            : 'Running_A',
      moving
        ? 0.84
        : sprint
          ? 1.7
          : aiming
            ? 0.74 + mag * 0.36
            : 0.64 + mag * 0.72,
    )
  else if (gestureUntil > t) pose(dt, gesture, 1, 1 - (gestureUntil - t) / 0.58)
  else pose(dt, 'Idle')
  const free =
    gestureUntil <= t &&
    !aiming &&
    !block &&
    !moving &&
    !swim &&
    !air &&
    roll <= 0 &&
    slash <= 0 &&
    reaction <= 0
  const stow =
    !aiming &&
    slash <= 0 &&
    !block &&
    (mounted ||
      gestureUntil > t ||
      mag > 0.35 ||
      t > combatUntil ||
      moving ||
      swim ||
      air ||
      roll > 0 ||
      bow)
  moveBody(
    dt,
    y,
    face,
    sprint ? 1.15 : mag,
    free,
    air,
    glide,
    swim,
    moving,
    walk,
    landing,
    slash > 0 ? move : -1,
    progress,
    moves[move].from,
    moves[move].to,
  )
  shield.visible = sword.visible = !stow && !aiming && !climb && !glide && !swim
  gear!.bow.visible = aiming
  gear!.wings.rotation.x = diving ? -0.46 : 0
  gear!.wings.visible = glide
  streams(glide ? sin(PI * clamp((gustUntil - t) / 1.05)) : 0)
  const shotAge = t - released
  const draw = attack ? clamp(held / 0.8) : pending >= 0 ? pending : 0
  const string =
    0.237 + draw * 0.41 + (shotAge < 0.15 ? 0.022 * Math.sin(shotAge * 95) : 0)
  if (aiming)
    gear!.pull(string, attack || pending >= 0 || shotAge > 0.36, pitch)
  player.travel!(
    dt,
    sprint ? 1.15 : mag,
    stow,
    free && stow,
    aiming ? gear!.bow : null,
    shotAge < 0.26 ? string + 0.38 * (1 - shotAge / 0.26) : string,
    climb || grip,
    glide,
    walk,
  )
  if (mounted) {
    for (const s of ['l', 'r']) {
      const leg = player.obj('upperleg' + s)
      leg.rotateX(-1.24)
      leg.rotateZ(s === 'l' ? -0.81 : 0.81)
      player.obj('lowerleg' + s).rotateX(1.32)
      player.obj('upperarm' + s).rotateX(-0.45)
    }
    player.obj('chest').rotateX(0.18 * mag)
  }
  player.express!(
    reaction > 0
      ? 'hurt'
      : energy < 18
        ? 'tired'
        : aiming || slash > 0 || block
          ? 'focus'
          : mag > 0.3
            ? 'run'
            : 'smile',
  )
  aimBlend += ((aiming ? 1 : 0) - aimBlend) * (1 - Math.exp(-dt * 13))
  const fov =
    (innerWidth < innerHeight ? 74 : 56) -
    aimBlend * (9 + draw * 6) -
    (slowUntil > t ? 5 * sin(PI * clamp((slowUntil - t) / 0.29)) : 0) -
    1.65 * intensity * clamp(1 - age / 0.18) ** 2 +
    (glide ? 8 * sin(PI * clamp((gustUntil - t) / 1.05)) : 0)
  if (abs(camera.fov - fov) > 0.01) {
    camera.fov = fov
    camera.updateProjectionMatrix()
  }
  if (slash > 0 && touched.size && age < 0.21) {
    const recoil = sin(PI * clamp(age / 0.21)) * intensity
    player.obj('chest').rotateX(-0.09 * recoil)
    player.obj('upperarmr').rotateZ(0.13 * recoil)
  }
  sword.rotation.z =
    idleZ -
    1.07 *
      clamp(
        1 -
          (slash > 0
            ? Math.min((moves[move].length - slash) / 0.095, slash / 0.11)
            : 0),
      )
  resolveBlade(dt, progress)
  sh.visible = !swim
  sh.position.set(x, ground(x, z) + 0.085, z)
  const combat = boss.alive && dist(boss) < 19
  const vista =
    !aiming && !air && !climb && !swim ? clamp((9 - dist(courtyard)) / 5) : 0
  const focus =
    y +
    (mounted ? 0.67 : 0) +
    (!aiming && sentinel.alive && dist(sentinel) < 18 ? 0.55 : 0) +
    vista * 1.02 +
    (aiming ? 1.52 : glide ? 1.82 : combat && !grip ? 3.25 : 1.41)
  const length = T.MathUtils.lerp(
    (zoom + vista * 2.5 + (mounted ? 2 : 0)) *
      (glide ? 1.39 : combat && !grip ? 1.96 : 1),
    2.72,
    aimBlend,
  )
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
  let yaw =
      heading - (locked ? 0.56 + 0.27 * clamp((7 - dist(locked)) / 5) : 0),
    tilt = pitch,
    reach = clear(yaw, tilt)
  if (reach < min(3.3, length) || (climbView && reach < 4.3)) {
    const gx = ground(x + 1, z) - ground(x - 1, z),
      gz = ground(x, z + 1) - ground(x, z - 1)
    const uphill = Math.atan2(gx, -gz)
    yaw = uphill
    tilt = clamp(pitch, -0.1, 0.7)
    reach = clear(yaw, tilt)
    climbView = 1
  } else climbView = 0
  while (reach < min(3.3, length) && tilt < 1.49) {
    tilt += 0.11
    reach = clear(yaw, tilt)
  }
  camera.position.set(
    x - sin(yaw) * cos(tilt) * reach,
    focus + sin(tilt) * reach,
    z + cos(yaw) * cos(tilt) * reach,
  )
  camera.lookAt(x, focus, z)
  kick *= Math.exp(-dt * 15)
  camera.translateX(kick * sin(t * 131))
  camera.translateY(kick * cos(t * 89))
  camera.translateZ(-kick * 1.8)
  if (!locked && !course.active && dist(trainer) < 8 && !bow) {
    const amount = clamp((8 - dist(trainer)) / 3),
      a = yaw - 1.24 * amount
    camera.position.set(
      x - sin(a) * cos(tilt) * reach,
      focus + sin(tilt) * reach,
      z + cos(a) * cos(tilt) * reach,
    )
    camera.lookAt(
      x + 0.47 * (trainer.x - x) * amount,
      focus - 0.19 * amount,
      z + 0.47 * (trainer.z - z) * amount,
    )
    camera.translateY(kick * cos(t * 89))
    camera.translateZ(-kick * 2)
  }
  if (aimBlend > 0.001) {
    const offset = aimBlend * (innerWidth < innerHeight ? 0.41 : 0.9)
    camera.translateX(offset)
    if (camera.position.y < ground(camera.position.x, camera.position.z) + 0.18)
      camera.translateX(-offset)
    else camera.rotateY(Math.atan2(offset, 11))
  }
  // Cull pine crowns crossing the view segment, including the near plane.
  for (const o of resources) {
    if (!o.tree || !o.m.visible) continue
    const c = camera.position,
      dx = c.x - x,
      dz = c.z - z
    const u = clamp(
      ((o.x - x) * dx + (o.z - z) * dz) / Math.max(0.001, dx * dx + dz * dz),
    )
    const h = focus + u * (c.y - focus) - o.y
    if (
      h > 0 &&
      h < 5.8 &&
      Math.hypot(o.x - x - u * dx, o.z - z - u * dz) < 1.95
    )
      o.m.visible = false
  }
  mark.hidden = !locked
  if (locked) {
    camera.updateMatrixWorld()
    markerPos.copy(locked.root.position)
    markerPos.y += locked === boss ? 6 : 1.65
    markerPos.project(camera)
    mark.hidden =
      abs(markerPos.z) > 1 || abs(markerPos.x) > 1 || abs(markerPos.y) > 1
    mark.style.left = (markerPos.x + 1) * 50 + '%'
    mark.style.top = (1 - markerPos.y) * 50 + '%'
  }
  sight.hidden = !aiming
  if (aiming) {
    targetPoint()
    sight.style.setProperty('--draw', draw * 360 + 'deg')
    sight.classList.toggle('full', draw >= 0.98)
    if (pending >= 0) {
      const start = gear!.bow.localToWorld(new T.Vector3(-0.038, 0.026, 0.09))
      fire(start, aimPoint, false, pending)
      released = t
      pending = -1
      gear!.nocked.visible = false
      sound('arrow')
      kick = 0.029
    }
  } else pending = -1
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
  for (const o of towers) {
    const d = dist(o),
      k = !full && tracking === o.id && d > 82 ? 82 / d : 1
    marker(
      x + (o.x - x) * k,
      z + (o.z - z) * k,
      save.towers.includes(o.id) ? '#00bba9' : '#67539f',
      full ? 9 : 4,
    )
    if (full) {
      c.fillStyle = 'white'
      c.font = 'bold 21px sans-serif'
      c.fillText(o.name, o.x + 14, o.z - 10)
    }
  }
  if (full) {
    marker(outpost.x, outpost.z, '#f1b85a', 7)
    c.fillStyle = 'white'
    c.font = 'bold 18px sans-serif'
    c.fillText('驿站', outpost.x + 12, outpost.z + 27)
    marker(142, 65, '#70e7fc', 8)
    c.fillStyle = 'white'
    c.font = 'bold 20px sans-serif'
    c.fillText('松灯', 154, 74)
    marker(22, 105, '#ff9753', 9)
    c.fillStyle = 'white'
    c.font = 'bold 21px sans-serif'
    c.fillText('风庭', 36, 125)
  } else {
    marker(outpost.x, outpost.z, '#f1b85a', 3.6)
    marker(pier.x, pier.z, '#70e7fc', 3.3)
    marker(pasture.x, pasture.z, '#b9ef85', 3.3)
    marker(camp.x, camp.z, '#f1b85a', 4.8)
    if (save.contract === 1)
      for (const o of lamps)
        if (!save.lights.includes(o.id)) marker(o.x, o.z, '#62f1ff', 4)
    for (const o of marks)
      if (!save.seals.includes(o.id)) marker(o.x, o.z, '#ff9e44', 4)
    if (save.seals.length === 3) marker(22, 100, '#47ffeb', 5)
  }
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
  pending = -1
  diving = false
  sprinting = false
  attack = block = queued = false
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
  if (mode === 'offline') {
    $('h2').textContent = '离线与更新'
    offlinePanel(content, footer, store)
    button('返回设置', () => panel('pause'))
  } else if (mode === 'workshop') {
    $('h2').textContent = '旅人工坊'
    content.innerHTML =
      '星矿 ' +
      save.ore +
      '　风果 ' +
      save.food +
      '　果酱 ' +
      save.meals +
      '<br>宝箱掉落 2 星矿，野外魔物掉落 1 星矿'
    const recipe = (
      name: string,
      detail: string,
      ready: boolean,
      craft: () => void,
    ) => {
      const row = document.createElement('div')
      row.className = 'recipe'
      const action = document.createElement('button')
      action.textContent = name
      action.disabled = !ready
      action.onclick = () => {
        craft()
        store()
        panel('workshop')
      }
      row.append(detail, action)
      content.append(row)
    }
    recipe(
      '营火烤果',
      '木材 ×1 · 风果 ×1 换一份果酱',
      save.timber > 0 && save.food > 0,
      () => {
        save.timber--
        save.food--
        save.meals++
      },
    )
    recipe('熬制果酱', '风果 ×2 · 恢复全部生命和体力', save.food >= 2, () => {
      save.food -= 2
      save.meals++
    })
    for (const key of ['shieldLv', 'bowLv'] as const) {
      const level = save[key],
        cost = 2 + level * 2
      const label = key === 'shieldLv' ? '木盾' : '长弓'
      recipe(
        label + (level === 2 ? ' · 满级' : ' +' + (level + 1)),
        level === 2
          ? '强化完成'
          : '星矿 ×' +
              cost +
              ' · ' +
              (key === 'shieldLv' ? '格挡消耗 −4' : '每箭伤害 +1'),
        level < 2 && save.ore >= cost,
        () => {
          save.ore -= cost
          save[key]++
        },
      )
    }
    button('返回行囊', () => panel('bag'))
  } else if (mode === 'cook') {
    $('h2').textContent = '野外料理'
    content.innerHTML =
      '木材 ' +
      save.timber +
      '　溪鱼 ' +
      save.fish +
      '　兽肉 ' +
      save.meat +
      '　风果 ' +
      save.food +
      '<br>鱼汤用鱼和木材，烤肉用肉和木材，凉饮用鱼和风果，各一份。<br>食用恢复 2 颗心和体力，增益持续 120 秒，新效果替换旧效果。'
    for (const [id, key, name, a, b] of [
      [1, 'broth', '御寒鱼汤', 'fish', 'timber'],
      [2, 'roast', '强攻烤肉', 'meat', 'timber'],
      [3, 'tonic', '耐热凉饮', 'fish', 'food'],
    ] as const) {
      const ok = save[a] > 0 && save[b] > 0
      button('制作' + name, () => {
        if (save[a] && save[b]) {
          save[a]--
          save[b]--
          save[key]++
          store()
          panel('cook')
        }
      })
      ;(footer.lastElementChild as HTMLButtonElement).disabled = !ok
      if (save[key])
        button('食用' + name + ' ×' + save[key], () => {
          save[key]--
          save.buff = id
          save.remaining = 120
          energy = 100
          save.hp = min(5, save.hp + 2)
          gesture = 'Use_Item'
          gestureUntil = t + 0.58
          store()
          close()
          message(name + ' · 120 秒')
        })
    }
    button('返回行囊', () => panel('bag'))
  } else if (mode === 'arms') {
    $('h2').textContent = '旅行武器'
    content.innerHTML =
      '风纹剑连击更快，伐木斧重劈，巡林枪突刺距离更远。<br>当前 · ' +
      weapons[save.weapon]
    weapons.forEach((name, i) =>
      button(name, () => {
        if (slash > 0 || roll > 0) {
          message('动作结束后再切换')
          close()
          return
        }
        cancel()
        bow = false
        save.weapon = i
        equip(i)
        combatUntil = t + 3
        store()
        close()
        message('装备 · ' + name)
      }),
    )
    button('返回行囊', () => panel('bag'))
  } else if (mode === 'wardrobe') {
    $('h2').textContent = '旅人衣橱'
    content.textContent =
      '当前穿着 · ' + outfits[save.outfit][0] + '　选择配色后可用实景拍照查看'
    outfits.forEach(([name, base, trim, scarf], id) => {
      const b = document.createElement('button')
      b.className = 'swatch'
      b.style.background =
        'linear-gradient(115deg,' +
        base +
        ' 25%,' +
        trim +
        ' 26% 44%,' +
        scarf +
        ' 45% 60%,#152b37 61%)'
      b.textContent = name
      b.setAttribute('aria-pressed', String(id === save.outfit))
      b.onclick = () => {
        dress(id)
        save.outfit = id
        store()
        panel('wardrobe')
      }
      footer.append(b)
    })
    button('实景拍照', photo.start)
    button('返回行囊', () => panel('bag'))
  } else if (mode === 'bag') {
    button('野外料理', () => panel('cook'))
    if (save.tamed && !mounted)
      button('呼唤坐骑', () => {
        close()
        if (!canRide()) {
          message('请在地面呼唤坐骑')
          return
        }
        horse.root.position.set(x + cos(face) * 1.55, 0, z + sin(face) * 1.55)
        horse.root.position.y = ground(
          horse.root.position.x,
          horse.root.position.z,
        )
        message('坐骑已到 · 按 ＋ 骑乘')
      })
    button('更换武器', () => panel('arms'))
    button('旅人衣橱', () => panel('wardrobe'))
    content.innerHTML =
      '岚 · 流沙旅人　鱼 ' +
      save.fish +
      '　肉 ' +
      save.meat +
      '　木材 ' +
      save.timber +
      '<br>' +
      weapons[save.weapon] +
      ' · 木盾 · 长弓<br>攻击力 ' +
      save.power +
      '　 风果 ' +
      save.food +
      '　 已击败 ' +
      save.dead.length +
      '<br>星矿 ' +
      save.ore +
      '　果酱 ' +
      save.meals +
      '　盾 +' +
      save.shieldLv +
      '　弓 +' +
      save.bowLv +
      '<br>受击前 0.2 秒格挡，可在 2 秒内回击 ×2'
    button('旅人工坊', () => panel('workshop'))
    if (save.meals > 0 && (save.hp < 5 || energy < 99.99))
      button('使用果酱', () => {
        gesture = 'Use_Item'
        gestureUntil = t + 0.58
        save.meals--
        save.hp = 5
        energy = 100
        store()
        close()
      })
    if (save.food > 0 && save.hp < 5)
      button('吃风果 +2 ♥', () => {
        gesture = 'Use_Item'
        gestureUntil = t + 0.58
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
    content.append('金色宝箱 · 红色敌人 · 紫色风塔 · 青色已点亮')
    for (const o of towers)
      button(
        (save.towers.includes(o.id)
          ? '传送'
          : tracking === o.id
            ? '取消'
            : '追踪') +
          ' · ' +
          o.name,
        () => {
          close()
          travelTo(o.id)
        },
      )
    if (sentinel.alive) button('苍风守望者', () => panel('sentinel'))
    button('长风马场', () => {
      close()
      travelTo(-7)
    })
    button('浅溪钓台', () => {
      close()
      travelTo(-6)
    })
    button('长风驿站', () => {
      close()
      travelTo(-5)
    })
    button('松灯营地', () => {
      close()
      travelTo(-3)
    })
    button('松林靶场', () => panel('range'))
    button('风庭遗迹', () => panel('shrine'))
    button('逐风挑战', () => panel('race'))
  } else if (mode === 'sentinel') {
    $('h2').textContent = '北坡 · 苍风守望者'
    content.innerHTML =
      '紫圈会在蓄力结束时击中地面。跑出范围，或起跳避开。<br>靠近后注意环形横扫，半血后它会过载加速。<br>讨伐奖励　星矿 ×4 · 风果 ×1'
    button('前往北坡', () => {
      close()
      if (travelTo(-4)) pitch = 0.175
    })
    button('返回地图', () => panel('map'))
  } else if (mode === 'camp') {
    $('h2').textContent = '松灯营地 · 守夜人的信'
    content.innerHTML = [
      '“夜里雾重，回家的孩子看不清小路。请替我点亮营地周围的三盏灯。”<br>报酬　星矿 ×3 · 果酱 ×1',
      '寻着小地图的蓝色标记走近灯柱，按 ＋ 点亮。<br>已点亮 ' +
        save.lights.length +
        ' / 3',
      '“从山口就能看见这三点灯火。谢谢你，旅人。”<br>委托已完成',
    ][save.contract]
    if (save.contract === 0)
      button('接受委托', () => {
        save.contract = 1
        store()
        close()
        message('松灯引路 · 寻找蓝色标记')
      })
    if (save.contract === 1 && save.lights.length === 3)
      button('领取报酬', () => {
        save.contract = 2
        save.ore += 3
        save.meals++
        store()
        close()
        message('星矿 +3 · 果酱 +1')
      })
    button('围炉休息', () => {
      close()
      if (enemies.some((e) => e.alive && dist(e) < 12)) {
        message('附近有敌人')
        return
      }
      save.clock = 630
      save.hp = 5
      energy = 100
      store()
      message('夜幕降临 · 生命与体力已恢复')
    })
    button('旅人工坊', () => panel('workshop'))
  } else if (mode === 'range') {
    $('h2').textContent = '松林靶场'
    content.innerHTML =
      '20 秒内射击横移箭靶。金心 3 分，外圈 1 分。满弓箭速更快，试着提前瞄准。<br>离开射位 6 米会中止。首次达到 8 分奖励星矿 ×2。<br>最佳 ' +
      save.rangeBest +
      ' 分'
    if (range.active)
      button('结束训练', () => {
        range.stop()
        close()
      })
    else
      button('开始射靶', () => {
        close()
        if (!travelTo(-2)) return
        pitch = -0.025
        bow = true
        bowReady = t + 21
        nextShot = t
        pace = 0
        range.start()
        message('松林靶场 · 瞄准金心', 1)
      })
    button('返回地图', () => panel('map'))
  } else if (mode === 'shrine') {
    $('h2').textContent = '风庭遗迹 · 拾风羽'
    content.innerHTML =
      '靠近小地图上的橙色风印，按 ＋ 点亮。三枚齐聚后，从石拱下乘风。<br>' +
      marks
        .map((o) => (save.seals.includes(o.id) ? '◆ ' : '◇ ') + o.name)
        .join('　') +
      '<br>滑翔时左右调整方向，穿过至少 6 个金环，首次达成奖励星矿 ×3，永久降低 20% 滑翔消耗。<br>最高纪录　' +
      save.feathers +
      '/9'
    if (feather.active)
      button('结束拾风羽', () => {
        feather.stop()
        close()
      })
    else {
      button('前往风庭', () => {
        close()
        travelTo(-1)
      })
      if (save.seals.length === 3)
        button('挑战拾风羽', () => {
          close()
          if (travelTo(-1)) fly()
        })
    }
    button('返回地图', () => panel('map'))
  } else if (mode === 'race') {
    $('h2').textContent = '逐风 · 高地航线'
    content.innerHTML =
      '20 秒内按顺序穿过 7 个光环，首胜奖励星矿 ×3。<br>自动向北滑翔，轻推摇杆左右修正。收翼或漏环即结束。<br>个人纪录　' +
      (save.bestFlight ? save.bestFlight.toFixed(2) + ' 秒' : '暂无')
    if (!save.towers.includes(0)) {
      content.append(document.createElement('br'), '先点亮出生地西侧的风起塔')
      button('追踪风起塔', () => {
        tracking = 0
        close()
      })
    } else if (course.active) {
      button('结束挑战', () => {
        course.stop()
        close()
      })
    } else
      button('起飞', () => {
        close()
        if (!travelTo(0)) return
        z = 86
        y = launchHeight
        pitch = 0.14
        pace = 0
        air = glide = true
        course.start()
        message('逐风 · 穿过金色光环', 1.2)
      })
    button('返回地图', () => panel('map'))
  } else if (mode === 'death') {
    content.innerHTML = '风会带你回到初始高地'
    button('返回高地', () => {
      respawn()
      close()
    })
  } else {
    content.innerHTML =
      '金圈亮起时闪避，点攻击追击。轻点三连击，长按旋击。跑动自动收起装备，按住冲刺加速。<br>切弓后轻点快射，按住拖动瞄准，松开发射。闪避取消拉弓。<br>迎坡攀岩，空中再跳展翼，破甲后近身跳上巨兽。<br>WASD 移动，空格跳跃，J 攻击，K 格挡，Shift 闪避。<br>L 锁定，R 冲刺，Q 换武器，E 拾取，B 背包，M 地图。'
    button('实景拍照', photo.start)
    button('离线与更新', () => panel('offline'))
    button('休息到雨季午后', () => rest(15))
    button('休息到清晨', () => rest(7))
    button('休息到夜晚', () => rest(21))
    function rest(hour: number) {
      close()
      if (
        air ||
        swim ||
        climb ||
        grip ||
        slash > 0 ||
        enemies.some((e) => e.alive && dist(e) < (e === boss ? 26 : 9))
      ) {
        message('请在安全地面休息')
        return
      }
      save.clock = hour * 30
      energy = 100
      store()
      message(hour === 15 ? '午后阵雨' : hour === 7 ? '晨光初现' : '星夜降临')
    }
    const qualityButton = document.createElement('button')
    const label = () =>
      (qualityButton.textContent = '画质 · ' + profiles[quality])
    qualityButton.onclick = () => {
      quality = (quality + 1) % 3
      sampleTime = frames = lowWindows = highWindows = 0
      resolution = 1
      detail = quality
      try {
        localStorage.setItem('wilds.graphics', String(quality))
      } catch {}
      worldDetail(detail)
      resize()
      label()
      qualityButton.title = '角色精度会在重新载入时更新'
      const note =
        document.getElementById('lodNote') || document.createElement('div')
      note.id = 'lodNote'
      note.textContent =
        (quality === 0) === !!lan.scene.userData.studio
          ? '角色精度将在下次载入时更新'
          : ''
      content.append(note)
    }
    label()
    footer.append(qualityButton)
    button(battery ? '帧率 · 省电 30' : '帧率 · 自动', () => {
      battery = !battery
      try {
        localStorage.setItem('wilds.battery', battery ? '1' : '0')
      } catch {}
      last = sampleTime = frames = lowWindows = highWindows = 0
      panel('pause')
    })
    const assistButton = document.createElement('button')
    const labelAssist = () =>
      (assistButton.textContent = '辅助瞄准 · ' + assistNames[assist])
    assistButton.onclick = () => {
      assist = (assist + 1) % 3
      try {
        localStorage.setItem('wilds.aim', String(assist))
      } catch {}
      labelAssist()
    }
    labelAssist()
    footer.append(assistButton)
    content.append(
      document.createElement('br'),
      '0.32.2　' +
        (safeMode ? '兼容模式　' : '') +
        (lan.scene.userData.studio ? '精细角色' : '轻量角色') +
        '　' +
        textureMode +
        '　' +
        lastRate +
        ' FPS　' +
        screen.width +
        ' × ' +
        screen.height,
    )
    button(muted ? '开启音效' : '关闭音效', () => {
      toggle()
      close()
    })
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
  last = 0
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
  const tower = atTower()
  const lamp = wick(),
    atCamp = nearCamp()
  const seal = altar(),
    gate = gateReady()
  $('#take').hidden =
    !mounted &&
    !nearPony() &&
    !fishing() &&
    !nearBrush() &&
    !lamp &&
    !atCamp &&
    nearby < 0 &&
    !tower &&
    !seal &&
    !gate

  const icon = (id: string, name: string) =>
    $('#' + id + ' use').setAttribute('href', '#' + name)
  icon('attack', bow ? 'bow' : 'blade')
  icon('switch', bow ? 'blade' : 'bow')
  icon('jumpBtn', air ? 'wing' : 'jump')
  lockBtn.hidden = !locked && !enemies.some(lockable)
  lockBtn.textContent = locked ? '解锁' : '锁定'
  lockBtn.setAttribute('aria-pressed', String(!!locked))
  const target =
    locked ||
    enemies
      .filter(
        (e) =>
          e.alive && dist(e) < (e === boss ? 43 : e === sentinel ? 23 : 12),
      )
      .sort((a, b) => dist(a) - dist(b))[0]
  $('#place').hidden = !!target
  $('#enemy').hidden = !target
  if (target) {
    $('#enemy span').textContent =
      (target === trainer
        ? '暮刃 · 对练'
        : [
            '青团兽',
            '赤牙兽',
            '暮翼兽',
            ePhase(),
            sentinel.hp <= 14 ? '苍风守望者 · 过载' : '苍风守望者',
          ][target.k]) +
      (target.broken > t ? ' · 破防' : target.wind > 0 ? ' · 危险' : '')
    $('#enemy i').style.width = (target.hp / target.total) * 100 + '%'
  }
  const [name, en] =
    dist(outpost) < 18
      ? ['长风驿站', 'GALE STATION']
      : dist(courtyard) < 17
        ? ['风庭遗迹', 'COURT OF WINDS']
        : y > 67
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
  $('#skyClock').textContent =
    forecast(save.clock) +
    ' · ' +
    temperature +
    '°C' +
    (exposure > 1 ? ' ⚠' : '') +
    (save.remaining > 0
      ? ' · ' + effects[save.buff] + Math.ceil(save.remaining) + 's'
      : '')
  const next = marks.find((o) => !save.seals.includes(o.id)) || shrineGate
  $('#quest span').textContent = range.active
    ? range.label()
    : feather.active
      ? feather.label()
      : course.active
        ? course.label()
        : save.contract === 1 && dist(camp) < 45
          ? save.lights.length === 3
            ? '松灯引路 · 回营交付'
            : '松灯引路 · ' + save.lights.length + '/3'
          : dist(courtyard) < 21
            ? (save.seals.length === 3
                ? '石拱 · 拾风羽'
                : '风印 ' +
                  save.seals.length +
                  '/3 · ' +
                  ('name' in next ? next.name : '')) +
              '　' +
              Math.round(dist(next)) +
              ' m'
            : tracking >= 0
              ? towers[tracking].name +
                '风塔 · ' +
                Math.round(dist(towers[tracking])) +
                ' m'
              : boss.alive
                ? '讨伐岩脊巨兽　' + Math.round(dist(boss)) + ' m'
                : '巨兽已击败 · 自由探索'
  $('#hits').hidden = t - lastHit > 0.96
  $('#trial span').textContent = dist(trainer) < 10 ? '重试' : '对练'
  if (t > notice) $('#notice').textContent = ''
  $('#hint').textContent = lamp
    ? '＋ 点亮松灯'
    : atCamp
      ? '＋ 营地篝火'
      : seal
        ? '＋ 点亮' + seal.name + '风印'
        : gate
          ? '＋ 挑战拾风羽'
          : nearby >= 0
            ? '＋ 拾取' + (pickups[nearby].type ? '风果' : '宝箱')
            : tower
              ? save.towers.includes(tower.id)
                ? '＋ 乘风升空'
                : '＋ 点亮' + tower.name + '风塔'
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
                            ? energy > 10
                              ? '跳跃攀上巨兽'
                              : '恢复体力后攀爬'
                            : '击碎外甲 · 解锁攀爬'
                          : t < 15 && dist(start) < 13
                            ? '向前跃下 · 再跳一次展开风翼'
                            : ''
  const freeFlight = glide && !course.active && !feather.active
  $('#sprint').classList.toggle(
    'gust',
    freeFlight && t >= gustReady && energy >= 18,
  )
  $('#sprint').setAttribute('aria-label', freeFlight ? '风翼冲刺' : '冲刺')
  if (freeFlight)
    $('#hint').textContent =
      '再次跳跃收翼 · ' +
      (t < gustUntil
        ? '乘风冲刺'
        : t < gustReady
          ? '恢复 ' + (gustReady - t).toFixed(1) + ' s'
          : '双箭头冲刺')
  if (freeFlight && !bow)
    $('#hint').textContent += diving ? ' · 俯冲' : ' · 按盾俯冲'
  if (wall && climb) $('#hint').textContent = '攀壁 · 向前翻上边缘 / 跳跃蹬离'
  const node = resource()
  if (node)
    $('#hint').textContent = node.tree
      ? '面向松树 · 用斧砍伐'
      : '面向晶簇 · 近战开采'
  if (fishing())
    $('#hint').textContent = biting
      ? '鱼上钩了 · 按 ＋ 收竿'
      : wild.waiting
        ? '等待咬钩…'
        : '＋ 抛竿钓鱼'
  if (nearBrush()) $('#hint').textContent = '＋ 点燃枯草 · 借热流升空'
  if (mounted || nearPony())
    $('#hint').textContent = mounted
      ? '＋ 下马 · 双箭头疾驰'
      : save.tamed
        ? '＋ 骑乘'
        : '＋ 喂风果驯服'
  if (!sight.hidden)
    $('#hint').textContent = attack
      ? held >= 0.8
        ? '满弓 · 松开发射'
        : '拉弓中 · 拖动瞄准'
      : '轻点快射 · 按住拖动瞄准'
  drawMap(map)
}
let sampleTime = 0,
  last = 0,
  frames = 0,
  lowWindows = 0,
  highWindows = 0
let booting = true
function frame(now: number) {
  requestAnimationFrame(frame)
  if (now - last < (battery ? 30 : 14)) return
  const wall = last ? (now - last) / 1000 : 1 / 60
  let dt = min(0.083, wall)
  last = now
  if (dialog.open) {
    photo.render()
    return
  }
  sampleTime += wall
  const elapsed = dt
  while (dt > 0 && !dialog.open) {
    const sub = min(dt, 1 / 60)
    if (freeze > 0) {
      freeze -= sub
    } else {
      const step =
        t < slowUntil
          ? sub * 0.38
          : freeSky() && bow && attack
            ? sub * 0.55
            : sub
      t += step
      simulate(step)
    }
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
  const moved = updateSun(x, z)
  if (moved) localShade(x, z)
  renderer.shadowMap.needsUpdate =
    moved ||
    !sun.shadow.map ||
    detail === 2 ||
    frames % (detail ? 2 : 3) === 0 ||
    frames === 1
  weather(save.clock, x, y, z, elapsed)
  skyLight(camera, skyState.value)
  player.updateSkin!()
  renderer.render(scene, camera)
  if (booting && !renderer.getContext().isContextLost()) {
    booting = false
    stage('frame')
    document.getElementById('loading')?.remove()
    startOffline((s) => message(s, 3))
  }
  frames++
  if (sampleTime > 3) {
    const fps = frames / sampleTime,
      under = battery ? 24 : 32,
      healthy = battery ? 28 : 54,
      next = clamp(
        resolution + (fps < under ? -0.12 : fps > healthy ? 0.035 : 0),
        0.6,
        1,
      )
    lastRate = Math.round(fps)
    if (next !== resolution) {
      resolution = next
      resize()
    }
    lowWindows = fps < under ? lowWindows + 1 : 0
    highWindows = fps > healthy && resolution > 0.88 ? highWindows + 1 : 0
    if (
      (lowWindows >= 2 && detail > 0) ||
      (highWindows >= 4 && detail < quality)
    ) {
      detail += lowWindows >= 2 ? -1 : 1
      worldDetail(detail)
      lowWindows = highWindows = 0
    }
    sampleTime = 0
    frames = 0
  }
}
stage('scene')
requestAnimationFrame(frame)
