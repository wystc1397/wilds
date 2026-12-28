import * as T from 'three'
import { group, part, scene, shadow, shapes } from './art'
import { ground } from './terrain'
export const pasture = { name: '长风马场', x: 96, z: 84, y: ground(96, 84) }
export function pony() {
  const root = group(scene, 96, ground(96, 81.8), 81.8),
    body = group(root)
  const bay = 0xa45b34,
    dark = 0x38232b,
    cream = 0xffdfb0,
    leather = 0x583427,
    brass = 0xffbf46
  const round = new T.SphereGeometry(0.5, 12, 9)
  function oval(
    g: T.Object3D,
    color: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
  ) {
    return part(g, color, x, y, z, w, h, d, round)
  }
  oval(body, bay, 0, 1.04, 0, 0.85, 0.87, 1.9)
  oval(body, bay, 0, 1.04, -0.6, 0.87, 0.9, 0.9)
  const neck = group(body, 0, 1.12, 0.61)
  oval(neck, bay, 0, 0.37, 0.22, 0.53, 1.15, 0.62).rotation.x = 0.49
  oval(neck, dark, 0, 0.46, 0.03, 0.3, 1.13, 0.38).rotation.x = 0.5
  oval(neck, bay, 0, 0.86, 0.61, 0.51, 0.55, 0.87).rotation.x = 0.41
  oval(neck, dark, 0, 0.67, 0.96, 0.45, 0.39, 0.45)
  oval(neck, cream, 0, 0.91, 0.89, 0.13, 0.42, 0.22).rotation.x = -0.65
  oval(neck, leather, 0, 0.72, 0.87, 0.48, 0.41, 0.12).rotation.x = 0.42
  const tail = group(body, 0, 1.22, -0.94)
  oval(tail, dark, 0, -0.4, -0.19, 0.29, 1.1, 0.32).rotation.x = 0.31
  const legs: { leg: T.Group; knee: T.Group; sign: number; front: number }[] =
    []
  for (const s of [-1, 1]) {
    part(
      neck,
      bay,
      s * 0.15,
      1.2,
      0.48,
      0.16,
      0.36,
      0.22,
      shapes.cone,
    ).rotation.z = -s * 0.28
    oval(neck, dark, s * 0.237, 0.92, 0.71, 0.066, 0.106, 0.1)
    oval(neck, cream, s * 0.262, 0.94, 0.73, 0.022, 0.03, 0.03)
    part(body, 0x185661, s * 0.32, 1.19, -0.09, 0.25, 0.54, 0.84).rotation.z =
      s * 0.23
    part(body, brass, s * 0.446, 1, -0.09, 0.044, 0.07, 0.84)
    for (const front of [-1, 1]) {
      const leg = group(root, s * 0.25, 0.97, 0.6 * front)
      oval(leg, bay, 0, -0.17, 0, 0.33, 0.72, 0.35)
      const knee = group(leg, 0, -0.46, 0)
      oval(knee, cream, 0, -0.215, 0, 0.157, 0.56, 0.16)
      part(knee, dark, 0, -0.46, 0.026, 0.19, 0.14, 0.26, shapes.cyl)
      legs.push({ leg, knee, sign: s * front, front })
    }
  }
  oval(body, leather, 0, 1.41, -0.09, 0.84, 0.21, 0.76)
  const shade = shadow(scene, 1.12)
  root.rotation.y = 1.19
  let cycle = 0
  return {
    root,
    tick(
      x: number,
      y: number,
      z: number,
      a: number,
      ride: boolean,
      speed: number,
      t: number,
      dt: number,
    ) {
      if (ride) {
        root.position.set(x, y, z)
        root.rotation.y = Math.PI - a
      }
      shade.visible = root.visible =
        Math.hypot(x - root.position.x, z - root.position.z) < 78
      if (!root.visible) return 0
      shade.position.copy(root.position)
      shade.position.y += 0.06
      const pace = ride ? speed : 0
      cycle += dt * (5 + 8 * pace)
      body.position.y = Math.sin(cycle * 2) * 0.056 * pace
      for (const { leg, knee, sign, front } of legs) {
        const stride = Math.sin(cycle) * sign
        leg.rotation.x = stride * pace * 0.59
        knee.rotation.x =
          Math.max(0, sign * Math.cos(cycle)) * pace * 0.72 * front
      }
      neck.rotation.x = 0.08 * Math.sin(t * 2.2) + 0.07 * pace * Math.sin(cycle)
      tail.rotation.z = 0.19 * Math.sin(t * 3.2)
      tail.rotation.x = 0.22 + 0.55 * pace
      return body.position.y
    },
  }
}
