import * as T from 'three'
import { tunic } from './tunic'
export const outfits = [
  ['流沙', '#ffdfaa', '#155163', '#ffc441'],
  ['霜海', '#27384b', '#8bdbec', '#79ceff'],
  ['青岚', '#d3ead3', '#26614f', '#40c5aa'],
  ['暮星', '#352849', '#f1bc73', '#af94f8'],
]
// Keep original vertex colours to allow unlimited changes without cumulative tinting.
export function tailor(body: T.Object3D, parts: T.Object3D) {
  const coat = body.getObjectByName('Coat') as T.Mesh<
    T.BufferGeometry,
    T.MeshBasicMaterial
  >
  const layers = ['Traveller', 'Sash'].map((name) => {
    const color = (parts.getObjectByName(name) as T.Mesh).geometry.getAttribute(
      'color',
    )
    const original = color.clone()
    const pieces: number[] = []
    for (let i = 0; i < color.count; i++) {
      const r = color.getX(i),
        g = color.getY(i),
        b = color.getZ(i)
      if (
        name === 'Sash' ||
        (r > 0.54 && g > 0.23 && b < 0.09 && g / r > 0.32 && g / r < 0.61)
      )
        pieces.push(i)
    }
    return { color, original, pieces }
  })
  let current = 0
  return (id: number) => {
    if (current === id) return
    current = id
    const [, base, trim, scarf] = outfits[id]
    const fabric = tunic(!!parts.userData.studio, base, trim)
    coat.material.map?.dispose()
    coat.material.map = fabric.map
    fabric.dispose()
    const tint = new T.Color(scarf)
    for (const { original, color, pieces } of layers) {
      for (const i of pieces) {
        const v = original.getX(i)
        if (id === 0) color.setXYZ(i, v, original.getY(i), original.getZ(i))
        else {
          const light = 0.55 * v + 0.85 * original.getY(i)
          color.setXYZ(
            i,
            Math.min(1, tint.r * light),
            Math.min(1, tint.g * light),
            Math.min(1, tint.b * light),
          )
        }
      }
      color.needsUpdate = true
    }
  }
}
