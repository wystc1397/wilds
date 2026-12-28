import { skinLimbs } from './limbs'
import { face, type Expression } from './lanFace'
import { tunic } from './tunic'
import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

type Point = [number, number, number]

// Each joint gets one batch of colored shapes, including the small trim.
export function dressLan(body: T.Object3D, bone: (key: string) => T.Object3D) {
  const club = bone('1H_Sword') as T.Mesh,
    shield = bone('Badge_Shield') as T.Mesh
  const removed: T.Mesh[] = []
  body.traverse((o) => {
    if (o instanceof T.Mesh && o !== club && o !== shield) removed.push(o)
  })
  removed.forEach((o) => o.removeFromParent())
  const fabric = new T.MeshBasicMaterial({ vertexColors: true })
  fabric.onBeforeCompile = (s) => {
    s.vertexShader =
      'varying float exposure;\n' +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        `
 #include <begin_vertex>
 #ifdef USE_SKINNING
 vec3 n=normalize(transformedNormal);
 #else
 vec3 n=normalize(normalMatrix*normal);
 #endif
 vec3 sun=mat3(viewMatrix)*normalize(vec3(-.8,1.,-.35));
 exposure=dot(n,sun)*.73+.27*n.y;
 `,
      )
    s.fragmentShader =
      'varying float exposure;\n' +
      s.fragmentShader.replace(
        '#include <color_fragment>',
        `
 #include <color_fragment>
 diffuseColor.rgb*=mix(vec3(.49,.53,.68),vec3(1.),smoothstep(-.14,-.09,exposure));
 diffuseColor.rgb*=1.+.17*smoothstep(.66,.71,exposure);
 `,
      )
  }
  const outline = new T.MeshBasicMaterial({ color: 0x201927, side: T.BackSide })
  outline.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace(
      '#include <begin_vertex>',
      'vec3 transformed=position+normal*.006;',
    )
  }
  const pieces = new Map<T.Object3D, T.BufferGeometry[]>()
  let joint: T.Object3D
  function add(g: T.BufferGeometry, c: number, x = 0, y = 0, z = 0) {
    const geom = g.index ? g.toNonIndexed() : g
    geom.deleteAttribute('uv')
    geom.translate(x, y, z)
    const rgb = new T.Color(c),
      floats = new Float32Array(geom.attributes.position.count * 3)
    for (let i = 0; i < floats.length; i += 3) rgb.toArray(floats, i)
    geom.setAttribute('color', new T.BufferAttribute(floats, 3))
    if (!pieces.has(joint)) pieces.set(joint, [])
    pieces.get(joint)!.push(geom)
  }
  function oval(
    c: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    angle = 0,
  ) {
    add(
      new T.SphereGeometry(1, 16, 10).scale(w, h, d).rotateZ(angle),
      c,
      x,
      y,
      z,
    )
  }
  function band(
    c: number,
    y: number,
    h: number,
    bottom: number,
    top: number,
    depth = 1,
    x = 0,
    z = 0,
  ) {
    add(
      new T.CylinderGeometry(top, bottom, h, 20).scale(1, 1, depth),
      c,
      x,
      y,
      z,
    )
  }
  function line(c: number, r: number, ...pts: Point[]) {
    add(
      new T.TubeGeometry(
        new T.CatmullRomCurve3(pts.map((p) => new T.Vector3(...p))),
        pts.length * 3,
        r,
        7,
      ),
      c,
    )
  }
  function box(
    c: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
  ) {
    add(new T.BoxGeometry(w, h, d), c, x, y, z)
  }
  const sand = 0xffdfaa,
    teal = 0x165361,
    sea = 0x16b6c0,
    skin = 0xffca91,
    leather = 0x995532,
    dark = 0x452b25,
    hair = 0x493029,
    ink = 0x201c29,
    gold = 0xffb52c
  joint = bone('chest')
  tunic(body, bone)
  // Layered folds and two wind-blown scarf tails.
  oval(gold, 0, 0.17, 0, 0.284, 0.076, 0.211, -0.1)
  oval(0xffc344, 0, 0.219, 0, 0.233, 0.064, 0.203, 0.14)
  const scarf = new T.Group()
  scarf.position.set(0.107, 0.19, -0.165)
  joint.add(scarf)
  joint = scarf
  for (const i of [0, 1]) {
    const curve = new T.CatmullRomCurve3([
      new T.Vector3(),
      new T.Vector3(0.15, 0.055 - i * 0.083, -0.16),
      new T.Vector3(0.42, 0.102 - i * 0.164, -0.36),
      new T.Vector3(0.739 - i * 0.074, 0.058 - i * 0.18, -0.56 - i * 0.17),
    ])
    const ribbon = new T.TubeGeometry(curve, 18, 1, 8)
    const p = ribbon.attributes.position
    for (let j = 0; j < p.count; j++) {
      const t = Math.floor(j / 9) / 18,
        a = ((j % 9) * Math.PI) / 4,
        q = curve.getPointAt(t)
      p.setXYZ(
        j,
        q.x + 0.016 * Math.cos(a),
        q.y + (0.042 + 0.036 * t) * Math.sin(a),
        q.z + 0.012 * Math.cos(a) - t ** 5 * 0.047 * Math.sin(a),
      )
    }
    // Close the end of each scarf tail.
    const index = Array.from(ribbon.index!.array)
    const end = 18 * 9
    for (let k = 1; k < 7; k++)
      index.push(end, end + k + 1, end + k, end, end + k, end + k + 1)
    ribbon.setIndex(index)
    ribbon.computeVertexNormals()
    add(ribbon, i ? gold : 0xffc54b)
  }
  joint = bone('spine')

  band(dark, 0.156, 0.087, 0.214, 0.202, 0.79)
  band(leather, 0.105, 0.036, 0.227, 0.22, 0.78)
  box(gold, 0, 0.155, 0.166, 0.097, 0.068, 0.018)
  box(dark, 0, 0.155, 0.18, 0.067, 0.044, 0.012)
  box(leather, -0.201, 0.065, 0.09, 0.14, 0.159, 0.115)
  box(dark, -0.201, 0.096, 0.155, 0.148, 0.069, 0.024)
  oval(gold, -0.2, 0.075, 0.173, 0.014, 0.014, 0.009)
  joint = bone('hips')
  oval(teal, 0, 0.115, 0, 0.19, 0.132, 0.114)
  for (const s of ['l', 'r']) {
    const sign = s === 'l' ? 1 : -1
    joint = bone('upperarm' + s)
    oval(sand, 0, 0.096, 0, 0.107, 0.182, 0.107)
    band(teal, 0.164, 0.052, 0.116, 0.106)
    band(sand, 0.171, 0.009, 0.118, 0.118)
    joint = bone('lowerarm' + s)
    band(skin, 0.135, 0.29, 0.074, 0.05)
    oval(sand, 0, 0.036, 0, 0.098, 0.081, 0.098)
    band(ink, 0.243, 0.087, 0.068, 0.06)
    band(gold, 0.23, 0.012, 0.07, 0.07)
    joint = bone('wrist' + s)
    band(ink, 0.04, 0.126, 0.061, 0.06)
    joint = bone('hand' + s)
    oval(ink, 0, 0.062, 0, 0.071, 0.093, 0.078)
    oval(ink, sign * 0.052, 0.082, -0.044, 0.042, 0.055, 0.046)
    oval(skin, 0, 0.117, -0.028, 0.065, 0.06, 0.071)
    joint = bone('upperleg' + s)
    oval(teal, 0, 0.19, 0, 0.103, 0.174, 0.109)
    joint = bone('lowerleg' + s)
    oval(teal, 0, 0.046, 0, 0.115, 0.117, 0.117)
    band(leather, 0.183, 0.165, 0.098, 0.073)
    band(dark, 0.141, 0.04, 0.104, 0.105)
    box(gold, sign * 0.094, 0.14, 0, 0.025, 0.044, 0.062)
    joint = bone('foot' + s)
    const boot = (color: number, y: number, h: number) =>
      add(
        new T.SphereGeometry(1, 16, 10).scale(0.094, h, 0.166).rotateX(0.944),
        color,
        0,
        y,
        0.031,
      )
    boot(dark, 0.107, 0.047)
    boot(leather, 0.069, 0.079)
  }
  joint = bone('head')
  band(skin, 0.012, 0.153, 0.088, 0.083)
  const blink = face(joint)
  function lock(color: number, r: number, ...points: Point[]) {
    const curve = new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p)))
    const geo = new T.TubeGeometry(curve, 18, r, 10)
    const pos = geo.attributes.position
    for (let j = 0; j < 19; j++) {
      const t = j / 18,
        p = curve.getPointAt(t),
        scale = 0.03 + 0.97 * Math.pow(Math.sin(Math.PI * t), 0.68)
      for (let i = j * 11; i < j * 11 + 11; i++) {
        pos.setXYZ(
          i,
          p.x + (pos.getX(i) - p.x) * scale,
          p.y + (pos.getY(i) - p.y) * scale,
          p.z + (pos.getZ(i) - p.z) * scale,
        )
      }
    }
    geo.computeVertexNormals()
    add(geo, color)
  }
  oval(hair, 0, 0.24, -0.048, 0.257, 0.239, 0.234)
  for (const s of [-1, 1]) {
    lock(
      0x42291f,
      0.056,
      [0.018, 0.376, 0.141],
      [s * 0.087, 0.353, 0.168],
      [s * 0.173, 0.292, 0.134],
      [s * 0.21, 0.187, 0.098],
    )
    oval(hair, s * 0.183, 0.279, 0.059, 0.069, 0.129, 0.09)
    oval(skin, s * 0.226, 0.133, 0.007, 0.043, 0.062, 0.037)
    oval(0xd58a61, s * 0.264, 0.135, 0.007, 0.008, 0.04, 0.022)
    lock(
      skin,
      0.009,
      [s * 0.269, 0.11, 0.012],
      [s * 0.27, 0.146, 0.009],
      [s * 0.268, 0.157, -0.009],
    )
    lock(
      0x492c24,
      0.048,
      [0.032, 0.368, 0.169],
      [s * 0.103, 0.397, 0.176],
      [s * 0.204, 0.319, 0.136],
      [s * 0.235, 0.16, 0.072],
    )
    lock(
      0x6a4132,
      0.017,
      [0.032, 0.365, 0.199],
      [s * 0.117, 0.372, 0.21],
      [s * 0.201, 0.287, 0.158],
      [s * 0.218, 0.197, 0.086],
    )
    lock(
      0x37201c,
      0.022,
      [0.032, 0.376, 0.198],
      [s * 0.139, 0.311, 0.2],
      [s * 0.18, 0.163, 0.167],
      [s * 0.192, 0.041, 0.148],
      [s * 0.154, -0.033, 0.148],
    )
    for (let i = 0; i < 4; i++) {
      const a = i * 0.44
      const x = 0.254 * Math.cos(a),
        z = -0.048 - 0.23 * Math.sin(a)
      line(
        i % 2 ? 0x352021 : 0x58382c,
        0.032,
        [0.018, 0.447, 0.06 - i * 0.057],
        [s * x * 0.66, 0.424, z * 0.68],
        [s * x, 0.301, z],
        [s * x * 0.8, 0.202, z - 0.077],
        [0, 0.096, -0.26],
      )
    }
    lock(
      0x845642,
      0.009,
      [s * 0.056, 0.448, 0.118],
      [s * 0.155, 0.412, 0.145],
      [s * 0.212, 0.337, 0.122],
    )
    lock(
      0x321e19,
      0.013,
      [s * 0.093, 0.44, 0.109],
      [s * 0.204, 0.363, 0.136],
      [s * 0.251, 0.214, 0.09],
      [s * 0.234, 0.104, 0.073],
    )
    lock(
      0x89583d,
      0.009,
      [0.038, 0.421, 0.16],
      [s * 0.106, 0.429, 0.19],
      [s * 0.188, 0.385, 0.177],
      [s * 0.233, 0.302, 0.144],
    )
    lock(
      0x2d1d1b,
      0.013,
      [0.022, 0.441, 0.05],
      [s * 0.172, 0.421, 0.016],
      [s * 0.259, 0.319, -0.025],
      [s * 0.221, 0.172, -0.162],
      [s * 0.048, 0.087, -0.277],
    )
    line(
      hair,
      0.045,
      [0, 0.395, 0.125],
      [s * 0.117, 0.395, 0.154],
      [s * 0.223, 0.29, 0.119],
      [s * 0.233, 0.204, 0.07],
    )
  }
  const tail = new T.Group()
  tail.position.set(0, 0.105, -0.238)
  joint.add(tail)
  joint = tail
  line(teal, 0.075, [0, 0.017, 0], [0, -0.018, -0.052], [0, -0.038, -0.066])
  for (let i = -2; i <= 2; i++) {
    const x = i * 0.036
    lock(
      [dark, hair, 0x603c30, hair, dark][i + 2],
      0.056,
      [0, -0.024, -0.066],
      [x, -0.198, -0.119],
      [x, -0.4, -0.134],
      [x * 0.5, -0.664 + Math.abs(i) * 0.042, -0.113],
    )
  }
  for (const s of [-1, 1]) {
    const x = s * 0.037
    line(sea, 0.011, [0, 0, -0.111], [x, -0.15, -0.164], [x, -0.29, -0.192])
    oval(sea, x, -0.3, -0.193, 0.021, 0.023, 0.021)
    oval(gold, x, -0.327, -0.193, 0.015, 0.015, 0.015)
    band(teal, -0.37, 0.078, 0.021, 0.009, 1, x, -0.194)
  }
  joint = club
  line(
    0x97603b,
    0.049,
    [0, -0.21, 0],
    [0, 0.3, 0],
    [0.048, 0.62, 0],
    [-0.017, 0.95, 0],
    [0, 1.39, 0],
  )
  oval(0xac7141, 0, 1.354, 0, 0.072, 0.073, 0.071)
  line(leather, 0.028, [0.04, 0.61, 0], [0.11, 0.69, 0], [0.148, 0.759, 0])
  line(
    leather,
    0.024,
    [-0.01, 1.04, 0],
    [-0.069, 1.095, 0.02],
    [-0.11, 1.116, 0.02],
  )
  for (let i = 0; i < 8; i++)
    band(i % 2 ? 0xf3ce89 : 0xc58e48, -0.16 + i * 0.047, 0.046, 0.057, 0.059)
  joint = shield
  shield.rotation.y = -0.34
  add(
    new T.CylinderGeometry(0.343, 0.343, 0.063, 32).rotateX(Math.PI / 2),
    dark,
  )
  for (let i = -3; i <= 3; i++) {
    const x = i * 0.093
    box(
      i % 2 ? 0xbd7f48 : 0xda9959,
      x,
      0,
      0.027,
      0.089,
      2 * Math.sqrt(0.34 ** 2 - x * x),
      0.043,
    )
  }
  for (const s of [-1, 1]) {
    box(leather, 0, 0.158 * s, 0.064, 0.593, 0.05, 0.042)
    box(leather, 0, 0.158 * s, -0.05, 0.593, 0.05, 0.04)
    for (const x of [-0.218, 0.218])
      box(0xefc57a, x, 0.158 * s, 0.086, 0.029, 0.09, 0.023)
  }
  box(dark, 0, 0, -0.104, 0.06, 0.37, 0.135)
  skinLimbs(body, bone, pieces, fabric, outline)
  for (const [target, batch] of pieces) {
    const geo = mergeGeometries(batch)
    const surface = target instanceof T.Mesh ? target : new T.Mesh()
    surface.geometry = geo
    surface.material = fabric
    surface.castShadow = true
    if (surface !== target) target.add(surface)
    if (!target.name.startsWith('hand') && target !== bone('head'))
      surface.add(new T.Mesh(geo, outline))
  }
  let mood: Expression = 'smile'
  let trail = 0,
    drift = 0,
    velocity = 0,
    windVelocity = 0,
    prev = 0
  return {
    express: (value: Expression) => {
      mood = value
    },
    update: (t: number, motion: number) => {
      blink(t, mood)
      const dt = Math.min(0.033, t - prev)
      prev = t
      velocity += ((motion - trail) * 80 - 12 * velocity) * dt
      trail += velocity * dt
      windVelocity += ((trail - drift) * 73 - 10 * windVelocity) * dt
      drift += windVelocity * dt
      tail.rotation.x = 0.17 + trail * 0.68 + 0.067 * Math.sin(4 * t)
      tail.rotation.z =
        0.21 + 0.12 * Math.sin(t * 3.2) + drift * 0.19 * Math.sin(8 * t)
      scarf.rotation.z = 0.115 * Math.sin(4.2 * t) + drift * 0.25
      scarf.rotation.y = drift * 0.25 + 0.08 * Math.sin(3 * t)
    },
  }
}
