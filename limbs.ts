import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

// Bake the four limb chains into one weighted draw batch. Local +Y points
// from each joint to the next in the KayKit bind pose.
export function skinLimbs(
  body: T.Object3D,
  bone: (key: string) => T.Object3D,
  pieces: Map<T.Object3D, T.BufferGeometry[]>,
  material: T.Material,
  outline: T.Material,
) {
  body.updateMatrixWorld(true)
  const inverse = body.matrixWorld.clone().invert()
  const batches: T.BufferGeometry[] = []
  const bones: T.Bone[] = []
  for (const side of ['l', 'r']) {
    for (const chain of [
      ['upperarm', 'lowerarm', 'wrist', 'hand'],
      ['upperleg', 'lowerleg', 'foot'],
    ]) {
      const joints = chain.map((name) => bone(name + side) as T.Bone)
      const first = bones.length
      bones.push(...joints)
      for (const [i, joint] of joints.entries()) {
        const geometry = mergeGeometries(pieces.get(joint)!)
        pieces.delete(joint)
        const points = geometry.attributes.position,
          indices = new Uint16Array(points.count * 4),
          weights = new Float32Array(points.count * 4)
        const length = joints[i + 1]?.position.y || 0
        const span = chain.length === 3 ? 0.065 : 0.045
        for (let v = 0; v < points.count; v++) {
          const y = points.getY(v)
          const parent = i > 0 && y < span
          const child = i + 1 < joints.length && y > length - span
          const blend =
            parent || child
              ? 0.42 *
                (1 -
                  T.MathUtils.smoothstep(parent ? y : length - y, -span, span))
              : 0
          indices[v * 4] = first + i
          indices[v * 4 + 1] = first + i + (parent ? -1 : child ? 1 : 0)
          weights[v * 4] = 1 - blend
          weights[v * 4 + 1] = blend
        }
        geometry.setAttribute('skinIndex', new T.BufferAttribute(indices, 4))
        geometry.setAttribute('skinWeight', new T.BufferAttribute(weights, 4))
        geometry.applyMatrix4(
          new T.Matrix4().multiplyMatrices(inverse, joint.matrixWorld),
        )
        batches.push(geometry)
      }
    }
  }
  const skeleton = new T.Skeleton(bones)
  const merged = mergeGeometries(batches)
  for (const mat of [material, outline]) {
    const mesh = new T.SkinnedMesh(merged, mat)
    body.add(mesh)
    mesh.bind(skeleton, body.matrixWorld)
    mesh.castShadow = mat === material
    mesh.frustumCulled = false
  }
}
