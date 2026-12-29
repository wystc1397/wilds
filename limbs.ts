import { skinSurface } from './skin'
import * as T from 'three'

// Blender exports weights in skin-joint order. Reuse the animated rig by
// name so a new Blender export may freely reorder the skin's joint palette.
export function wardrobe(
  body: T.Object3D,
  bone: (name: string) => T.Object3D,
  parts: T.Object3D,
) {
  body.updateMatrixWorld(true)
  function mesh(name: string) {
    const src = parts.getObjectByName(name)
    if (!(src instanceof T.Mesh)) throw Error('Missing character mesh ' + name)
    return src
  }
  const updates: (() => void)[] = []
  function updateSkin() {
    body.updateWorldMatrix(true, true)
    for (const update of updates) update()
  }
  function wear(name: string, mat: T.Material, outline?: T.Material) {
    const src = mesh(name)
    if (!(src instanceof T.SkinnedMesh))
      throw Error('Missing weights for ' + name)
    const bones = src.skeleton.bones.map((b) => {
      const joint = bone(b.name)
      if (!(joint instanceof T.Bone)) throw Error('Missing joint ' + b.name)
      return joint
    })
    const { geometry, update } = skinSurface(src.geometry, bones, body)
    updates.push(update)
    for (const material of [mat, outline])
      if (material) {
        const cloth = new T.Mesh(geometry, material)
        cloth.name = name + (material === outline ? 'Outline' : '')
        body.add(cloth)
        cloth.frustumCulled = false
        cloth.castShadow = material === mat
      }
  }
  function rigid(name: string, joint: T.Object3D, offset = new T.Vector3()) {
    const g = mesh(name).geometry as T.BufferGeometry
    // Rigid attachments in the .blend are posed in bind space.
    const pos = joint.getWorldPosition(new T.Vector3())
    body.worldToLocal(pos).add(offset)
    g.translate(-pos.x, -pos.y, -pos.z)
    g.deleteAttribute('skinIndex')
    g.deleteAttribute('skinWeight')
    return g
  }
  return { wear, rigid, mesh, updateSkin }
}
