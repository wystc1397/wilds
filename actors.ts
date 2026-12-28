import * as T from 'three'
import { group, part, scene, shapes, shadow } from './art'
import { PI, sin, cos, ground } from './terrain'
const { rock, cone, cyl, gem } = shapes
const navy = 0x18324a,
  gold = 0xf3ae40,
  red = 0xe93619,
  leather = 0x5e3426,
  linen = 0xffedc2
export function hero() {
  const root = group(scene),
    body = group(root),
    cape = group(body, 0, 1.48, -0.21)
  const arms = [],
    legs = []
  for (const s of [-1, 1]) {
    const l = group(body, s * 0.157, 0.86),
      a = group(body, s * 0.347, 1.44)
    legs.push(l)
    arms.push(a)
    part(l, navy, 0, -0.24, 0, 0.238, 0.47, 0.26)
    part(l, leather, 0, -0.62, 0, 0.215, 0.42, 0.236)
    part(l, 0x9a5327, 0, -0.47, 0, 0.252, 0.115, 0.28)
    part(l, leather, 0, -0.78, 0.039, 0.24, 0.16, 0.36)
    part(a, 0x166578, 0, -0.185, 0, 0.21, 0.425, 0.24)
    part(a, linen, 0, -0.04, 0, 0.29, 0.285, 0.34, rock)
    part(a, leather, 0, -0.47, 0, 0.198, 0.33, 0.22)
    part(a, gold, 0, -0.364, 0, 0.223, 0.07, 0.241)
    part(a, 0xe59a68, 0, -0.656, 0, 0.18, 0.19, 0.21, rock)
  }
  part(body, 0x136577, 0, 1.19, 0, 0.562, 0.71, 0.35)
  part(
    body,
    0x12475d,
    0,
    0.87,
    0,
    0.73,
    0.51,
    0.5,
    new T.CylinderGeometry(0.38, 0.52, 1, 8),
  )
  part(body, leather, 0, 0.996, 0, 0.646, 0.13, 0.425)
  part(body, gold, 0, 1, 0.23, 0.16, 0.12, 0.04)
  part(body, 0xffbd88, 0, 1.797, 0, 0.54, 0.56, 0.5, rock)
  for (let s of [-1, 1])
    part(body, navy, s * 0.106, 1.78, 0.246, 0.054, 0.082, 0.022)
  part(body, 0x462432, 0, 1.99, -0.059, 0.716, 0.608, 0.676, rock)
  for (let i = 0; i < 11; i++) {
    const a = i * 0.571
    part(
      body,
      i % 2 ? 0x71332b : 0x532635,
      0.28 * sin(a),
      1.965 + 0.15 * cos(a),
      0.274 * cos(a),
      0.218,
      0.464,
      0.195,
      gem,
    ).rotation.z = 0.29 * sin(a) + 0.22
  }
  part(body, 0x462030, 0, 2.302, -0.135, 0.286, 0.329, 0.34, rock)
  part(body, gold, 0, 2.166, -0.121, 0.263, 0.094, 0.26, cyl)
  part(body, red, 0, 1.543, 0, 0.84, 0.3, 0.72, rock)
  for (let s of [-1, 1]) {
    const scarf = part(
      cape,
      s < 0 ? red : 0xff6225,
      s * 0.16,
      -0.48,
      -0.08,
      0.272,
      1.03,
      0.052,
    )
    scarf.rotation.z = s * 0.17
    part(cape, gold, s * 0.24, -0.886, -0.112, 0.272, 0.071, 0.052).rotation.z =
      s * 0.17
  }
  part(cape, gold, 0, -0.264, -0.147, 0.216, 0.216, 0.069).rotation.z = PI / 4
  part(cape, 0x164453, 0, -0.264, -0.19, 0.128, 0.128, 0.066).rotation.z =
    PI / 4
  for (const s of [-1, 1])
    part(
      cape,
      linen,
      s * 0.179,
      -0.233,
      -0.123,
      0.18,
      0.041,
      0.046,
    ).rotation.z = s * 0.62
  const shield = group(arms[1], 0.108, -0.43, 0)
  for (const [x, r, c] of [
    [0, 0.84, gold],
    [0.04, 0.74, navy],
    [0.08, 0.49, 0x229896],
    [0.12, 0.28, gold],
  ]) {
    part(shield, c, x, 0, 0, r, 0.09, r, cyl).rotation.z = PI / 2
  }
  const sword = group(arms[0], 0, -0.606, 0.07)
  part(sword, leather, 0, 0, 0, 0.065, 0.07, 0.49)
  part(sword, gold, 0, 0, 0.241, 0.42, 0.07, 0.107)
  part(sword, 0xe1faff, 0, 0, 0.799, 0.148, 0.054, 1.04)
  part(sword, 0x91cadd, 0.05, 0, 0.791, 0.054, 0.06, 1.05)
  part(sword, 0xe1ffff, 0, 0, 1.306, 0.146, 0.21, 0.052, cone).rotation.x =
    PI / 2
  sword.rotation.x = -0.37
  sword.rotation.y = -0.71
  const bow = group(arms[1], 0, -0.61, 0.09)
  for (const s of [-1, 1]) {
    part(bow, gold, 0, s * 0.418, -0.11, 0.055, 0.91, 0.072).rotation.x =
      -s * 0.42
    part(bow, linen, 0, s * 0.42, -0.31, 0.012, 0.84, 0.012)
  }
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
  const sh = shadow(scene, 0.69)
  return { root, body, arms, legs, cape, shield, bow, wings, sword, sh }
}
export function monster(kind: number) {
  const root = group(scene),
    body = group(root),
    limbs = [],
    boss = kind === 3
  const stone = 0x384054,
    pale = 0x686777,
    fire = -0xff5925
  if (boss) {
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
export function loot(x: number, z: number, type: number) {
  const g = group(scene, x, ground(x, z), z)
  if (type === 0) {
    part(g, leather, 0, 0.45, 0, 1.39, 0.82, 0.86)
    part(g, 0xb74a20, 0, 0.83, 0, 1.44, 0.34, 0.91)
    for (const s of [-1, 1]) part(g, gold, s * 0.5, 0.536, 0, 0.112, 1.01, 0.98)
    part(g, gold, 0, 0.63, 0, 0.23, 0.32, 1.06)
  } else {
    part(g, red, 0, 0.38, 0, 0.56, 0.58, 0.56, rock)
    part(g, 0x5ccb35, 0.11, 0.697, 0, 0.31, 0.144, 0.175, rock)
  }
  const spark = part(g, -0xffef8a, 0, 1.52, 0, 0.21, 0.38, 0.21, gem)
  return { g, spark, x, z, type }
}
