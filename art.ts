import {
  clock,
  skyState,
  motes,
  playerPos,
  skyDome,
  terrainShader,
  lake,
  crown,
  canopy,
  meadow,
} from './landscape'
import * as T from 'three'
import {
  PI,
  sin,
  cos,
  rnd,
  ground,
  slope,
  trail,
  abs,
  hypot,
  clamp,
  max,
} from './terrain'
export const scene = new T.Scene(),
  camera = new T.PerspectiveCamera(58, 1, 0.09, 720)
scene.fog = new T.FogExp2(0xb5d9f0, 0.00442)
scene.background = new T.Color(0xabe6f5)
export const sun = new T.DirectionalLight(0xffeac2, 2.78)
const fill = new T.DirectionalLight(0xffecd4, 0.83)
fill.position.set(0, 0, 1)
scene.add(fill)
sun.castShadow = true
sun.shadow.mapSize.set(1536, 1536)
Object.assign(sun.shadow.camera, {
  left: -24,
  right: 24,
  top: 24,
  bottom: -24,
  near: 3,
  far: 320,
})
sun.shadow.camera.updateProjectionMatrix()
sun.shadow.normalBias = 0.045
sun.shadow.bias = -0.00016
scene.add(sun.target)
export function updateSun(x: number, z: number) {
  if (
    sun.position.x !== 0 &&
    (x - sun.target.position.x) ** 2 + (z - sun.target.position.z) ** 2 < 8 ** 2
  )
    return false
  sun.target.position.set(x, ground(x, z), z)
  sun.position.copy(sun.target.position).add(new T.Vector3(-108, 124, -41))
  return true
}
export const ambient = new T.HemisphereLight(0xd8eaff, 0xb3929a, 1.54)
scene.add(sun, ambient)
export function group(parent: T.Object3D, x = 0, y = 0, z = 0) {
  const g = new T.Group()
  parent.add(g)
  g.position.set(x, y, z)
  return g
}
const box = new T.BoxGeometry(),
  rock = new T.DodecahedronGeometry(0.56),
  gem = new T.OctahedronGeometry(0.61),
  cone = new T.ConeGeometry(0.59, 1, 7),
  cyl = new T.CylinderGeometry(0.52, 0.52, 1, 9)
export const shapes = { box, rock, gem, cone, cyl }
const materials = new Map<number, T.Material>()
export function part(
  g: T.Object3D,
  c: number,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  geo: T.BufferGeometry = box,
) {
  if (!materials.has(c))
    materials.set(
      c,
      c < 0
        ? new T.MeshBasicMaterial({ color: -c })
        : new T.MeshLambertMaterial({ color: c, flatShading: true }),
    )
  const m = new T.Mesh(geo, materials.get(c))
  m.position.set(x, y, z)
  m.scale.set(w, h, d)
  g.add(m)
  return m
}
const disk = new T.CircleGeometry(1, 12).rotateX(-PI / 2)
const shade = new T.MeshBasicMaterial({
  color: 0x173348,
  opacity: 0.29,
  transparent: true,
  depthWrite: false,
})
export function shadow(parent: T.Object3D, r: number) {
  const m = new T.Mesh(disk, shade)
  m.scale.set(r, 0.1, r * 0.66)
  parent.add(m)
  return m
}
// Bake scenery into shared instance buffers by geometry and region.
const decor = group(scene)
export function batch(root: T.Group, size = 100) {
  root.updateMatrixWorld(true)
  const batches = new Map<string, T.Mesh[]>()
  root.traverse((obj) => {
    if (!(obj instanceof T.Mesh)) return
    const p = new T.Vector3().setFromMatrixPosition(obj.matrixWorld)
    const key = [
      obj.geometry.id,
      obj.material === shade ? 'shadow' : obj.material.type,
      Math.floor(p.x / size),
      Math.floor(p.z / size),
    ].join('/')
    if (!batches.has(key)) batches.set(key, [])
    batches.get(key)!.push(obj)
  })
  const out = group(scene)
  batches.forEach((list) => {
    const m = new T.InstancedMesh(
      list[0].geometry,
      list[0].material === shade
        ? shade
        : list[0].material instanceof T.MeshBasicMaterial
          ? basic
          : lit,
      list.length,
    )
    list.forEach((o, i) => {
      m.setMatrixAt(i, o.matrixWorld)
      if (o.material !== shade)
        m.setColorAt(i, (o.material as T.MeshLambertMaterial).color)
    })
    m.castShadow = false
    m.receiveShadow = m.material === lit
    m.computeBoundingSphere()
    out.add(m)
  })
  root.removeFromParent()
  return out
}
const lit = new T.MeshLambertMaterial({ flatShading: true }),
  basic = new T.MeshBasicMaterial()
export const time = clock
const sky = skyDome()
scene.add(sky)
const moveMeadow = meadow(scene)
let detail = 1
let props: T.Group
const dust = motes()
export function worldDetail(level: number) {
  detail = level
  tile = ''
  dust.geometry.setDrawRange(0, [48, 120, 192][level])
  const size = [768, 1024, 1536][level]
  if (sun.shadow.mapSize.x !== size) {
    sun.shadow.map?.dispose()
    sun.shadow.map = null
    sun.shadow.mapSize.set(size, size)
  }
}
const landMat = new T.MeshLambertMaterial({
  flatShading: false,
})
// Keep detailed boundary vertices at both levels to avoid cracks between tiles.
const tiles: {
  x: number
  z: number
  mesh: T.Mesh
  near: T.BufferAttribute
  far: T.BufferAttribute
}[] = []
const coarse: number[] = []
for (let j = 0; j < 40; j += 4)
  for (let i = 0; i < 40; i += 4) {
    const k = j * 41 + i
    if (j === 0 || j === 36 || i === 0 || i === 36) {
      const border = [k]
      if (i === 0) border.push(k + 41, k + 82, k + 123)
      border.push(k + 164)
      if (j === 36) border.push(k + 165, k + 166, k + 167)
      border.push(k + 168)
      if (i === 36) border.push(k + 127, k + 86, k + 45)
      border.push(k + 4)
      if (j === 0) border.push(k + 3, k + 2, k + 1)
      border.forEach((n, l) =>
        coarse.push(n, border[(l + 1) % border.length], k + 84),
      )
    } else coarse.push(k, k + 164, k + 4, k + 4, k + 164, k + 168)
  }
const far = new T.Uint16BufferAttribute(coarse, 1)
terrainShader(landMat)
export function landColor(x: number, z: number, y: number, k: number) {
  if (y > 76) return 0xe0f5ff
  if (k > 0.8) return y > 45 ? 0x68788a : 0x817c70
  if (y < 1.5) return 0xf6ce8d
  if (abs(x - trail(z)) < 2.1 && abs(z) < 190) return 0xd8b364
  return sin(x * 0.063 + z * 0.068) + cos(0.12 * z) > 0.45 ? 0xb4cd4c : 0x79b94a
}
function land() {
  for (let x0 = -400; x0 < 400; x0 += 80)
    for (let z0 = -400; z0 < 400; z0 += 80) {
      const pos = [],
        col = [],
        idx = []
      for (let j = 0; j <= 40; j++)
        for (let i = 0; i <= 40; i++) {
          const x = x0 + i * 2,
            z = z0 + j * 2,
            y = ground(x, z),
            k = slope(x, z),
            n = i + j * 41
          pos.push(x, y, z)
          col.push(
            ground(x - 1, z) - ground(x + 1, z),
            2,
            ground(x, z - 1) - ground(x, z + 1),
          )
          if (i < 40 && j < 40)
            idx.push(n, n + 41, n + 1, n + 1, n + 41, n + 42)
        }
      const geo = new T.BufferGeometry()
      geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
      geo.setAttribute('normal', new T.Float32BufferAttribute(col, 3))
      geo.normalizeNormals()
      geo.setIndex(idx)
      const tile = new T.Mesh(geo, landMat)
      tile.receiveShadow = true
      scene.add(tile)
      tiles.push({ mesh: tile, x: x0 + 40, z: z0 + 40, near: geo.index!, far })
    }
  scene.add(lake())
}
export const obstacles: { x: number; z: number; r: number; h: number }[] = []
const invisible = new T.MeshBasicMaterial({
  colorWrite: false,
  depthWrite: false,
})
const treeShadows: T.Mesh[] = []
const shadeCasters = group(scene)
export function localShade(x: number, z: number) {
  shadeCasters.clear()
  for (const c of treeShadows)
    if (Math.abs(c.position.x - x) < 26 && Math.abs(c.position.z - z) < 26)
      shadeCasters.add(c)
}
function tree(x: number, z: number, s: number, autumn = false) {
  if (x > 90 && x < 121 && z > 58 && z < 92) x -= 33
  if (x > 122 && x < 151 && z > 48 && z < 75) x = x < 136 ? x - 16 : x + 17
  // Relocate trees without changing seeded random draws for the rest of the world.
  if (Math.abs(x - 22) < 9 && Math.abs(z - 105) < 10) x += x < 22 ? -10 : 10
  const y = ground(x, z),
    g = group(decor, x, y, z)
  obstacles.push({ x, z, r: 0.52 * s, h: 3 * s })
  g.scale.setScalar(s)
  g.rotation.y = rnd() * 6
  const pine = !autumn && rnd() < 0.34
  for (let j = 0; j < 3; j++) {
    const a = j * 2.094
    const root = part(
      g,
      0x644433,
      sin(a) * 0.33,
      0.15,
      cos(a) * 0.33,
      0.29,
      1.31,
      0.32,
      cyl,
    )
    root.rotation.order = 'YXZ'
    root.rotation.y = a
    root.rotation.x = -0.98
  }
  part(
    g,
    0x614234,
    0,
    1.22,
    0,
    0.45,
    pine ? 2.96 : 3.65,
    0.57,
    cyl,
  ).rotation.z = 0.059
  if (!pine)
    for (const side of [-1, 1])
      part(
        g,
        0x55332d,
        0.68 * side,
        2.75,
        0.1,
        0.245,
        2.65,
        0.29,
        cyl,
      ).rotation.z = -side * 0.69
  crown(x, y, z, s, pine, autumn)
  const caster = new T.Mesh(rock, invisible)
  caster.position.set(x, y + 4.35 * s, z)
  caster.scale.set(4.8 * s, 4.5 * s, 4.8 * s)
  caster.castShadow = true
  treeShadows.push(caster)
}
function ruin(x: number, z: number, h: number, w: number, flag = false) {
  const g = group(decor, x, ground(x, z), z)
  obstacles.push({ x, z, r: w * 0.62, h })
  for (let i = 0; i < h; i += w * 1.35) {
    part(
      g,
      i + w * 1.35 >= h ? 0xaabb70 : 0xc4b595,
      0,
      i,
      0,
      w,
      w * 1.32,
      w,
    ).rotation.y = rnd() * 0.14
  }
  part(g, 0x726960, 0, 0.35, 0, w * 1.4, 0.91, w * 1.4)
  if (flag) {
    part(g, 0x65422c, 0, h, 0, 0.07, 4, 0.07)
    part(g, 0xaa3722, 0.89, h + 1.44, 0, 1.8, 0.91, 0.055).rotation.z = -0.14
    part(g, 0xfcc45a, 0.66, h + 1.44, 0.04, 0.43, 0.43, 0.05).rotation.z = 0.75
  }
}
const flock = group(scene)
for (let i = 0; i < 9; i++) {
  const bird = group(flock, 4 * i, 2 * sin(i * 5), i * 1.6)
  for (const s of [-1, 1])
    part(bird, 0x25344a, s * 0.52, 0, 0, 1.25, 0.13, 0.51, gem)
}
// A ruined aqueduct by the lake. Its supports participate in the same
// obstacle grid as trees. No changes to the seeded pickup distribution.
function valley() {
  const limestone = 0xc8ba92,
    shale = 0x737772
  const z = -58
  for (let i = 0; i < 5; i++) {
    const x = -77 + i * 12
    const bottom = ground(x, z)
    const top = i === 0 ? 17 : 21
    for (let h = bottom - 1; h < top; h += 3.4) {
      const w = 3.3 + Math.max(0, (14 - h) * 0.043)
      part(decor, h > 13 ? limestone : shale, x, h, z, w, 3.45, w * 0.84)
    }
    obstacles.push({ x, z, h: top - bottom + 1, r: 2 })
    part(decor, 0x89876b, x, 14, z, 4.65, 1.2, 4.1)
    part(decor, limestone, x, top, z, 4.1, 1.24, 3.74)
    if (i === 0 || i === 4) continue
    for (let k = 0; k <= 12; k++) {
      const a = (PI * (k + 0.5)) / 13
      part(
        decor,
        k === 6 ? 0xf6db91 : limestone,
        x + 6 + cos(a) * 5,
        14 + sin(a) * 5,
        z,
        1.72,
        2.16,
        2.8,
      ).rotation.z = a - PI * 0.5
    }
    part(decor, shale, x + 6, 20.7, z, 12.2, 1.38, 3.7)
    part(decor, 0x718752, x + 6, 21.47, z, 12.25, 0.27, 3.8)
    for (const dx of [2, 6, 10])
      part(decor, limestone, x + dx, 22, z, 1.2, 1.75, 2.8)
  }
  // Distant wind-shaped fir groves fill gaps between the rocky ridges.
  for (let i = 1; i <= 1700; i++) {
    const x = sin(i * 78.91) * 212,
      z = cos(i * 41.65) * 156 - 59
    const y = ground(x, z)
    if (
      y < 7 ||
      y > 63 ||
      slope(x, z) > 0.92 ||
      hypot(x, z - 87) < 24 ||
      hypot(x, z - 40) < 15 ||
      abs(x - trail(z)) < 5 ||
      sin(x * 0.124) + cos(z * 0.12) < 0.25
    )
      continue
    const h = 2.4 + 1.45 * sin(i * 1.3)
    crown(x, y, z, h * 0.128, true, x > 98 && i % 3 === 1)
    part(decor, 0x503727, x, y + h * 0.22, z, 0.16, h * 0.55, 0.15, cyl)
  }
}

function scenery() {
  for (let i = 0; i < 4400; i++) {
    let x = rnd() * 760 - 380,
      z = rnd() * 760 - 380
    if (
      ground(x, z) < 1 ||
      ground(x, z) > 59 ||
      slope(x, z) > 0.65 ||
      hypot(x, z - 40) < 10 ||
      hypot(x, z - 91) < 13 ||
      hypot(x - 22, z + 25) < 24 ||
      abs(x - trail(z)) < 4
    )
      continue
    if (sin(0.069 * x) + cos(0.057 * z) < -0.4) continue
    tree(x, z, 0.54 + rnd() * 1.1, x > 100 || rnd() < 0.13)
  }
  for (let i = 0; i < 1350; i++) {
    const x = rnd() * 700 - 350,
      z = rnd() * 700 - 350,
      s = 0.55 + rnd() * 4
    if (
      hypot(x, z - 40) < 10 ||
      hypot(x, z - 91) < 12 ||
      hypot(x - 22, z + 25) < 20
    )
      continue
    if (x > 90 && x < 121 && z > 58 && z < 92) {
      rnd()
      continue
    }
    if (x > 122 && x < 151 && z > 48 && z < 75) {
      rnd()
      continue
    }
    if (s > 2.3) obstacles.push({ x, z, r: s * 0.38, h: s * 0.37 })
    part(
      decor,
      0x888679,
      x,
      ground(x, z),
      z,
      s,
      s * 0.8,
      s * 0.88,
      rock,
    ).rotation.z = rnd()
  }
  tree(-7.5, 85.2, 1.22, true)
  tree(9.5, 85, 1.48)
  tree(-11, 85, 1.3)
  // Keep authored climbing towers separate from the seeded scenery.
  for (const [x, z, h] of [
    [105, 72, 5],
    [110, 71, 2],
    [100, 70, 7],
  ]) {
    const column = group(decor, x, ground(x, z), z)
    for (let i = 0; i < h; i++)
      part(column, i % 2 ? 0xc8b28e : 0xb09672, 0, i + 0.45, 0, 2.4, 0.99, 2.4)
    part(column, 0x30736d, 0, h - 0.3, 0, 2.5, 0.28, 2.5)
    part(column, 0xe2b358, 0, h - 0.12, 0, 2.54, 0.2, 2.54)
    obstacles.push({ x, z, r: 1.22, h })
  }
  ruin(6.8, 85, 3.3, 1.05, true)
  ruin(5.27, 85, 1.42, 1)
  for (let i = 0; i < 13; i++) {
    const x = (i % 2 ? 1 : -1) * (2.9 + rnd() * 4),
      z = 87 + rnd() * 7,
      s = 0.32 + rnd() * 0.95
    part(decor, 0x737b66, x, ground(x, z), z, s, 0.69 * s, 0.86 * s, rock)
  }
  for (const [x, z] of [
    [-24, -62],
    [53, 36],
    [-71, -166],
    [153, 19],
    [-224, 140],
    [211, -239],
    [-202, -184],
    [80, 263],
  ]) {
    const base = ground(x, z)
    for (let j = 0; j < 6; j++) {
      const y = ground(x + j * 5, z + (j % 2))
      const height = 6 + rnd() * 13
      if (Math.abs(y - base) < 6)
        ruin(x + j * 5, z + (j % 2), height, 3, j === 0)
    }
    if (Math.abs(ground(x + 5, z) - base) < 2)
      part(decor, 0xcab99a, x + 2.5, base + 7, z, 9, 2, 3)
  }
  // Water follows the triangles of the slope down to the lakeshore.
  const falls = new T.BufferGeometry(),
    points = [],
    uv = [],
    idx = []
  for (let j = 0; j <= 31; j++)
    for (let i = 0; i < 7; i++) {
      const x = -92 + i * (1.45 + 0.11 * sin(j * 0.46)),
        z = -70 + j,
        k = j * 7 + i
      points.push(x, ground(x, z) + 0.49, z)
      uv.push(i / 6, j / 31)
      if (j < 31 && i < 6) idx.push(k, k + 7, k + 1, k + 1, k + 7, k + 8)
    }
  falls.setAttribute('position', new T.Float32BufferAttribute(points, 3))
  falls.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  falls.setIndex(idx)
  scene.add(
    new T.Mesh(
      falls,
      new T.ShaderMaterial({
        uniforms: { t: time, skyState },
        side: T.DoubleSide,
        vertexShader:
          'varying vec2 q;void main(){q=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader: `uniform float t;uniform vec3 skyState;varying vec2 q;void main(){
 float u=q.x+.01*sin(q.y*18.-t*3.);
 float v=q.y*17.-t*3.4;
 float w=.5+.17*sin(u*18.+v*.32)+.09*sin(41.*u+sin(v))+.11*sin(93.*u+sin(v*2.));
 float rim=min(u,1.-u);
 if(rim<.07*w+.037*sin(v*1.6))discard;
 float champagne=smoothstep(.25,.7,q.y)*.45+.22*sin(61.*u+v)+.22*cos(u*27.);
 gl_FragColor=vec4(mix(vec3(.36,.72,.83),vec3(.94,1.,1.),w+champagne)*mix(vec3(.36,.5,.74),vec3(1.),skyState.x),1.);}`,
      }),
    ),
  )
  for (let j = 0; j < 54; j++) {
    const x = -92 + rnd() * 10,
      z = -55 + rnd() * 12
    if (ground(x, z) < 0.4)
      part(decor, -0xedffff, x, 0.2, z, 3, rnd() * 2, 2, rock)
  }
  valley()
  scene.add(canopy(), dust)
  props = batch(decor, 135)
  const spray = new Float32Array(240 * 3)
  for (let i = 0; i < spray.length; i += 3) {
    const x = -92 + 10 * rnd()
    let z = -66
    while (ground(x, z) > 0 && z < -34) z += 0.52
    spray.set([x, rnd(), z + rnd() * 4], i)
  }
  const vapor = new T.BufferGeometry()
  vapor.setAttribute('position', new T.BufferAttribute(spray, 3))
  scene.add(
    new T.Points(
      vapor,
      new T.ShaderMaterial({
        uniforms: { t: time, skyState },
        transparent: true,
        depthWrite: false,
        vertexShader: `uniform float t;varying float life;
   void main(){life=fract(t*.46+position.y);
   vec4 v=modelViewMatrix*vec4(position.x+sin(position.x*2.)*life*3.,life*6.,position.z+life*5.,1.);
   gl_PointSize=clamp((1.+life)*1800./max(-v.z,1.),1.,110.);
   gl_Position=projectionMatrix*v;}`,
        fragmentShader: `varying float life;
   void main(){gl_FragColor=vec4(.84,.97,1.,.31*(1.-life)*(1.-smoothstep(.0,.5,length(gl_PointCoord-.5))));}`,
      }),
    ),
  )
}
let tile = ''
export function animateWorld(t: number, x: number, z: number) {
  flock.position.set(
    -49 + sin(t * 0.13) * 40,
    47 + 3 * sin(t * 0.4),
    -12 + cos(t * 0.13) * 22,
  )
  flock.rotation.y = t * 0.13
  flock.children.forEach((b, i) =>
    b.children.forEach(
      (w, j) => (w.rotation.z = (j ? 1 : -1) * (0.15 + 0.48 * sin(t * 4 + i))),
    ),
  )
  time.value = t
  sky.position.copy(camera.position)
  playerPos.value.set(x, ground(x, z), z)
  moveMeadow(x, z, detail)
  const X = Math.round(x / 8),
    Z = Math.round(z / 8),
    key = X + ',' + Z
  if (tile === key) return
  tile = key
  for (const obj of props.children) {
    const sphere = (obj as T.InstancedMesh).boundingSphere!
    obj.visible =
      hypot(sphere.center.x - x, sphere.center.z - z) - sphere.radius <
      [158, 220, 298][detail]
  }
  for (const o of tiles) {
    const d = hypot(o.x - x, o.z - z)
    o.mesh.geometry.setIndex(d > [148, 205, 265][detail] ? o.far : o.near)
    o.mesh.visible = d < [420, 500, 550][detail]
  }
}
export function buildWorld() {
  land()
  scenery()
}
