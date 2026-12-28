import * as T from 'three'
import { scene, part, batch, group, shapes, obstacles } from './art'
import { ground } from './terrain'

const hoop = new T.TorusGeometry(1, 0.055, 6, 36)
const stone = 0xd5c49f,
  shadow = 0x44516a,
  bronze = 0xd89b49,
  jade = 0x176764
export const launch = { x: 22, z: 100, y: ground(22, 100) }
export const courtyard = { x: 20, z: 110, y: ground(20, 110) }
export const marks = [
  { x: 14, z: 112, name: '暮云' },
  { x: 28, z: 104, name: '回响' },
  { x: 16, z: 98, name: '晨星' },
].map((o, i) => ({ ...o, id: i, y: ground(o.x, o.z) }))

// The decorative geometry is instanced. Only the seal cores and launch aura animate.
export function shrine() {
  const masonry = new T.Group()
  function column(x: number, z: number, top: number) {
    const base = ground(x, z),
      h = top - base
    const g = group(masonry, x, base, z)
    part(g, stone, 0, h * 0.5 - 0.3, 0, 0.95, h + 0.6, 0.95, shapes.cyl)
    for (const [v, w, d, c] of [
      [0.14, 1.6, 0.8, shadow],
      [0.62, 1.25, 0.17, bronze],
      [h - 0.78, 1.08, 0.65, jade],
      [h - 0.48, 1.16, 0.09, bronze],
      [h - 0.18, 1.45, 0.36, stone],
    ]) {
      part(g, c, 0, v, 0, w, d, w, shapes.cyl)
    }
    obstacles.push({ x, z, r: 0.59, h })
  }
  const top = launch.y + 5.85
  for (const s of [-1, 1]) {
    column(22 + s * 4, 100, top)
    column(22 + s * 4, 105, top - 1.3)
    part(
      masonry,
      stone,
      22 + s * 4,
      top - 0.98,
      102.5,
      0.82,
      0.62,
      5.6,
    ).rotation.x = 0.25
    for (let i = 0; i < 6; i++) {
      const a = ((i + 0.5) * Math.PI) / 12
      const piece = part(
        masonry,
        i === 5 ? bronze : stone,
        22 + s * 4 * Math.cos(a),
        top + 4 * Math.sin(a),
        100,
        1.04,
        1.03,
        1.1,
      )
      piece.rotation.z = s * a
    }
    const banner = group(masonry, 22 + s * 3.12, top, 100.15)
    part(banner, jade, 0, -1.58, 0, 0.9, 3.38, 0.08)
    for (const v of [-0.38, 0.38])
      part(banner, bronze, v, -1.58, 0.05, 0.046, 3.38, 0.04)
    part(banner, bronze, 0, -2.7, 0.06, 0.47, 0.47, 0.06).rotation.z =
      Math.PI / 4
  }
  part(masonry, bronze, 22, top + 1.56, 100, 1.45, 1.45, 1.45, hoop)
  part(masonry, -0xffdf8c, 22, top + 1.56, 100, 0.62, 1.55, 0.62, shapes.gem)
  const cores = marks.map((o) => {
    const g = group(masonry, o.x, o.y, o.z)
    for (const [h, w, c] of [
      [0.14, 1.52, shadow],
      [0.32, 1.26, bronze],
      [0.5, 0.96, jade],
    ])
      part(g, c, 0, h, 0, w, 0.26, w, shapes.cyl)
    part(g, bronze, 0, 1.66, 0, 1.03, 1.03, 1.03, hoop).rotation.y = Math.atan2(
      22 - o.x,
      106 - o.z,
    )
    const core = part(
      scene,
      -0xffcd55,
      o.x,
      o.y + 1.7,
      o.z,
      0.66,
      1.28,
      0.66,
      shapes.gem,
    )
    core.material = core.material.clone()
    return core
  })
  const aura = part(
    scene,
    -0x61ffec,
    22,
    launch.y + 0.5,
    100,
    2.05,
    2.05,
    2.05,
    hoop,
  )
  aura.rotation.x = Math.PI / 2
  // Set each paving stone against the local slope.
  for (let i = 0; i < 11; i++) {
    const z = 99.5 + i * 1.04
    for (let j = -1; j <= 1; j++) {
      const x = 22 + j * 1.08 + 0.05 * Math.sin(7 * i + j)
      const tile = part(
        masonry,
        (i + j) % 4 ? 0xbbb298 : 0x998f79,
        x,
        ground(x, z) - 0.08,
        z,
        1.02,
        0.34,
        0.98,
      )
      tile.rotation.x = Math.atan2(ground(x, z - 0.5) - ground(x, z + 0.5), 1)
      tile.rotation.z = Math.atan2(ground(x + 0.5, z) - ground(x - 0.5, z), 1)
    }
  }
  for (const o of marks) {
    for (let j = 0; j < 12; j++) {
      const a = (j * Math.PI) / 6,
        x = o.x + 1.7 * Math.cos(a),
        z = o.z + 1.7 * Math.sin(a)
      part(
        masonry,
        j % 3 ? stone : bronze,
        x,
        ground(x, z),
        z,
        0.4,
        0.29,
        0.74,
      ).rotation.y = -a
    }
  }
  const ruins = batch(masonry, 150)
  return (t: number, x: number, z: number, found: number[]) => {
    const near = Math.hypot(x - 22, z - 105) < 140
    ruins.visible = near
    aura.visible = near && found.length === 3
    aura.position.y = launch.y + 0.55 + 0.23 * Math.sin(t * 3)
    cores.forEach((core, i) => {
      core.visible = near
      if (!near) return
      core.rotation.y = t * 1.8 + i
      core.position.y = marks[i].y + 1.73 + 0.18 * Math.sin(t * 2 + i)
      ;(core.material as T.MeshBasicMaterial).color.set(
        found.includes(i) ? 0x54f6e0 : 0xffc854,
      )
    })
  }
}

// A score route. Missing a feather never ends a flight early.
export function featherRun() {
  const root = group(scene)
  const plumes = [0, 1, 5, 0, -4, -6, -1, 1, 5].map((dx, i) => {
    const z = 82 - i * 13
    const leaf = group(
      root,
      launch.x + dx,
      launch.y + 16 + 1 - ((98 - z) * 1.52) / 13.5,
      z,
    )
    part(leaf, -0xffe57b, 0, 0, 0, 2.65, 2.65, 2.65, hoop)
    const gem = part(leaf, -0xfff0b4, 0, 0, 0, 0.74, 1.95, 0.74, shapes.gem)
    gem.rotation.z = -0.42
    return leaf
  })
  root.visible = false
  let index = 0,
    count = 0,
    elapsed = 0
  return {
    get active() {
      return root.visible
    },
    get score() {
      return count
    },
    start() {
      index = count = elapsed = 0
      root.visible = true
      for (const p of plumes) p.visible = true
    },
    stop() {
      root.visible = false
    },
    label() {
      return '拾风羽　' + count + '/9　·　剩余 ' + (9 - index)
    },
    tick(dt: number, x: number, y: number, z: number, glide: boolean) {
      if (!root.visible) return
      elapsed += dt
      if (!glide || elapsed > 18) {
        root.visible = false
        return 'abort'
      }
      const p = plumes[index]
      p.rotation.z += dt
      if (z > p.position.z) return
      const hit = Math.hypot(x - p.position.x, y + 1 - p.position.y) < 2.65
      p.visible = false
      if (hit) count++
      if (++index === plumes.length) {
        root.visible = false
        return 'finish'
      }
      return hit ? 'score' : 'miss'
    },
  }
}
