import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
export const weapons = ['树枝棍', '风纹剑', '伐木斧', '巡林枪']
function build(type: number) {
  const parts: T.BufferGeometry[] = []
  const wood = 0x653422,
    gold = 0xffbf58,
    metal = 0xb8dfea,
    edge = 0xe6f8ff,
    grip = 0x195565
  function add(
    c: number,
    x: number,
    y: number,
    w: number,
    h: number,
    d: number,
    shape: T.BufferGeometry = new T.BoxGeometry(),
  ) {
    const g = shape.index ? shape.toNonIndexed() : shape
    g.deleteAttribute('uv')
    g.scale(w, h, d).translate(x, y, 0)
    const a = new Float32Array(g.attributes.position.count * 3),
      color = new T.Color(c)
    for (let i = 0; i < a.length; i += 3) color.toArray(a, i)
    g.setAttribute('color', new T.BufferAttribute(a, 3))
    parts.push(g)
  }
  add(wood, 0, type === 3 ? 0.62 : 0.47, 0.085, type === 3 ? 2.06 : 1.53, 0.085)
  add(grip, 0, 0, 0.103, 0.36, 0.103)
  for (let j = 0; j < 4; j++) add(gold, 0, j * 0.11 - 0.17, 0.11, 0.022, 0.11)
  if (type === 1) {
    add(gold, 0, 0.22, 0.49, 0.08, 0.116)
    add(metal, 0, 0.75, 0.175, 1.02, 0.07)
    add(edge, 0, 1.33, 0.126, 0.2, 0.05, new T.ConeGeometry(1, 1, 4))
    add(grip, 0, 0.65, 0.024, 0.88, 0.081)
  } else if (type === 2) {
    add(metal, 0.07, 1.1, 0.55, 0.29, 0.17)
    add(edge, 0.34, 1.1, 0.13, 0.49, 0.07)
    add(gold, 0, 1.1, 0.18, 0.34, 0.203)
  } else {
    add(gold, 0, 1.51, 0.14, 0.19, 0.14)
    add(metal, 0, 1.79, 0.125, 0.32, 0.064, new T.OctahedronGeometry())
    add(grip, 0, 1.4, 0.38, 0.06, 0.104)
  }
  return mergeGeometries(parts)
}
export function arsenal(root: T.Object3D, sword: T.Mesh) {
  const original = sword.geometry
  const models = [original, build(1), build(2), build(3)]
  const targets: T.Mesh[] = []
  root.traverse((m) => {
    if (m instanceof T.Mesh && m.geometry === original) targets.push(m)
  })
  return (id: number) => {
    for (const m of targets) m.geometry = models[id]
    sword.userData.tip = [1.41, 1.43, 1.32, 2.11][id]
  }
}
