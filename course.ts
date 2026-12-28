import * as T from 'three'
import { scene } from './art'
import { ground } from './terrain'

const ring = new T.TorusGeometry(4.15, 0.115, 6, 48)
const current = new T.MeshBasicMaterial({ color: 0xffd763 })
const next = new T.MeshBasicMaterial({
  color: 0x65f6e0,
  transparent: true,
  opacity: 0.58,
  depthWrite: false,
})
const path = [-9, -7, -3, -3, -7, -10, -8]
export const launchHeight = ground(-9, 88) + 12
const gates = path.map((x, i) => {
  const mesh = new T.Mesh(ring, next)
  const z = 72 - i * 16
  mesh.position.set(x, launchHeight + 0.93 - ((86 - z) * 1.52) / 13.5, z)
  mesh.visible = false
  scene.add(mesh)
  return mesh
})
export const course = {
  active: false,
  index: 0,
  elapsed: 0,
  stop() {
    this.active = false
    for (const g of gates) g.visible = false
  },
  start() {
    this.stop()
    this.elapsed = this.index = 0
    this.active = true
    for (const [i, g] of gates.entries()) {
      g.visible = true
      g.material = i === 0 ? current : next
    }
  },
  label() {
    return (
      '穿环 ' +
      this.index +
      '/' +
      gates.length +
      ' · ' +
      (20 - this.elapsed).toFixed(1) +
      ' s'
    )
  },
  tick(dt: number, x: number, y: number, z: number, gliding: boolean) {
    if (!this.active) return
    this.elapsed += dt
    const g = gates[this.index],
      p = g.position
    if (!gliding || this.elapsed >= 20 || z < p.z - 1) {
      this.stop()
      return 'miss'
    }
    if (Math.abs(z - p.z) < 0.18 && Math.hypot(x - p.x, y + 1 - p.y) < 4.05) {
      g.visible = false
      this.index++
      if (this.index === gates.length) {
        this.stop()
        return 'win'
      }
      gates[this.index].material = current
      return 'gate'
    }
  },
}
