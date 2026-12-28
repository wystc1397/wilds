import { longbow } from './archery'
import * as T from 'three'
import { group, part, scene, shapes, shadow } from './art'
import { ground } from './terrain'
const { rock, cone, cyl, gem } = shapes
const navy = 0x18324a,
  gold = 0xf3ae40,
  red = 0xe93619,
  leather = 0x5e3426,
  linen = 0xffedc2
export function flightGear(body: T.Group) {
  const archery = longbow(body)
  const wings = group(body, 0, 2.27, 0)
  for (const s of [-1, 1]) {
    const wing = group(wings)
    wing.rotation.x = 0.18
    wing.scale.x = s
    for (let i = 0; i < 6; i++) {
      const x = 0.22 + i * 0.428
      part(
        wing,
        i === 1 || i === 5 ? red : i === 2 ? gold : linen,
        x,
        -0.066 * x * x,
        0.064 * x,
        0.445,
        0.066,
        1.78 - i * 0.211,
      ).rotation.z = -0.132 * x
    }
    part(wing, leather, 1.22, -0.184, 0.13, 2.7, 0.072, 0.094).rotation.z =
      -0.153
    part(wing, gold, 0.436, -0.396, 0, 0.062, 0.88, 0.062).rotation.z = -0.545
  }
  return { ...archery, wings }
}
export function monster(kind: number) {
  const root = group(scene),
    body = group(root),
    limbs = [],
    boss = kind === 3
  const stone = 0x384054,
    pale = 0x686777,
    fire = -0xff5925
  if (kind === 4) {
    // A floating bronze astrolabe around a suspended wind crystal.
    const jade = 0x246565,
      brass = 0xe6aa4e,
      light = -0x8bffff
    part(body, stone, 0, 1.37, 0, 2.26, 2.7, 1.78, gem)
    part(
      body,
      brass,
      0,
      1.63,
      0.62,
      1.24,
      1.24,
      0.64,
      new T.TorusGeometry(0.62, 0.09, 6, 30),
    )
    part(body, light, 0, 1.61, 0.92, 0.88, 1.49, 0.74, gem)
    for (const s of [-1, 1]) {
      const arm = group(body, s * 1.41, 1.88, 0)
      limbs.push(arm)
      for (let i = 0; i < 3; i++) {
        const feather = group(arm, s * i * 0.34, -i * 0.08, -i * 0.19)
        feather.rotation.z = -s * (0.2 + i * 0.31)
        part(
          feather,
          i === 1 ? brass : jade,
          0,
          0.29,
          0,
          0.68,
          2.46 - i * 0.37,
          0.88,
          gem,
        )
        part(feather, light, 0, 0.44, 0.29, 0.19, 1.15, 0.18, gem)
      }
      part(body, brass, s * 0.4, 2.62, 0, 0.24, 1.22, 0.35, cone).rotation.z =
        -s * 0.56
    }
    part(body, jade, 0, 2.35, 0, 1.77, 0.42, 1.55, cyl)
    part(body, brass, 0, 2.55, 0, 1.92, 0.1, 1.66, cyl)
    part(body, light, 0, 0.43, 0, 0.42, 0.78, 0.42, gem)
  } else if (boss) {
    part(body, stone, 0, 5.6, 0, 7.7, 6.1, 5.11, rock)
    part(body, pale, 0, 8, 0.61, 4.38, 3.385, 3.65, rock)
    part(body, 0x1d1c32, 0, 8, 2.245, 3.1, 0.973, 0.55)
    part(body, fire, 0, 8, 2.546, 2.4, 0.31, 0.18)
    part(body, -0xffea76, 0, 8, 2.65, 0.64, 1.1, 0.26, gem)
    for (let s of [-1, 1]) {
      part(body, pale, 2.01 * s, 9, 0, 1.12, 3.7, 1.3, cone).rotation.z =
        -s * 0.582
      part(body, stone, s * 2, 1.73, 0, 3.56, 4.14, 3.84, rock)
      part(body, 0x535260, s * 2, 0.72, 0.58, 3.6, 2.41, 4.34, rock)
      const arm = group(body, 4.36 * s, 6.83, 0)
      limbs.push(arm)
      part(arm, pale, 0, 0, 0, 4.3, 3.82, 4.58, rock)
      part(arm, 0x83a341, 0, 1.41, 0, 4.08, 1.23, 4.12, rock)
      part(arm, stone, s * 0.493, -2.68, 0, 2.58, 4.796, 2.91, rock)
      part(arm, fire, s * 0.59, -3.27, 0, 2.83, 0.52, 3.5, cyl)
      part(arm, pale, s * 0.57, -4.856, 0.15, 3.57, 3.5, 4, rock)
      for (let i = 0; i < 3; i++)
        part(
          body,
          0xa46c42,
          s * (1.12 + i * 0.42),
          4.36 + i * 0.76,
          2.12,
          0.91,
          0.55,
          0.78,
          rock,
        )
    }
    part(body, fire, 0, 5.86, 2.42, 1.72, 2.413, 1.01, gem)
    part(body, -0xffe684, 0, 5.88, 2.84, 0.84, 1.24, 0.52, gem)
    part(body, fire, 0, 7.18, -2.13, 2.8, 4.21, 2.59, gem)
  } else {
    const color = [0x37b6af, 0xac4134, 0x713591][kind]
    part(body, color, 0, 0.71, 0, 1.74, 1.53, 1.49, rock)
    for (const s of [-1, 1]) {
      part(
        body,
        0x251938,
        s * 0.29,
        0.81,
        0.64,
        0.29,
        0.22,
        0.14,
        rock,
      ).rotation.z = s * 0.29
      part(body, -0xffef80, s * 0.29, 0.84, 0.696, 0.124, 0.13, 0.094)
      part(
        body,
        linen,
        s * 0.49,
        1.354,
        0,
        0.29,
        0.73,
        0.311,
        cone,
      ).rotation.z = -s * 0.46
      if (kind === 2) {
        const wing = group(body, s * 0.66, 0.85, 0)
        limbs.push(wing)
        part(wing, navy, s * 0.65, 0, 0, 1.61, 0.72, 0.26, gem)
      }
      if (kind === 1)
        part(body, stone, s * 0.6, 0.29, 0.45, 0.5, 0.6, 0.63, rock)
    }
  }
  const sh = shadow(scene, boss ? 5.9 : 1)
  return { root, body, limbs, sh }
}

const lootPaint = new T.MeshStandardMaterial({
  vertexColors: true,
  roughness: 0.52,
})
export function loot(x: number, z: number, type: number, parts: T.Object3D) {
  const g = group(scene, x, ground(x, z), z)
  const model = parts.getObjectByName(type ? 'Windfruit' : 'Coffer') as T.Mesh
  const item = new T.Mesh(model.geometry, lootPaint)
  item.castShadow = true
  g.add(item)
  if (!type) {
    g.scale.setScalar(0.82)
    g.rotation.y = -0.32
  }
  const spark = part(g, -0xffef9b, 0, 1.42, 0, 0.099, 0.26, 0.11, gem)
  return { g, spark, x, z, type }
}
