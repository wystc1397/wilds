import * as T from 'three'

// Paint the facial features once in local face coordinates. Both profiles
// share the silhouette of the jaw, cheeks and nose with the front view.
export type Expression = 'smile' | 'blink' | 'run' | 'focus' | 'hurt' | 'tired'
function portrait(mood: Expression) {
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
    for (const [x, y, r] of [
      [15, 177, 1.9],
      [28, 181, 1.45],
      [37, 178, 1.15],
      [56, 184, 1.3],
    ]) {
      c.fillStyle = '#b76a3b'
      c.beginPath()
      c.arc(x, y + side * (x % 3), r, 0, Math.PI * 2)
      c.fill()
    }
    const focus = mood === 'focus' || mood === 'run'
    path(
      '#40221c',
      focus
        ? 'M14 134 Q52 103 77 123 Q48 115 18 140Z'
        : mood === 'hurt'
          ? 'M12 115 Q43 132 71 124 Q38 139 12 122Z'
          : 'M14 122 Q38 89 74 118 Q40 103 16 129 Z',
    )
    const closed = mood === 'blink' || mood === 'hurt'
    c.save()
    c.translate(1, 157)
    c.scale(1.04, focus ? 0.98 : 1.18)
    c.translate(0, -157)
    if (closed) {
      path('#301c20', 'M16 161 Q40 173 76 154 Q47 181 16 161')
    } else {
      path('#fffcf3', 'M16 158 Q25 138 65 148 Q64 177 30 175 Z')
      c.save()
      c.clip(new Path2D('M16 158 Q25 138 65 148 Q64 177 30 175 Z'))
      const iris = c.createLinearGradient(0, 145, 0, 176)
      iris.addColorStop(0, '#21141b')
      iris.addColorStop(0.58, '#a05012')
      iris.addColorStop(1, '#ffcc52')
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
        'M15 160 Q19 133 57 140 L73 139 L68 145 Q69 157 62 161 L63 148 Q25 136 15 160',
      )
      path('#804330', 'M46 175 Q56 173 61 167 Q58 174 46 175')
      path('#bf774a', 'M20 142 Q38 131 56 137 Q35 134 20 142')
    }
    c.restore()
    c.restore()
  }
  path('#bd7046', 'M1 172 L-4 186 L3 189 L-1 185 Z')
  if (mood === 'smile' || mood === 'blink') {
    const smile = 'M-29 194 Q-5 198 28 192 Q23 219 1 220 Q-20 218 -29 194'
    path('#4a201d', smile)
    c.save()
    c.clip(new Path2D(smile))
    path('#fff6db', 'M-26 195 Q-4 199 25 194 L21 200 Q-3 205 -22 200 Z')
    path('#f18770', 'M-21 218 Q-5 199 23 214 L5 226Z')
    c.restore()
  } else if (mood === 'hurt' || mood === 'tired') {
    path('#692e22', 'M-13 206 Q-4 191 13 204 Q0 213 -13 206')
  } else
    path(
      '#703628',
      mood === 'run'
        ? 'M-21 201 Q0 204 22 199 Q0 209 -21 201'
        : 'M-19 204 Q0 198 19 204 Q0 202 -19 204',
    )
  const tex = new T.CanvasTexture(canvas)
  tex.colorSpace = T.SRGBColorSpace
  tex.anisotropy = 2
  return tex
}

export function face(head: T.Object3D) {
  // Height, half-width, depth at forehead/cheek, depth at ear.
  const rings = [
    [-0.01, 0.005, 0.156, 0.15],
    [0.002, 0.067, 0.184, 0.08],
    [0.038, 0.146, 0.212, 0.005],
    [0.08, 0.19, 0.222, -0.024],
    [0.113, 0.21, 0.229, -0.028],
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
        0.015 * Math.exp(-((x * x) / 0.00034 + (y - 0.118) ** 2 / 0.00075))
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
  const textures = new Map<Expression, T.CanvasTexture>()
  function get(mood: Expression) {
    if (!textures.has(mood)) textures.set(mood, portrait(mood))
    return textures.get(mood)!
  }
  const m = new T.MeshBasicMaterial({ map: get('smile'), vertexColors: true })
  const model = new T.Mesh(geo, m)
  model.castShadow = true
  head.add(model)
  return (time: number, mood: Expression) => {
    m.map = get(mood === 'smile' && time % 4.21 > 4.09 ? 'blink' : mood)
  }
}
