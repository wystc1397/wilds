import * as T from 'three'
import { scene, group, part, shapes } from './art'
import { ground } from './terrain'
export const pier = { x: 119, z: 92, y: ground(119, 92), name: '浅溪钓台' }
export function wildlife() {
  const animals = [
    [105, 86],
    [100, 88],
    [96, 84],
    [112, 89],
    [109, 66],
  ].map(([x, z], i) => {
    const m = group(scene)
    const fur = i % 2 ? 0xa36842 : 0xe7ce9f
    part(m, fur, 0, 0.33, 0, 0.53, 0.62, 0.93, shapes.rock)
    part(m, fur, 0, 0.61, 0.37, 0.52, 0.47, 0.51, shapes.rock)
    part(m, 0xfff6e4, 0, 0.42, -0.45, 0.28, 0.26, 0.28, shapes.rock)
    for (const s of [-1, 1]) {
      part(
        m,
        fur,
        0.1 * s,
        0.93,
        0.31,
        0.119,
        0.53,
        0.12,
        shapes.rock,
      ).rotation.z = -s * 0.22
      part(m, 0x1c1820, 0.18 * s, 0.66, 0.51, 0.071, 0.079, 0.08, shapes.rock)
    }
    return { m, x, z, again: 0, phase: i }
  })
  const bob = part(
    scene,
    -0xff8524,
    121,
    0.15,
    96,
    0.34,
    0.54,
    0.34,
    shapes.gem,
  )
  const stand = group(scene, 120.35, ground(120.35, 92), 92)
  part(stand, 0x68442b, 0, 0.5, 0, 0.16, 1.35, 0.16, shapes.cyl)
  const rod = part(stand, 0xb07c49, 0, 1.55, 1.55, 0.07, 0.07, 3.55)
  rod.rotation.x = -0.32
  const line = part(stand, -0xfde8ac, 0, 1, 3.22, 0.018, 1, 0.018)
  bob.position.set(120.35, 0, 95.22)
  let bite = -1
  const spot = new T.Vector3()
  return {
    nearest(x: number, z: number) {
      return Math.hypot(x - pier.x, z - pier.z) < 3.1
    },
    get waiting() {
      return bite > 0
    },
    get animals() {
      return animals
    },
    use(t: number) {
      if (bite < 0) {
        bite = t + 1.6 + Math.random() * 1.4
        return 'cast'
      }
      const caught = t >= bite && t <= bite + 1.55
      bite = -1
      return caught ? 'caught' : 'early'
    },
    tick(x: number, z: number, t: number, dt: number) {
      if (!this.nearest(x, z) || t > bite + 1.55) bite = -1
      stand.visible = Math.hypot(x - 119, z - 92) < 65
      bob.visible = line.visible = stand.visible && bite > 0
      bob.position.y =
        0.15 +
        0.09 * Math.sin(t * 4) +
        (bite > 0 && t >= bite ? 0.36 * Math.abs(Math.sin(t * 16)) : 0)
      line.scale.y = stand.position.y + 2.1 - bob.position.y
      line.position.y = 2.1 - line.scale.y / 2
      for (const o of animals) {
        const p = o.m.position
        o.m.visible = t > o.again && Math.hypot(o.x - x, o.z - z) < 46
        if (!o.m.visible) continue
        const alarm = Math.hypot(x - p.x, z - p.z) < 3.5
        o.phase += dt * (alarm ? 2.35 : 0.44)
        const a = o.phase
        p.set(o.x + 2.2 * Math.sin(a), 0, o.z + 1.58 * Math.cos(a))
        p.y = ground(p.x, p.z) + 0.24 * Math.max(0, Math.sin(a * 9))
        o.m.rotation.y = Math.atan2(2.2 * Math.cos(a), -1.58 * Math.sin(a))
      }
      return bite > 0 && t >= bite
    },
    hunt(line: T.Line3, t: number) {
      for (const o of animals) {
        if (!o.m.visible) continue
        spot.copy(o.m.position)
        spot.y += 0.45
        if (
          line
            .closestPointToPoint(spot, true, new T.Vector3())
            .distanceTo(spot) < 0.65
        ) {
          o.again = t + 75
          o.m.visible = false
          return true
        }
      }
      return false
    },
  }
}
