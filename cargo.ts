import * as C from 'cannon-es'
import { scene, group, part, shadow } from './art'
import { ground } from './terrain'

// Only the station's cargo needs a rigid-body simulation.
export function cargo() {
  const world = new C.World({
    gravity: new C.Vec3(0, -20, 0),
    allowSleep: true,
  })
  const data = Array.from({ length: 23 }, (_, i) =>
    Array.from({ length: 23 }, (_, j) => ground(84 + 2 * i, 98 - 2 * j)),
  )
  const land = new C.Body({
    mass: 0,
    shape: new C.Heightfield(data, { elementSize: 2 }),
  })
  land.position.set(84, 0, 98)
  land.quaternion.setFromEuler(-Math.PI / 2, 0, 0)
  world.addBody(land)
  const list = [
    [102, 77],
    [101, 77],
    [102, 78],
    [107, 77],
    [108, 77],
  ].map(([x, z], id) => {
    const mesh = group(scene)
    part(mesh, 0xa76332, 0, 0, 0, 0.91, 0.91, 0.91)
    for (const y of [-0.36, 0.36])
      part(mesh, 0x583729, 0, y, 0, 0.97, 0.11, 0.97)
    for (const s of [-1, 1])
      part(mesh, 0xd5904c, 0, 0, s * 0.46, 1.08, 0.13, 0.04).rotation.z = 0.77
    const body = new C.Body({
      mass: 1.5,
      shape: new C.Box(new C.Vec3(0.48, 0.48, 0.48)),
      linearDamping: 0.6,
      angularDamping: 0.75,
    })
    body.position.set(x, ground(x, z) + 0.53, z)
    world.addBody(body)
    return { id, mesh, body, x, z, shade: shadow(scene, 0.73) }
  })
  let pending = 0
  return (
    dt: number,
    x: number,
    y: number,
    z: number,
    smash: (id: number, bx: number, bz: number) => boolean,
    broken: number[],
  ) => {
    const close = Math.hypot(x - 105, z - 80) < 38
    if (close) {
      pending += Math.min(dt, 0.1)
      while (pending >= 1 / 60) {
        world.step(1 / 60)
        pending -= 1 / 60
      }
    }
    for (const box of list) {
      const { mesh, body, id } = box,
        p = body.position
      box.shade.visible = mesh.visible = close && !broken.includes(id)
      if (!mesh.visible) {
        if (broken.includes(id) && body.world) world.removeBody(body)
        continue
      }
      if (
        !Number.isFinite(p.x + p.y + p.z) ||
        Math.abs(p.y - ground(p.x, p.z)) > 2 ||
        Math.hypot(p.x - 105, p.z - 80) > 14
      ) {
        p.set(box.x, ground(box.x, box.z) + 0.6, box.z)
        body.quaternion.set(0, 0, 0, 1)
        body.velocity.setZero()
        body.angularVelocity.setZero()
        body.wakeUp()
      }
      box.shade.position.set(p.x, ground(p.x, p.z) + 0.055, p.z)
      mesh.position.set(p.x, p.y, p.z)
      mesh.quaternion.set(
        body.quaternion.x,
        body.quaternion.y,
        body.quaternion.z,
        body.quaternion.w,
      )
      const d = Math.hypot(x - p.x, z - p.z)
      if (Math.abs(y + 0.6 - p.y) > 1.4) continue
      if (d < 0.98) {
        body.wakeUp()
        body.velocity.set((p.x - x) * 4, body.velocity.y, (p.z - z) * 4)
      }
      if (d < 2.25 && smash(id, p.x, p.z)) {
        box.shade.visible = mesh.visible = false
        world.removeBody(body)
      }
    }
  }
}
