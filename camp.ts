import * as T from 'three'
import { group, part, batch, shapes, scene, obstacles } from './art'
import { ground } from './terrain'
export const camp = { x: 142, z: 65, y: ground(142, 65), name: '松灯营地' }
export const lamps = [
  [136, 56],
  [148, 63],
  [144, 73],
].map(([x, z], id) => ({ x, z, id, y: ground(x, z) }))
export function makeCamp() {
  const scenery = new T.Group(),
    wood = 0x61382b,
    teal = 0x176269,
    gold = 0xedbe71
  const tent = group(scenery, 142, ground(142, 59), 59)
  for (const s of [-1, 1]) {
    part(tent, teal, s * 1.32, 1.36, 0, 3.87, 0.18, 4.4).rotation.z = -s * 0.81
    for (const z of [-2.16, 2.16]) {
      part(tent, wood, s * 1.31, 1.38, z, 4.55, 0.15, 0.16).rotation.z =
        -s * 0.81
      part(tent, gold, s * 1.31, 1.37, z + 0.1, 3.99, 0.11, 0.12).rotation.z =
        -s * 0.81
    }
    part(tent, 0xf2d79d, s * 1.42, 0.86, 2.05, 1.06, 2.85, 0.08).rotation.z =
      -s * 0.53
  }
  part(tent, wood, 0, 2.84, 0, 0.18, 0.17, 5.3)
  part(tent, 0x173743, 0, 0.85, -1, 2.14, 1.68, 0.2)
  for (const s of [-1, 0, 1])
    obstacles.push({ x: 142 + s * 1.5, z: 59, r: 1.04, h: 2.8 })
  for (const [x, z] of [
    [139, 61],
    [138, 62],
    [146, 61],
  ]) {
    const y = ground(x, z)
    part(scenery, 0x975938, x, y + 0.4, z, 1, 0.9, 1)
    for (const h of [0.12, 0.72])
      part(scenery, wood, x, y + h, z, 1.04, 0.13, 1.04)
    obstacles.push({ x, z, r: 0.52, h: 0.9 })
  }
  const hearth = group(scenery, 142, ground(142, 62.6), 62.6)
  for (let i = 0; i < 10; i++)
    part(
      hearth,
      0x665751,
      Math.cos(i * 0.628) * 0.72,
      0.07,
      Math.sin(i * 0.628) * 0.72,
      0.46,
      0.35,
      0.46,
      shapes.rock,
    )
  const fire = group(scene, 142, hearth.position.y, 62.6)
  for (let j = 0; j < 5; j++)
    part(
      fire,
      j === 0 ? -0xfff399 : -0xff912f,
      j === 0 ? 0 : 0.32 * Math.cos(j * 1.57),
      0.49,
      j === 0 ? 0 : 0.32 * Math.sin(j * 1.57),
      0.56,
      j === 0 ? 1.45 : 0.85,
      0.56,
      shapes.cone,
    )
  const lanterns = [...lamps, { x: 144, z: 61.7, y: ground(144, 61.7) }].map(
    (o) => {
      const post = group(scenery, o.x, o.y, o.z)
      part(post, wood, 0, 1.35, 0, 0.14, 2.92, 0.14)
      part(post, wood, 0, 2.65, 0, 1.8, 0.12, 0.13)
      for (const h of [1.67, 2.42])
        part(post, teal, 0, h, 0, 0.95, 0.2, 0.95, shapes.cyl)
      part(post, gold, 0, 1.45, 0, 0.16, 0.24, 0.16, shapes.gem)
      const light = part(
        scene,
        -0xffbe58,
        o.x,
        2.03 + o.y,
        o.z,
        0.8,
        0.65,
        0.8,
        shapes.cyl,
      )
      light.material = light.material.clone()
      return light
    },
  )
  const set = batch(scenery, 200)
  return (x: number, z: number, t: number, lit: number[]) => {
    const near = Math.hypot(x - 142, z - 65) < 112
    fire.visible = set.visible = near
    fire.scale.y = 0.82 + 0.12 * Math.sin(t * 9) + 0.13 * Math.cos(t * 15)
    fire.rotation.y = t
    lanterns.forEach((m, i) => {
      m.visible = near
      ;(m.material as T.MeshBasicMaterial).color.set(
        i === 3 ? 0xffbe58 : lit.includes(i) ? 0xffe69d : 0x48bcd2,
      )
    })
  }
}
