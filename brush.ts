import * as T from 'three'
import { scene, part, group, shapes, batch } from './art'
import { ground } from './terrain'
export function fireField() {
  const roots = new T.Group()
  const sites = Array.from({ length: 7 }, (_, i) => {
    const x = 109 + i * 1.3,
      z = 80 + Math.sin(i * 0.74),
      y = ground(x, z)
    const plant = group(roots, x, y, z)
    for (let j = 0; j < 9; j++) {
      const a = j * 2.4
      part(
        plant,
        j % 2 ? 0xcd983d : 0xe6c776,
        0.49 * Math.cos(a),
        0.34,
        0.48 * Math.sin(a),
        0.29,
        0.94,
        0.31,
        shapes.cone,
      ).rotation.z = 0.42 * Math.sin(a)
    }
    const fire = group(scene, x, y, z)
    for (let j = -1; j <= 1; j++)
      part(
        fire,
        j === 0 ? -0xffd952 : -0xff591c,
        j * 0.28,
        0.65,
        0,
        0.63,
        j === 0 ? 2 : 1.32,
        0.65,
        shapes.cone,
      )
    fire.visible = false
    return { x, z, y, fire, began: -100 }
  })
  const plants = batch(roots)
  function nearest(x: number, z: number) {
    return sites.find((o) => Math.hypot(o.x - x, o.z - z) < 1.85)
  }
  return {
    nearest,
    ignite(x: number, z: number, t: number) {
      const site = nearest(x, z)
      if (site && t - site.began > 12) site.began = t
    },
    tick(t: number, x: number, y: number, z: number, wet: boolean) {
      let warm = false,
        lift = false
      plants.visible = Math.hypot(x - 113, z - 80) < 92
      for (const o of sites) {
        if (wet) o.began = -100
        const age = t - o.began
        o.fire.visible = age < 5 && plants.visible
        if (age >= 5) continue
        o.fire.scale.y = 1 + 0.23 * Math.sin(t * 11 + o.x)
        o.fire.rotation.y = t * 3
        if (age > 0.83)
          for (const q of sites)
            if (t - q.began > 12 && Math.hypot(q.x - o.x, q.z - o.z) < 1.9)
              q.began = t
        if (Math.hypot(o.x - x, o.z - z) < 2.7) {
          warm ||= y < o.y + 1
          lift ||= y < o.y + 13
        }
      }
      return { warm, lift }
    },
  }
}
