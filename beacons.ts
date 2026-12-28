import * as T from 'three'
import { group, part, scene, shapes, batch } from './art'
import { ground } from './terrain'

const hoop = new T.TorusGeometry(1, 0.044, 5, 36)
export function windTowers() {
  const masonry = new T.Group()
  const towers = [
    { name: '风起', x: -9, z: 88 },
    { name: '琥珀', x: 96, z: 23 },
    { name: '镜湖', x: -128, z: -82 },
  ].map(({ name, x, z }, id) => {
    const y = ground(x, z)
    const g = group(masonry, x, y, z)
    for (const s of [-1, 1]) {
      part(g, 0x34475a, s * 1.85, 2.5, 0, 0.64, 7, 0.64)
      for (const h of [0.35, 4.9, 5.9])
        part(g, 0xe5b55b, s * 1.85, h, 0, 0.91, 0.24, 0.91)
      part(g, 0x2d9191, s * 1.85, 6.55, 0, 0.84, 1.24, 0.84, shapes.gem)
      part(g, 0x25878a, s * 2.4, 4.23, 0, 0.62, 2.2, 0.095)
      part(g, 0xffd591, s * 2.4, 3.42, 0, 0.64, 0.16, 0.12)
    }
    part(g, 0x394153, 0, 5.35, 0, 5.8, 0.4, 0.74)
    part(g, 0xeac17a, 0, 5.61, 0, 6, 0.14, 0.78)
    part(g, 0xeac17a, 0, 5.4, 0, 2, 2, 0.42, hoop)
    const orb = part(
      scene,
      -0xffcf60,
      x,
      y + 5.4,
      z,
      1.12,
      1.8,
      1.12,
      shapes.gem,
    )
    orb.material = orb.material.clone()
    const halo = part(scene, -0x68fff2, x, y, z, 1.58, 1.58, 1.58, hoop)
    halo.rotation.x = Math.PI / 2
    return { id, name, x, y, z, orb, halo }
  })
  batch(masonry, 180)
  return towers
}
