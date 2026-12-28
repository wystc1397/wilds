import * as T from 'three'
import { scene, part, group, batch, shapes } from './art'
import { ground } from './terrain'
export const rangeStart = {
  x: 130,
  z: 67,
  y: ground(130, 67),
  name: '松林靶场',
}
export function shootingRange() {
  const stands = new T.Group()
  for (const side of [-1, 1]) {
    const x = 130 + side * 6,
      y = ground(x, 52)
    part(stands, 0x673d26, x, y + 1.7, 52, 0.32, 4.7, 0.32)
    part(stands, 0x147178, x, y + 3, 52, 1.4, 1.85, 0.1)
    part(stands, 0xffd286, x, y + 3, 52.07, 0.7, 0.7, 0.12).rotation.z =
      Math.PI / 4
  }
  part(stands, 0x5c3926, 130, rangeStart.y + 2, 51.8, 12.4, 0.13, 0.15)
  batch(stands)
  const target = group(scene)
  const disk = new T.CircleGeometry(1, 36)
  ;[0x673321, 0xffe5b6, 0x12586a, 0xffdf9b, 0x126069, 0xffbb27].forEach(
    (c, i) => {
      const r = [1.52, 1.43, 1.25, 1, 0.78, 0.57][i]
      part(target, c, 0, 0, i * 0.012, r, r, 1, disk)
    },
  )
  part(target, 0xa46b38, 0, 0, -0.09, 2.88, 0.16, 2.88, shapes.cyl).rotation.x =
    Math.PI / 2
  const pos = target.position
  pos.set(130, rangeStart.y + 2, 52)
  let time = 0,
    score = 0,
    session = 0
  return {
    get active() {
      return time > 0
    },
    get session() {
      return time > 0 ? session : 0
    },
    get score() {
      return score
    },
    get position() {
      return pos
    },
    label() {
      return '松林靶场 · ' + score + ' 分　' + Math.ceil(time) + ' s'
    },
    start() {
      time = 20
      score = 0
      session++
      pos.x = 130
    },
    stop() {
      time = 0
      pos.x = 130
    },
    tick(dt: number) {
      if (time <= 0) return false
      time = Math.max(0, time - dt)
      pos.x = 130 + 4.1 * Math.sin((20 - time) * 0.92)
      if (time === 0) {
        this.stop()
        return true
      }
      return false
    },
    cross(a: T.Vector3, b: T.Vector3, round: number) {
      if (!time || round !== session || a.z <= pos.z || b.z > pos.z) return 0
      const point = a.clone().lerp(b, (a.z - pos.z) / (a.z - b.z))
      const d = point.distanceTo(pos)
      const points = d < 0.57 ? 3 : d < 1.44 ? 1 : 0
      score += points
      return points
    },
  }
}
