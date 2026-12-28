import { scene, part, group, shapes } from './art'
import { ground } from './terrain'
export function grove() {
  return [
    [99, 80],
    [98, 77],
    [96, 75],
    [101, 83],
    [102, 85],
    [110, 85],
    [114, 87],
    [118, 84],
  ].map(([x, z], id) => {
    const y = ground(x, z),
      tree = id < 3 || id === 6
    const m = group(scene, x, y, z)
    if (tree) {
      part(m, 0x795137, 0, 1.75, 0, 0.54, 3.8, 0.54, shapes.cyl)
      for (let j = 0; j < 3; j++)
        part(
          m,
          [0x376b45, 0x608f46, 0x9bb94e][j],
          0,
          2.4 + j * 0.84,
          0,
          3.6 - j * 0.66,
          2.74,
          3.6 - j * 0.66,
          shapes.cone,
        )
      part(m, 0xc69153, 0, 0.62, 0, 0.6, 0.13, 0.6, shapes.cyl)
    } else {
      part(m, 0x36485b, 0, 0.36, 0, 1.94, 1.6, 1.83, shapes.rock)
      for (let i = -1; i <= 1; i++)
        part(
          m,
          i === 0 ? -0x58e2fe : 0x28acca,
          0.39 * i,
          0.94,
          0,
          0.46,
          i ? 1.16 : 1.83,
          0.57,
          shapes.gem,
        ).rotation.z = -i * 0.52
    }
    return { m, id, x, y, z, tree, health: 2, felled: -10 }
  })
}
