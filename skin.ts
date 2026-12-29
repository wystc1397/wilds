import * as T from 'three'

// Keep the hero's deforming surfaces independent of floating-point bone
// texture uploads. Both the outline and the shadow pass use the same vertices.
export function skinSurface(
  source: T.BufferGeometry,
  bones: T.Bone[],
  body: T.Object3D,
) {
  const geometry = new T.BufferGeometry()
  geometry.setIndex(source.index)
  for (const [key, attr] of Object.entries(source.attributes))
    if (!['position', 'normal', 'skinWeight', 'skinIndex'].includes(key))
      geometry.setAttribute(key, attr)
  const index = source.getAttribute('skinIndex'),
    weights = source.getAttribute('skinWeight')
  const count = index.count
  const ids = new Uint16Array(count * 4),
    w = new Float32Array(count * 4)
  const rest = new Float32Array(count * 3),
    normals = new Float32Array(count * 3)
  const p = source.getAttribute('position'),
    n = source.getAttribute('normal')
  const v = new T.Vector3()
  for (let i = 0; i < count; i++) {
    v.fromBufferAttribute(p, i).toArray(rest, i * 3)
    v.fromBufferAttribute(n, i).toArray(normals, i * 3)
    for (let j = 0; j < 4; j++) {
      ids[4 * i + j] = index.getComponent(i, j) * 16
      w[4 * i + j] = weights.getComponent(i, j)
    }
  }
  const pos = new T.BufferAttribute(rest.slice(), 3).setUsage(
    T.DynamicDrawUsage,
  )
  const nor = new T.BufferAttribute(normals.slice(), 3).setUsage(
    T.DynamicDrawUsage,
  )
  geometry.setAttribute('position', pos)
  geometry.setAttribute('normal', nor)
  const bind = bones.map((b) =>
    b.matrixWorld.clone().invert().multiply(body.matrixWorld),
  )
  const palette = new Float32Array(16 * bones.length)
  const inv = new T.Matrix4(),
    m = new T.Matrix4()
  function update() {
    inv.copy(body.matrixWorld).invert()
    for (let j = 0; j < bones.length; j++)
      m.multiplyMatrices(inv, bones[j].matrixWorld)
        .multiply(bind[j])
        .toArray(palette, 16 * j)
    for (let i = 0, k = 0; i < count; i++, k += 3) {
      const x = rest[k],
        y = rest[k + 1],
        z = rest[k + 2],
        a = normals[k],
        b = normals[k + 1],
        c = normals[k + 2]
      let px = 0,
        py = 0,
        pz = 0,
        nx = 0,
        ny = 0,
        nz = 0
      for (let j = i * 4; j < i * 4 + 4; j++) {
        const weight = w[j]
        if (!weight) continue
        const o = ids[j],
          d = palette
        px += weight * (d[o] * x + d[o + 4] * y + d[o + 8] * z + d[o + 12])
        py += weight * (d[o + 1] * x + d[o + 5] * y + d[o + 9] * z + d[o + 13])
        pz += weight * (d[o + 2] * x + d[o + 6] * y + d[o + 10] * z + d[o + 14])
        nx += weight * (d[o] * a + d[o + 4] * b + d[o + 8] * c)
        ny += weight * (d[o + 1] * a + d[o + 5] * b + d[o + 9] * c)
        nz += weight * (d[o + 2] * a + d[o + 6] * b + d[o + 10] * c)
      }
      pos.setXYZ(i, px, py, pz)
      nor.setXYZ(i, nx, ny, nz)
    }
    pos.needsUpdate = nor.needsUpdate = true
  }
  return { geometry, update }
}
