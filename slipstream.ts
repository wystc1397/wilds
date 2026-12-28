import * as T from 'three'

// Tapered ribbons share a draw call and travel in the wings' local coordinates.
export function slipstream(wings: T.Object3D) {
  const geo = new T.BufferGeometry()
  const positions: number[] = [],
    colors: number[] = []
  for (const side of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const x = side * (2.25 - i * 0.46),
        y = -0.06 * x * x
      const start = -0.24 - i * 0.2,
        end = start - 2.1 - (i % 2)
      positions.push(
        x - 0.07,
        y,
        start,
        x + 0.07,
        y,
        start,
        x * 1.07,
        y + 0.4,
        end,
      )
      colors.push(0.35, 0.86, 1, 0.8, 1, 1, 0, 0, 0)
    }
  }
  geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  const mat = new T.MeshBasicMaterial({
    transparent: true,
    vertexColors: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
    side: T.DoubleSide,
  })
  const stream = new T.Mesh(geo, mat)
  wings.add(stream)
  return (strength: number) => {
    stream.visible = strength > 0
    mat.opacity = 0.88 * strength
    stream.scale.z = 0.4 + strength
  }
}
