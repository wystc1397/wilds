import * as T from 'three'
import { skyState } from './landscape'

// Paint the facial features once in local face coordinates. Both profiles
// share the silhouette of the jaw, cheeks and nose with the front view.
export type Expression = 'smile' | 'blink' | 'run' | 'focus' | 'hurt' | 'tired'
export function portrait(mood: Expression, detail = false) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = detail ? 1536 : 512
  const c = canvas.getContext('2d')!
  c.scale(canvas.width / 256, canvas.width / 256)
  c.fillStyle = '#ffcf99'
  c.fillRect(0, 0, 256, 256)
  if (detail) {
    const shade = c.createLinearGradient(0, 80, 0, 242)
    for (const [y, col] of [
      [0, '#ae493f'],
      [0.32, '#ffcb9e'],
      [0.72, '#ffdab4'],
      [1, '#f4ae83'],
    ] as const)
      shade.addColorStop(y, col)
    c.fillStyle = shade
    c.fillRect(0, 0, 256, 256)
  }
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
    if (detail) {
      for (let j = 0; j < 5; j++) {
        c.save()
        c.translate(46 + j * 4, 181 - Math.sin(j) * 2)
        path('#db715a88', 'M0 0 L-3 6 L1 0Z')
        c.restore()
      }
      path('#fff4d399', 'M47 182 Q51 180 54 182 Q51 184 47 182')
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
      if (detail) {
        const soft = c.createLinearGradient(0, 143, 0, 159)
        soft.addColorStop(0, '#64385b80')
        soft.addColorStop(1, '#edddff00')
        c.fillStyle = soft
        c.fillRect(10, 140, 70, 25)
      }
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
      if (detail) {
        path('#ffde7a', 'M27 162 Q38 178 51 161 Q41 186 27 162')
        path('#ffffffb0', 'M26 154 Q38 146 52 152 Q36 150 26 154')
        path('#66353c55', 'M13 139 H75 V155 Q48 144 15 160Z')
        path('#fff9bd', 'M33 165 l1 3 3 1 -3 1 -1 3 -1 -3 -3 -1 3 -1Z')
      }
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
      if (detail) {
        path('#40202b', 'M59 146 L75 142 Q72 149 62 149Z')
        path('#bd774b', 'M22 138 Q39 128 55 135 Q40 130 22 138')
      }
      path('#804330', 'M46 175 Q56 173 61 167 Q58 174 46 175')
      path('#bf774a', 'M20 142 Q38 131 56 137 Q35 134 20 142')
    }
    c.restore()
    c.restore()
  }
  if (detail) path('#fff5d3', 'M-3 178 Q-1 175 2 177 L0 181Z')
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
  tex.flipY = false // glTF texture coordinates
  tex.anisotropy = 2
  return tex
}

export function face(head: T.Object3D, geo: T.BufferGeometry, detail = false) {
  const textures = new Map<Expression, T.CanvasTexture>()
  function get(mood: Expression) {
    if (!textures.has(mood)) textures.set(mood, portrait(mood, detail))
    return textures.get(mood)!
  }
  const m = new T.MeshBasicMaterial({ map: get('smile'), vertexColors: true })
  const model = new T.Mesh(geo, m)
  model.name = 'Expression'
  const day = new T.Color(0xffffff),
    moon = new T.Color(0xbcceff)
  model.castShadow = true
  head.add(model)
  return (time: number, mood: Expression) => {
    m.color.copy(moon).lerp(day, skyState.value.x)
    const eye = Math.max(0, 1 - Math.abs((time % 4.21) - 4.07) / 0.113)
    const smile = mood === 'smile'
    model.morphTargetInfluences![0] +=
      ((smile ? 1 : 0) - model.morphTargetInfluences![0]) * 0.22
    model.morphTargetInfluences![1] = mood === 'hurt' ? 1 : smile ? eye : 0
    m.map = get(smile && eye > 0.4 ? 'blink' : mood)
  }
}
