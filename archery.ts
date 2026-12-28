import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { ground } from './terrain'

const V = T.Vector3
const yAxis = new V(0, 1, 0)
const arrowMaterial = new T.MeshBasicMaterial({ vertexColors: true })
function buildArrow() {
  const parts: T.BufferGeometry[] = []
  function add(g: T.BufferGeometry, color: number, z: number) {
    const geom = g
      .toNonIndexed()
      .rotateX(Math.PI / 2)
      .translate(0, 0, z)
    const colors = new Float32Array(geom.attributes.position.count * 3),
      c = new T.Color(color)
    for (let i = 0; i < colors.length; i += 3) c.toArray(colors, i)
    geom.setAttribute('color', new T.BufferAttribute(colors, 3))
    parts.push(geom)
  }
  add(new T.CylinderGeometry(0.014, 0.014, 0.92, 7), 0xffdd94, -0.52)
  add(new T.ConeGeometry(0.048, 0.15, 6), 0x9cf8ff, -0.075)
  for (let i = 0; i < 3; i++)
    add(
      new T.BoxGeometry(0.067, 0.165, 0.009)
        .translate(0.032, 0, 0)
        .rotateY((i * 2 * Math.PI) / 3),
      0xf5ffff,
      -0.875,
    )
  return mergeGeometries(parts)
}
const bolt = buildArrow()
const trace = new T.ConeGeometry(0.028, 2.5, 6)
  .rotateX(-Math.PI / 2)
  .translate(0, 0, -1.35)
const traceMaterial = new T.MeshBasicMaterial({
  color: 0xffeca1,
  transparent: true,
  opacity: 0.66,
  depthWrite: false,
  blending: T.AdditiveBlending,
})
export function arrow(flying = false) {
  const mesh = new T.Mesh(bolt, arrowMaterial)
  if (flying) mesh.add(new T.Mesh(trace, traceMaterial))
  return mesh
}
export function longbow(root: T.Group) {
  const bow = new T.Group()
  root.add(bow)
  const wood = new T.MeshBasicMaterial({ color: 0x61351f }),
    brass = new T.MeshBasicMaterial({ color: 0xffc65a }),
    silk = new T.MeshBasicMaterial({ color: 0xfff5d4 })
  const string = new T.CylinderGeometry(0.006, 0.006, 1, 5)
  const strings: T.Mesh[] = []
  for (const s of [-1, 1]) {
    const pts = [
      new V(),
      new V(0, 0.23 * s, 0.038),
      new V(0, 0.51 * s, -0.039),
      new V(0, 0.72 * s, -0.204),
      new V(0, 0.82 * s, -0.185),
    ]
    const curve = new T.CatmullRomCurve3(pts)
    const stave = new T.Mesh(new T.TubeGeometry(curve, 22, 0.034, 8), wood)
    bow.add(stave)
    const accent = new T.Mesh(new T.TubeGeometry(curve, 22, 0.012, 6), brass)
    accent.position.z = -0.028
    bow.add(accent)
    for (const f of [0.18, 0.25, 0.86, 0.99]) {
      const band = new T.Mesh(
        new T.CylinderGeometry(0.042, 0.042, 0.043, 8),
        brass,
      )
      band.position.copy(curve.getPoint(f))
      band.quaternion.setFromUnitVectors(yAxis, curve.getTangent(f))
      bow.add(band)
    }
    const line = new T.Mesh(string, silk)
    bow.add(line)
    strings.push(line)
  }
  const nocked = arrow()
  bow.add(nocked)
  const d = new V()
  function pull(length: number, show: boolean, pitch: number) {
    bow.rotation.set(pitch, 0, 0.22)
    bow.position.set(
      -0.25,
      1.51 - 0.53 * Math.sin(pitch),
      0.54 * Math.cos(pitch),
    )
    nocked.position.set(-0.038, 0.026, 0.98 - length)
    nocked.visible = show
    for (let i = 0; i < 2; i++) {
      const line = strings[i]
      d.set(0.035, (i ? 1 : -1) * 0.82, length - 0.185)
      line.position.set(-0.035, 0, -length).addScaledVector(d, 0.5)
      line.scale.y = d.length()
      line.quaternion.setFromUnitVectors(yAxis, d.normalize())
    }
  }
  return { bow, pull, nocked }
}

// Constant gravity with light linear drag. Compensate at the selected point.
export const gravity = 9.8,
  drag = 0.085
export function launch(origin: T.Vector3, target: T.Vector3, speed: number) {
  const v = target.clone().sub(origin)
  const duration =
    -Math.log(1 - Math.min(0.8, (v.length() * drag) / speed)) / drag
  v.y += gravity * duration * duration * 0.52
  return v.normalize().multiplyScalar(speed)
}
export function lineClear(a: T.Vector3, b: T.Vector3) {
  const n = Math.ceil(a.distanceTo(b) / 1.2)
  for (let i = 1; i < n; i++) {
    const f = i / n
    if (
      ground(a.x + (b.x - a.x) * f, a.z + (b.z - a.z) * f) >
      a.y + (b.y - a.y) * f
    )
      return false
  }
  return true
}
