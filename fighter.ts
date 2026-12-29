import { bounded, stage, safeMode } from './boot'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { traveller } from './motion'
import { dressLan } from './lan'
import * as T from 'three'
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js'
import { scene, group, shadow } from './art'
import { flightGear } from './actors'
import { clamp, sin } from './terrain'

function localStorageSafeLow() {
  try {
    return localStorage.getItem('wilds.graphics') === '0'
  } catch {
    return false
  }
}
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
async function readRig(url: string, key: string, label: string, idle: number) {
  const controller = new AbortController()
  const response = await bounded(
    fetch(url, { signal: controller.signal }),
    idle,
    controller,
  )
  if (!response.ok) throw Error('HTTP ' + response.status)
  const reader = response.body?.getReader()
  if (!reader) return bounded(response.arrayBuffer(), idle, controller)
  const chunks: Uint8Array<ArrayBuffer>[] = []
  let bytes = 0
  // A slow link making progress should not restart a large download.
  while (true) {
    const { done, value } = await bounded(reader.read(), idle, controller)
    if (done) break
    chunks.push(value.slice())
    bytes += value.length
    stage(key, label + ' ' + Math.ceil(bytes / 1024) + ' KB')
  }
  const file = new Blob(chunks)
  if (!url.includes('.glb.bin')) return file.arrayBuffer()
  return new Response(
    file.stream().pipeThrough(new DecompressionStream('gzip')),
  ).arrayBuffer()
}
async function loadRig(key: string, name: string, label: string) {
  for (let attempt = 0; attempt < 2; attempt++) {
    const model = name === 'Lan100' && attempt ? 'Lan090' : name
    const status = model === 'Lan090' ? '轻量主角' : label
    stage(key, attempt ? '重试 · ' + status : status)
    const packed =
      import.meta.env.PROD &&
      !attempt &&
      document.getElementById('loading') &&
      typeof DecompressionStream === 'function'
    const url =
      './rig/' +
      model +
      '.glb' +
      (packed ? '.bin' : '') +
      (attempt ? '?retry=' + Date.now() : '')
    try {
      const data = await readRig(url, key, status, attempt ? 15000 : 10000)
      stage(key, '解析' + status)
      const asset = await bounded(loader.parseAsync(data, './rig/'), 12000)
      if (!asset.scene.getObjectByName(key === 'hero' ? 'Traveller' : 'hips'))
        throw Error('骨骼数据缺失')
      asset.scene.userData.studio = model === 'Lan100'
      stage(key)
      return asset
    } catch (err) {
      if (attempt)
        throw Error(
          status +
            '加载失败 · ' +
            model +
            ' · ' +
            (err instanceof Error ? err.message : '请检查网络'),
        )
    }
  }
  throw Error(label + '加载失败')
}
export const combatants = Promise.all([
  loadRig('Knight', 'Knight', '动作骨架'),
  loadRig('Rogue', 'Rogue', '对练角色'),
  loadRig(
    'hero',
    safeMode || localStorageSafeLow() ? 'Lan090' : 'Lan100',
    '精细主角',
  ),
])
const prefix = '1H_Melee_Attack_'
// Playback maps each blade's fastest travel to a readable contact window.
export const moves = [
  {
    name: prefix + 'Slice_Horizontal',
    length: 0.51,
    from: 0.19,
    to: 0.365,
    damage: 1,
    reach: 0.42,
  },
  {
    name: prefix + 'Slice_Diagonal',
    length: 0.56,
    from: 0.31,
    to: 0.51,
    damage: 1,
    reach: 0.52,
  },
  {
    name: prefix + 'Chop',
    length: 0.76,
    from: 0.49,
    to: 0.64,
    damage: 2,
    reach: 0.63,
  },
  {
    name: '2H_Melee_Attack_Spin',
    length: 1.14,
    from: 0.19,
    to: 0.63,
    damage: 3,
    reach: 0.62,
  },
  {
    name: prefix + 'Stab',
    length: 0.58,
    from: 0.196,
    to: 0.39,
    damage: 2,
    reach: 1.34,
  },
  {
    name: prefix + 'Chop',
    length: 0.59,
    from: 0.47,
    to: 0.65,
    damage: 3,
    reach: 0,
  },
]
export function phase(index: number, p: number) {
  const m = moves[index],
    a = index === 2 ? 0.42 : index === 3 ? 0.24 : 0.295,
    b = index === 3 ? 0.75 : a + 0.29
  const drive = clamp((p - a) / (b - a))
  return p < a
    ? m.from * (p / a) ** 1.17
    : p < b
      ? m.from + (drive - 0.074 * sin(drive * 2 * Math.PI)) * (m.to - m.from)
      : m.to + (1 - ((1 - p) / (1 - b)) ** 1.32) * (1 - m.to)
}
export function fighter(
  asset: GLTF,
  clips: T.AnimationClip[],
  parts: T.Object3D | null,
) {
  const foe = !parts
  const root = group(scene),
    body = asset.scene
  root.add(body)
  const obj = (n: string) => body.getObjectByName(n)!
  // Match the longer shins and thighs in the Blender bind pose, keeping
  // the original ground plane and weapon reach across every action.
  function retarget(name: string, y: number) {
    if (foe) return y
    return name === 'hips'
      ? y + 0.229
      : /^(lowerleg|foot)[lr]$/.test(name)
        ? y * 1.61
        : y
  }
  if (!foe)
    body.traverse((j) => {
      j.position.y = retarget(j.name, j.position.y)
    })
  const mixer = new T.AnimationMixer(body)
  // The sparring partner only needs five actions. Avoid building a second
  // copy of the entire animation library on mobile.
  if (foe)
    clips = clips.filter((c) =>
      ['Idle', 'Running_A', 'Hit_A', 'Death_A', moves[2].name].includes(c.name),
    )
  const actions = new Map(
    clips.map((c) => {
      const clip = c.clone()
      clip.tracks = clip.tracks.filter(
        (k) => !k.name.endsWith('.scale') && !!obj(k.name.split('.')[0]),
      )
      for (const track of clip.tracks)
        if (track.name.endsWith('.position')) {
          const joint = track.name.split('.')[0]
          for (let i = 1; i < track.values.length; i += 3)
            track.values[i] = retarget(joint, track.values[i])
        }
      const a = mixer.clipAction(clip)
      a.clampWhenFinished = true
      return [clip.name, a]
    }),
  )
  const sword = obj(foe ? 'Knife' : '1H_Sword') as T.Mesh
  const shield = obj('Badge_Shield')
  for (const n of [
    'Rectangle_Shield',
    'Spike_Shield',
    'Round_Shield',
    '1H_Sword_Offhand',
    '2H_Sword',
    'Knife_Offhand',
    '1H_Crossbow',
    '2H_Crossbow',
    'Throwable',
  ])
    obj(n)?.removeFromParent()
  body.scale.set(0.88, foe ? 1.19 : 1.055, 0.95)
  const flutter = foe ? null : dressLan(body, obj, parts)
  if (foe) {
    obj('head').scale.setScalar(0.63)
    sword.scale.y = 1.62
    body.traverse((o) => {
      if (o instanceof T.Mesh) {
        o.castShadow = true
        o.frustumCulled = false
        const mat = (o.material = o.material.clone())
        mat.roughness = 0.46
        mat.metalness = 0.06
        mat.color.set(0xe79d94)
        if (o === sword) mat.emissive.set(0x8b2815)
      }
    })
  } else sword.scale.y = 1.17
  let time = 0,
    motion = 0
  const sh = shadow(scene, 0.56)
  const gear = foe ? null : flightGear(root)
  const travel = foe ? null : traveller(obj, sword, shield)
  // Restore the unmodified clip pose before advancing the mixer. Three may
  // skip writing constant tracks, so procedural offsets must not accumulate.
  const adjusted = foe
    ? []
    : [
        'hips',
        'upperlegl',
        'upperlegr',
        'lowerlegl',
        'lowerlegr',
        'footl',
        'footr',
        'chest',
        'head',
        'upperarml',
        'upperarmr',
        'lowerarml',
        'lowerarmr',
        'wristl',
        'wristr',
        'handl',
        'handr',
      ].map((key) => {
        const joint = obj(key)
        return { joint, base: joint.quaternion.clone() }
      })
  // Filter the clip before terrain IK. Keep the original mixer values separate
  // so constant animation tracks never feed a filtered pose back into the rig.
  const legs = adjusted
    .filter(({ joint }) => /^(upperleg|lowerleg|foot)[lr]$/.test(joint.name))
    .map(({ joint }) => ({ joint, filtered: joint.quaternion.clone() }))
  const hips = obj('hips')
  let rawY = hips.position.y,
    filteredY = rawY,
    wasRunning = false
  let active: T.AnimationAction | undefined
  function pose(dt: number, name: string, speed = 1, progress?: number) {
    const a = actions.get(name)!
    if (a !== active) {
      const fade =
        name.startsWith('1H_') || name.startsWith('2H_')
          ? 0.056
          : name === 'Idle' || name === 'Running_A'
            ? 0.135
            : 0.083
      // Keep the same planted foot across gait changes.
      const gait = /^(Walking|Running)_/
      const phase =
        active && gait.test(active.getClip().name) && gait.test(name)
          ? active.time / active.getClip().duration
          : 0
      if (active) active.fadeOut(fade)
      a.reset()
        .setEffectiveWeight(1)
        .setLoop(progress === undefined ? T.LoopRepeat : T.LoopOnce, Infinity)
        .fadeIn(active ? fade : 0.001)
        .play()
      a.time = phase * a.getClip().duration
      active = a
    }
    a.paused = progress !== undefined
    if (progress !== undefined)
      a.time = clamp(progress, 0, 0.9999) * a.getClip().duration
    a.timeScale = speed
    for (const { joint, base } of adjusted) joint.quaternion.copy(base)
    if (flutter) hips.position.y = rawY
    mixer.update(dt)
    for (const { joint, base } of adjusted) base.copy(joint.quaternion)
    if (flutter) {
      rawY = hips.position.y
      const running = name === 'Running_A' || name === 'Running_B'
      const blend =
        running && wasRunning
          ? 1 - Math.exp(-dt * (name === 'Running_B' ? 29 : 24))
          : 1
      for (const { joint, filtered } of legs) {
        if (blend === 1) filtered.copy(joint.quaternion)
        else joint.quaternion.copy(filtered.slerp(joint.quaternion, blend))
      }
      filteredY += (rawY - filteredY) * blend
      hips.position.y = filteredY
      wasRunning = running
      time += dt
      motion +=
        ((name === 'Idle' || name === 'Blocking' ? 0 : 1) - motion) *
        (1 - Math.exp(-dt * 8))
      flutter.update(time, motion)
    }
  }
  return {
    root,
    body,
    gear,
    sh,
    sword,
    shield,
    pose,
    obj,
    travel,
    updateSkin: flutter?.updateSkin,
    express: flutter?.express,
  }
}

const count = 13
export class Blade {
  base = new T.Vector3()
  tip = new T.Vector3()
  oldBase = new T.Vector3()
  oldTip = new T.Vector3()
  private buffer = new Float32Array(count * 6)
  private mesh: T.Mesh<T.BufferGeometry, T.MeshBasicMaterial>
  private inner = new T.Vector3()
  private samples = 0
  constructor() {
    const geo = new T.BufferGeometry(),
      indices = [],
      colors = []
    for (let i = 0; i < count; i++) {
      const k = 2 * i,
        f = (1 - i / count) ** 2
      colors.push(0.22 * f, 0.08 * f, 0.03 * f, f, 0.94 * f, 0.63 * f)
      if (i > 0) indices.push(k - 2, k - 1, k, k, k - 1, k + 1)
    }
    geo.setIndex(indices)
    geo.setAttribute('position', new T.BufferAttribute(this.buffer, 3))
    geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
    this.mesh = new T.Mesh(
      geo,
      new T.MeshBasicMaterial({
        side: T.DoubleSide,
        transparent: true,
        depthWrite: false,
        vertexColors: true,
        blending: T.AdditiveBlending,
      }),
    )
    this.mesh.frustumCulled = false
    this.mesh.visible = false
    scene.add(this.mesh)
  }
  sample(sword: T.Object3D, on: boolean, dt: number) {
    this.oldBase.copy(this.base)
    this.oldTip.copy(this.tip)
    sword.updateWorldMatrix(true, false)
    this.base.set(0, 0.18, 0).applyMatrix4(sword.matrixWorld)
    this.tip
      .set(0, sword.userData.tip ?? 1.41, 0)
      .applyMatrix4(sword.matrixWorld)
    if (on) {
      this.buffer.copyWithin(6, 0)
      this.inner.copy(this.base).lerp(this.tip, 0.42).toArray(this.buffer)
      this.tip.toArray(this.buffer, 3)
      this.samples = Math.min(count, this.samples + 1)
      this.mesh.geometry.setDrawRange(0, (this.samples - 1) * 6)
      this.mesh.geometry.attributes.position.needsUpdate = true
      this.mesh.material.opacity = 1.35
      this.mesh.visible = true
    } else {
      this.samples = 0
      this.mesh.material.opacity -= dt * 8.2
      if (this.mesh.material.opacity <= 0) this.mesh.visible = false
    }
  }
  // Two triangles span the swept blade between fixed simulation substeps.
  contact(target: T.Vector3, r: number) {
    const tri = new T.Triangle(this.oldBase, this.oldTip, this.tip),
      p = new T.Vector3()
    tri.closestPointToPoint(target, p)
    if (p.distanceToSquared(target) <= r * r) return p
    tri.set(this.oldBase, this.tip, this.base).closestPointToPoint(target, p)
    return p.distanceToSquared(target) <= r * r ? p : null
  }
}
