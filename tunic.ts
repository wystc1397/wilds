import * as T from 'three'

// Continuous cloth from the collar to the hem. Rings are authored relative
// to the hips in the rest pose, with adjacent bones sharing the same vertices.
export function tunic(body: T.Object3D, bone: (name: string) => T.Object3D) {
  const bones = ['hips', 'spine', 'chest', 'upperlegl', 'upperlegr'].map(
    bone,
  ) as T.Bone[]
  const hip = bones[0]
  body.updateMatrixWorld(true)
  const skeleton = new T.Skeleton(bones)
  const pos: number[] = [],
    idx: number[] = [],
    skin: number[] = [],
    weights: number[] = [],
    uv: number[] = []
  // height, radius, depth, spine/chest/thigh influence
  const rings = [
    [-0.087, 0.356, 0.226, 0, 0, 1],
    [-0.068, 0.352, 0.225, 0, 0, 1],
    [-0.034, 0.346, 0.221, 0, 0, 0.98],
    [0.018, 0.336, 0.215, 0, 0, 0.94],
    [0.106, 0.316, 0.204, 0.02, 0, 0.6],
    [0.157, 0.295, 0.201, 0.13, 0, 0.16],
    [0.211, 0.268, 0.19, 0.48, 0, 0],
    [0.26, 0.22, 0.169, 0.88, 0, 0],
    [0.31, 0.19, 0.14, 1, 0, 0],
    [0.362, 0.18, 0.134, 1, 0, 0],
    [0.42, 0.191, 0.136, 0.85, 0.15, 0],
    [0.49, 0.207, 0.146, 0.53, 0.47, 0],
    [0.56, 0.222, 0.155, 0.15, 0.85, 0],
    [0.64, 0.244, 0.16, 0, 1, 0],
    [0.69, 0.247, 0.149, 0, 1, 0],
    [0.727, 0.216, 0.133, 0, 1, 0],
    [0.763, 0.117, 0.108, 0, 1, 0],
    [0.774, 0.052, 0.052, 0, 1, 0],
  ]
  const steps = 64
  for (const [j, [y, w, d, spine, chest, leg]] of rings.entries()) {
    for (let i = 0; i <= steps; i++) {
      const a = (2 * Math.PI * i) / steps,
        x = Math.sin(a),
        z = Math.cos(a)
      const pleat = 1 + leg * 0.027 * Math.cos(10 * a)
      const split = leg * Math.max(0, 1 - 5 * Math.abs(x)) ** 2
      pos.push(w * x * pleat, y + split * 0.07, z * d * pleat)
      const left = T.MathUtils.smoothstep(x, -0.16, 0.16)
      // Chest and legs affect disjoint rings. Reuse the first slot.
      skin.push(chest ? 2 : 0, 1, 3, 4)
      weights.push(
        chest || 1 - spine - leg,
        spine,
        leg * left,
        leg * (1 - left),
      )
      uv.push(i / steps, (y + 0.087) / 0.861)
      if (i && j) {
        const k = j * (steps + 1) + i
        idx.push(k - steps - 2, k - steps - 1, k, k - steps - 2, k, k - 1)
      }
    }
  }
  const g = new T.BufferGeometry()
  g.setIndex(idx)
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  g.setAttribute('skinIndex', new T.Uint16BufferAttribute(skin, 4))
  g.setAttribute('skinWeight', new T.Float32BufferAttribute(weights, 4))
  g.computeVertexNormals()
  const canvas = document.createElement('canvas')
  canvas.width = 1024
  canvas.height = 512
  const c = canvas.getContext('2d')!
  c.fillStyle = '#ffdfaa'
  c.fillRect(0, 0, 1024, 512)
  c.lineJoin = 'round'
  const stroke = (d: string, color: string, width: number) => {
    c.strokeStyle = color
    c.lineWidth = width
    c.stroke(new Path2D(d))
  }
  for (const s of [-1, 1]) {
    c.save()
    c.translate(s === 1 ? 0 : 1024, 0)
    c.scale(s, 1)
    stroke('M74 0 L0 220 M0 260 L46 503 H512 M512 260 L466 503', '#155163', 29)
    stroke(
      'M74 0 L62 16 L68 31 L52 46 L58 61 L42 76 L48 91 L32 106 L38 121 L22 136 L28 151 L12 166 L18 181 L2 196',
      '#ffe3ac',
      5,
    )
    stroke('M0 260 L46 503 M512 260 L466 503', '#ffe3ac', 5)
    c.restore()
  }
  let zig = 'M0 492'
  for (let i = 1; i <= 64; i++) zig += ' L' + i * 16 + ' ' + (i % 2 ? 509 : 492)
  stroke(zig, '#ffdfaa', 5)
  c.translate(102, 94)
  stroke('M0 -8 L9 0 L0 8 L-9 0 Z', '#fff', 4)
  for (let i = 0; i < 3; i++) {
    c.rotate((Math.PI * 2) / 3)
    c.fillStyle = 'white'
    c.fill(
      new Path2D('M0 -9 Q-2 -29 23 -28 Q10 -25 14 -20 L9 -21 Q11 -15 0 -9'),
    )
  }
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  const mat = new T.MeshBasicMaterial({ map, side: T.DoubleSide })
  mat.onBeforeCompile = (s) => {
    s.vertexShader =
      'varying float light;\n' +
      s.vertexShader.replace(
        '#include <defaultnormal_vertex>',
        `#include <defaultnormal_vertex>
 light=dot(normalize(transformedNormal),mat3(viewMatrix)*normalize(vec3(-.8,1.,-.35)));`,
      )
    s.fragmentShader =
      'varying float light;\n' +
      s.fragmentShader.replace(
        '#include <map_fragment>',
        `#include <map_fragment>
 diffuseColor.rgb*=mix(vec3(.62,.54,.5),vec3(1.),smoothstep(-.25,-.15,light));`,
      )
  }
  const cloth = new T.SkinnedMesh(g, mat)
  hip.add(cloth)
  cloth.bind(skeleton, hip.matrixWorld)
  cloth.frustumCulled = false
  cloth.castShadow = true
}
