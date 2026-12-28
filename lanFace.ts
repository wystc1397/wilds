import * as T from 'three'

// Paint the facial features once in local face coordinates. Both profiles
// share the silhouette of the jaw, cheeks and nose with the front view.
function portrait(closed: boolean) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 512
  const c = canvas.getContext('2d')!
  c.scale(2, 2)
  c.fillStyle = '#ffcf99'
  c.fillRect(0, 0, 256, 256)
  c.translate(128, 0)
  const path = (color: string, d: string) => {
    c.fillStyle = color
    c.fill(new Path2D(d))
  }
  path(
    '#402821',
    'M-128 0 H128 V134 Q88 93 74 82 Q44 60 14 58 Q-58 66 -85 115 L-128 140 Z',
  )
  for (const side of [-1, 1]) {
    c.save()
    c.scale(side, 1)
    const blush = c.createRadialGradient(64, 183, 1, 64, 183, 29)
    blush.addColorStop(0, '#f2846366')
    blush.addColorStop(1, '#f2846300')
    c.fillStyle = blush
    c.fillRect(33, 154, 62, 60)
    path('#422620', 'M14 128 Q41 109 75 128 Q44 117 16 134 Z')
    if (closed) {
      path('#301c20', 'M16 161 Q40 173 76 154 Q47 181 16 161')
    } else {
      path('#fffcf3', 'M16 158 Q25 138 65 148 Q64 177 30 175 Z')
      c.save()
      c.clip(new Path2D('M16 158 Q25 138 65 148 Q64 177 30 175 Z'))
      const iris = c.createLinearGradient(0, 145, 0, 176)
      iris.addColorStop(0, '#21141b')
      iris.addColorStop(0.58, '#773c1a')
      iris.addColorStop(1, '#efa542')
      c.fillStyle = iris
      c.beginPath()
      c.ellipse(39, 157, 15, 19, 0, 0, Math.PI * 2)
      c.fill()
      c.strokeStyle = '#321e20'
      c.lineWidth = 2
      c.stroke()
      path('#24141b', 'M32 146 Q39 141 46 146 Q50 166 39 167 Q29 166 32 146')
      for (const [x, y, r] of [
        [39 - side * 8, 151, 4.5],
        [39 + side * 8, 167, 2],
      ]) {
        c.fillStyle = 'white'
        c.beginPath()
        c.arc(x, y, r, 0, Math.PI * 2)
        c.fill()
      }
      c.restore()
      path(
        '#291920',
        'M15 160 Q22 137 58 142 L71 141 L68 146 L69 147 Q68 157 62 161 L63 149 Q30 141 15 160',
      )
      path('#804330', 'M46 175 Q56 173 61 167 Q58 174 46 175')
      path('#bf774a', 'M20 142 Q38 131 56 137 Q35 134 20 142')
    }
    c.restore()
  }
  path('#bd7046', 'M1 172 L-4 186 L3 189 L-1 185 Z')
  path('#62332d', 'M-25 202 Q-7 208 25 200 Q6 211 -20 205 Z')
  path('#de915e', 'M-6 212 L8 211 L2 213 Z')
  const tex = new T.CanvasTexture(canvas)
  tex.colorSpace = T.SRGBColorSpace
  tex.anisotropy = 2
  return tex
}

export function face(head: T.Object3D) {
  // Height, half-width, depth at forehead/cheek, depth at ear.
  const rings = [
    [-0.01, 0.005, 0.156, 0.15],
    [0.002, 0.055, 0.184, 0.08],
    [0.038, 0.131, 0.212, 0.005],
    [0.08, 0.177, 0.222, -0.024],
    [0.113, 0.202, 0.229, -0.028],
    [0.122, 0.207, 0.23, -0.028],
    [0.14, 0.212, 0.231, -0.027],
    [0.177, 0.219, 0.23, -0.021],
    [0.22, 0.222, 0.224, -0.02],
    [0.275, 0.222, 0.217, -0.02],
    [0.31, 0.211, 0.202, -0.02],
    [0.351, 0.19, 0.176, -0.02],
    [0.383, 0.12, 0.118, -0.02],
    [0.399, 0.01, 0.04, -0.02],
  ]
  const pos: number[] = [],
    uv: number[] = [],
    idx: number[] = [],
    colors: number[] = []
  const steps = 64
  for (const [j, [y, w, front, base]] of rings.entries()) {
    for (let i = 0; i <= steps; i++) {
      const a = (i / steps - 0.5) * 2 * Math.PI,
        x = w * Math.sin(a),
        z = Math.cos(a)
      const nose =
        0.023 * Math.exp(-((x * x) / 0.00034 + (y - 0.118) ** 2 / 0.00075))
      pos.push(
        x,
        y,
        base + (z > 0 ? (front - base) * z ** 0.79 + nose : 0.142 * z),
      )
      uv.push(0.5 + (z > 0 ? x : Math.sign(x) * w) * 2, (y + 0.01) / 0.46)
      const shade = T.MathUtils.smoothstep(z, 0.12, 0.58)
      const chin = T.MathUtils.smoothstep(y, 0, 0.04)
      colors.push(
        0.75 + 0.25 * shade,
        0.52 + 0.48 * shade * chin,
        0.48 + 0.52 * shade * chin,
      )
      if (i && j) {
        const n = j * (steps + 1) + i
        idx.push(n - steps - 2, n - steps - 1, n, n - steps - 2, n, n - 1)
      }
    }
  }
  const geo = new T.BufferGeometry()
  for (const [name, data, size] of [
    ['position', pos, 3],
    ['uv', uv, 2],
    ['color', colors, 3],
  ] as const)
    geo.setAttribute(name, new T.Float32BufferAttribute(data, size))
  geo.setIndex(idx)
  geo.computeVertexNormals()
  const open = portrait(false),
    shut = portrait(true)
  const m = new T.MeshBasicMaterial({ map: open, vertexColors: true })
  const model = new T.Mesh(geo, m)
  model.castShadow = true
  head.add(model)
  return (time: number) => {
    m.map = time % 4.21 > 4.09 ? shut : open
  }
}
