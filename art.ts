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
scene.fog = new T.FogExp2(0xb4e1f0, 0.0042)
scene.background = new T.Color(0xabe6f5)
const sun = new T.DirectionalLight(0xfff1d5, 2.48)
const fill = new T.DirectionalLight(0xffedc4, 0.58)
fill.position.set(0, 0, 1)
scene.add(fill)
sun.castShadow = true
sun.shadow.mapSize.set(1536, 1536)
Object.assign(sun.shadow.camera, {
  left: -78,
  right: 78,
  top: 78,
  bottom: -78,
  near: 3,
  far: 320,
})
sun.shadow.camera.updateProjectionMatrix()
sun.shadow.normalBias = 0.15
sun.shadow.bias = -0.00045
scene.add(sun.target)
export function updateSun(x: number, z: number) {
  if (
    sun.position.x !== 0 &&
    sun.target.position.distanceToSquared(
      new T.Vector3(x, sun.target.position.y, z),
    ) <
      32 ** 2
  )
    return false
  sun.target.position.set(x, ground(x, z), z)
  sun.position.copy(sun.target.position).add(new T.Vector3(-108, 124, -41))
  return true
}
scene.add(sun, new T.HemisphereLight(0xe0f2ff, 0x98799b, 1.82))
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
    m.castShadow = m.material === lit
    m.receiveShadow = m.castShadow
    m.computeBoundingSphere()
    out.add(m)
  })
  root.removeFromParent()
  return out
}
const lit = new T.MeshLambertMaterial({ flatShading: true }),
  basic = new T.MeshBasicMaterial()
export const time = { value: 0 }
const sky = new T.Mesh(
  new T.SphereGeometry(600, 32, 20),
  new T.ShaderMaterial({
    side: T.BackSide,
    depthWrite: false,
    vertexShader:
      'varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec3 v;
 void main(){vec3 d=normalize(v);float a=distance(d,normalize(vec3(-.55,.36,-1.)));
 vec3 c=mix(vec3(.89,.968,.98),vec3(.12,.59,.89),pow(smoothstep(-.08,.42,d.y),.49));
 c+=vec3(.34,.21,.08)*exp(-5.*a)+vec3(.5)*(1.-smoothstep(.05,.055,a));gl_FragColor=vec4(c,1.);}`,
  }),
)
scene.add(sky)
export const clouds = group(scene)
const white = new T.MeshBasicMaterial({ color: 0xfffdf4, fog: false })
for (let i = 0; i < 48; i++) {
  const a = i * 2.4,
    y = 40 + rnd() * 136
  for (let j = 0; j < 7; j++) {
    const o = new T.Mesh(rock, white)
    clouds.add(o)
    const s = 7 + rnd() * 28
    o.position.set(410 * cos(a) + j * 12, y + s * 0.16, 410 * sin(a))
    o.scale.set(s * 2, s * 0.68, 36)
  }
}
const cloudMesh = new T.InstancedMesh(rock, white, clouds.children.length)
clouds.children.forEach((o, i) => {
  o.updateMatrix()
  cloudMesh.setMatrixAt(i, o.matrix)
})
clouds.clear()
clouds.add(cloudMesh)
const landMat = new T.MeshLambertMaterial({
  vertexColors: true,
  flatShading: true,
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
landMat.onBeforeCompile = (shader) => {
  shader.vertexShader =
    'varying vec3 worldPoint;\n' +
    shader.vertexShader.replace(
      '#include <begin_vertex>',
      '#include <begin_vertex>\n worldPoint=position;',
    )
  shader.fragmentShader =
    'varying vec3 worldPoint;\n' +
    shader.fragmentShader.replace(
      '#include <normal_fragment_maps>',
      `
 #include <normal_fragment_maps>
 {
 vec3 slopeN=normalize(cross(dFdx(worldPoint),dFdy(worldPoint)));
 float wall=1.-smoothstep(.54,.82,abs(slopeN.y));
 vec2 q=vec2(worldPoint.x+worldPoint.z,worldPoint.y);
 float layer=q.y*.89+.43*sin(q.x*1.36)+.2*sin(q.x*.93+q.y*.62);
 float seam=fract(layer);
 float crag=sin(floor(layer)*35.+floor(q.x*.61+sin(layer))*47.);
 float band=smoothstep(.045,.1,seam)*(1.-smoothstep(.94,1.,seam));
 diffuseColor.rgb*=1.+wall*(.12*crag+.15*sin(layer*.82)-.22*(1.-band))*(1.-smoothstep(25.,120.,distance(cameraPosition,worldPoint)));
 }`,
    )
}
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
          const c = new T.Color(landColor(x, z, y, k)).multiplyScalar(
            0.89 + rnd() * 0.16,
          )
          if (k > 0.8) c.multiplyScalar(0.77 + 0.2 * sin(y * 0.75))
          col.push(c.r, c.g, c.b)
          if (i < 40 && j < 40)
            idx.push(n, n + 41, n + 1, n + 1, n + 41, n + 42)
        }
      const geo = new T.BufferGeometry()
      geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
      geo.setAttribute('color', new T.Float32BufferAttribute(col, 3))
      geo.setIndex(idx)
      const tile = new T.Mesh(geo, landMat)
      tile.receiveShadow = true
      scene.add(tile)
      tiles.push({ mesh: tile, x: x0 + 40, z: z0 + 40, near: geo.index!, far })
    }
  const water = new T.Mesh(
    new T.PlaneGeometry(800, 800).rotateX(-PI / 2),
    new T.ShaderMaterial({
      uniforms: { t: time },
      vertexShader:
        'varying vec3 p; void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec3 p;uniform float t;
 void main(){float d=length(cameraPosition-p);float w=sin(p.z*3.+t*2.+sin(p.x*1.7))+cos(p.x*.77+p.z*6.-t);
 vec3 col=mix(vec3(.025,.61,.76),vec3(.18,.85,.8),.5+.35*sin(p.x*.08+p.z*.07)+.1*w);
 col+=.48*smoothstep(1.86,1.98,w);
 gl_FragColor=vec4(mix(col,vec3(.71,.88,.94),1.-exp(-d*d*.000024)),1.);}`,
    }),
  )
  scene.add(water)
}
export const obstacles: { x: number; z: number; r: number; h: number }[] = []
function tree(x: number, z: number, s: number, autumn = false) {
  const y = ground(x, z),
    g = group(decor, x, y, z)
  obstacles.push({ x, z, r: 0.52 * s, h: 3 * s })
  g.scale.setScalar(s)
  g.rotation.y = rnd() * 6
  part(g, 0x583e30, 0, 1.55, 0, 0.52, 3.9, 0.55).rotation.z = 0.09
  if (!autumn && rnd() < 0.54) {
    for (let i = 0; i < 3; i++)
      part(
        g,
        [0x175550, 0x22765c, 0x449456][i],
        0,
        2.6 + i * 1.35,
        0,
        4.6 - i,
        3.7,
        4.6 - i,
        cone,
      )
  } else {
    for (let j = -1; j <= 1; j++) {
      part(g, 0x593831, j * 0.68, 2.6, 0, 0.31, 2.4, 0.36).rotation.z =
        -j * 0.76
      part(
        g,
        (autumn
          ? [0xd95a1c, 0xffb21e, 0xf38719]
          : [0x30794b, 0x92bd39, 0x56a634])[j + 1],
        j * 1.6,
        4.9 - abs(j) * 1.25,
        j * 0.48,
        4.7,
        3.95,
        4.7,
        rock,
      )
    }
  }
  shadow(g, 2.9).position.y = 0.12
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
function scenery() {
  for (let i = 0; i < 4400; i++) {
    let x = rnd() * 760 - 380,
      z = rnd() * 760 - 380
    if (
      ground(x, z) < 1 ||
      slope(x, z) > 0.65 ||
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
    if (hypot(x, z - 91) < 12 || hypot(x - 22, z + 25) < 20) continue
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
  tree(-7.9, 86, 1.32, true)
  tree(10, 86, 1.48)
  tree(-11, 85, 1.3)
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
    for (let j = 0; j < 6; j++)
      ruin(x + j * 5, z + (j % 2), 6 + rnd() * 13, 3, j === 0)
    part(decor, 0xcab99a, x + 2.5, ground(x, z) + 7, z, 9, 2, 3)
  }
  // Water follows the triangles of the slope down to the lakeshore.
  const falls = new T.BufferGeometry(),
    points = [],
    uv = [],
    idx = []
  for (let j = 0; j <= 31; j++)
    for (let i = 0; i < 7; i++) {
      const x = -92 + i * 1.55,
        z = -70 + j,
        k = j * 7 + i
      points.push(x, ground(x, z) + 0.37, z)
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
        uniforms: { t: time },
        side: T.DoubleSide,
        vertexShader:
          'varying vec2 q;void main(){q=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader: `uniform float t;varying vec2 q;void main(){float f=sin(q.x*57.+sin(q.y*13.-t*5.))*.25+sin(q.x*105.)*.15+.42;
 gl_FragColor=vec4(mix(vec3(.37,.82,.93),vec3(.97,1.,1.),f),1.);}`,
      }),
    ),
  )
  for (let j = 0; j < 54; j++) {
    const x = -92 + rnd() * 10,
      z = -55 + rnd() * 12
    if (ground(x, z) < 0.4)
      part(decor, -0xc1f4fb, x, 0.2, z, 3, rnd() * 2, 2, rock)
  }
  // Crown of distant alpine ridges
  for (let i = 0; i < 45; i++) {
    const a = i * 0.898,
      r = 425 + rnd() * 65,
      h = 42 + rnd() * 88
    part(decor, 0x6488b0, r * cos(a), h * 0.38, r * sin(a), 160, h, 155, cone)
    part(
      decor,
      0xedfaff,
      r * cos(a),
      h * 0.765,
      r * sin(a),
      37,
      h * 0.23,
      35.65,
      cone,
    )
  }
  batch(decor, 180)
}
// A camera-local meadow. Relocate only when crossing a tile boundary.
const blades = new T.BufferGeometry(),
  grassCount = 9000,
  verts = new Float32Array(grassCount * 9),
  colors = new Float32Array(verts.length)
const grass = new T.Mesh(
  blades,
  new T.ShaderMaterial({
    side: T.DoubleSide,
    uniforms: { t: time },
    vertexColors: true,
    vertexShader: `varying vec3 c;uniform float t;void main(){vec3 p=position;float h=mod(float(gl_VertexID),3.)==2.?1.:0.;p.x+=h*.088*sin(p.z*1.9+p.x+t*2.7);c=color*(.69+.55*h);gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
    fragmentShader: `varying vec3 c;void main(){gl_FragColor=vec4(c,1.);
 #include <colorspace_fragment>
 }`,
  }),
)
blades.setAttribute('position', new T.BufferAttribute(verts, 3))
blades.setAttribute('color', new T.BufferAttribute(colors, 3))
grass.frustumCulled = false
scene.add(grass)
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
  clouds.position.copy(camera.position)
  clouds.rotation.y = t * 0.003
  const X = Math.round(x / 8),
    Z = Math.round(z / 8),
    key = X + ',' + Z
  if (tile === key) return
  tile = key
  for (const o of tiles) {
    const d = hypot(o.x - x, o.z - z)
    o.mesh.geometry.setIndex(d > 235 ? o.far : o.near)
    o.mesh.visible = d < 550
  }
  let i = 0
  const c = new T.Color()
  for (let u = X - 2; u <= X + 2; u++)
    for (let v = Z - 2; v <= Z + 2; v++) {
      let n = (u * 763 + v * 18457 + 9371) | 0
      const rand = () =>
        ((n = Math.imul(n, 1664525) + 1013904223) >>> 0) / 4294967296
      for (let j = 0; j < 180; j++) {
        const a = (u + rand() - 0.5) * 8,
          b = (v + rand() - 0.5) * 8,
          y = ground(a, b)
        if (y < 0.6 || slope(a, b) > 0.75 || abs(a - trail(b)) < 1.6) continue
        const h = 0.14 + 0.32 * rand(),
          f = rand() < 0.15
        for (let l = -1; l <= 1; l += 2) {
          const k = i * 9,
            w = 0.035 + rand() * 0.063
          verts[k] = a - w
          verts[k + 1] = y - 0.07
          verts[k + 2] = b
          verts[k + 3] = a + w
          verts[k + 4] = y - 0.07
          verts[k + 5] = b + 0.032
          verts[k + 6] = a + l * h * 0.49
          verts[k + 7] = y + h
          verts[k + 8] = b
          c.set(rand() < 0.5 ? 0xd0e751 : 0x81bc2e)
          if (f && l === 1) {
            verts.set(
              [
                a - 0.071,
                y + h,
                b,
                a + 0.071,
                y + h + 0.045,
                b,
                a,
                y + h - 0.095,
                b + 0.03,
              ],
              k,
            )
            c.set(
              rand() > 0.36 ? 0xfffaf0 : rand() > 0.45 ? 0xffae04 : 0x9274ff,
            )
          }
          for (let m = 0; m < 9; m += 3) c.toArray(colors, k + m)
          i++
        }
      }
    }
  blades.setDrawRange(0, i * 3)
  blades.attributes.position.needsUpdate =
    blades.attributes.color.needsUpdate = true
}
export function buildWorld() {
  land()
  scenery()
}
