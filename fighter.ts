import * as T from 'three'
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js'
import { scene, group, shadow } from './art'
import { flightGear } from './actors'
import { clamp, sin } from './terrain'

const loader = new GLTFLoader()
export const combatants = Promise.all(
  ['Knight', 'Rogue'].map((n) => loader.loadAsync('./rig/' + n + '.glb')),
)
const prefix = '1H_Melee_Attack_'
// Playback maps each blade's fastest travel to a readable contact window.
export const moves = [
  {
    name: prefix + 'Slice_Horizontal',
    length: 0.51,
    from: 0.19,
    to: 0.365,
    damage: 1,
    reach: 0.42,
  },
  {
    name: prefix + 'Slice_Diagonal',
    length: 0.56,
    from: 0.31,
    to: 0.51,
    damage: 1,
    reach: 0.52,
  },
  {
    name: prefix + 'Chop',
    length: 0.76,
    from: 0.49,
    to: 0.64,
    damage: 2,
    reach: 0.63,
  },
  {
    name: '2H_Melee_Attack_Spin',
    length: 1.14,
    from: 0.19,
    to: 0.63,
    damage: 3,
    reach: 0.62,
  },
  {
    name: prefix + 'Stab',
    length: 0.58,
    from: 0.196,
    to: 0.39,
    damage: 2,
    reach: 1.34,
  },
  {
    name: prefix + 'Chop',
    length: 0.59,
    from: 0.47,
    to: 0.65,
    damage: 3,
    reach: 0,
  },
]
export function phase(index: number, p: number) {
  const m = moves[index],
    a = index === 2 ? 0.42 : index === 3 ? 0.24 : 0.295,
    b = index === 3 ? 0.75 : a + 0.29
  return p < a
    ? (m.from * p) / a
    : p < b
      ? m.from + ((p - a) / (b - a)) * (m.to - m.from)
      : m.to + ((p - b) / (1 - b)) * (1 - m.to)
}
export function fighter(asset: GLTF, clips: T.AnimationClip[], foe = false) {
  const root = group(scene),
    body = asset.scene
  root.add(body)
  const obj = (n: string) => body.getObjectByName(n)!
  const mixer = new T.AnimationMixer(body)
  // Leave a smaller head and longer silhouette than the source rig.
  const actions = new Map(
    clips.map((c) => {
      const clip = c.clone()
      clip.tracks = clip.tracks.filter(
        (k) => !k.name.endsWith('.scale') && !!obj(k.name.split('.')[0]),
      )
      const a = mixer.clipAction(clip)
      a.clampWhenFinished = true
      return [clip.name, a]
    }),
  )
  const sword = obj(foe ? 'Knife' : '1H_Sword') as T.Mesh
  const shield = obj('Badge_Shield')
  for (const n of [
    'Rectangle_Shield',
    'Spike_Shield',
    'Round_Shield',
    '1H_Sword_Offhand',
    '2H_Sword',
    'Knife_Offhand',
    '1H_Crossbow',
    '2H_Crossbow',
    'Throwable',
  ])
    obj(n)?.removeFromParent()
  const head = obj('head')
  head.scale.setScalar(foe ? 0.63 : 0.56)
  body.scale.set(0.88, 1.19, 0.95)
  sword.scale.y = foe ? 1.62 : 1.17
  body.traverse((o) => {
    if (o instanceof T.Mesh) {
      o.castShadow = true
      o.frustumCulled = false
      const mat = (o.material = o.material.clone())
      mat.roughness = 0.46
      mat.metalness = 0.06
      mat.onBeforeCompile = (s: T.WebGLProgramParametersWithUniforms) => {
        s.fragmentShader = s.fragmentShader.replace(
          '#include <opaque_fragment>',
          `
 float rim=pow(1.-max(0.,dot(normal,normalize(vViewPosition))),3.);
 outgoingLight+=vec3(.55,.71,.86)*rim*.46;
 outgoingLight+=vec3(.045,.067,.1)*smoothstep(-.45,.6,normal.y);
 #include <opaque_fragment>`,
        )
      }
      if (foe) mat.color.set(0xe79d94)
      if (o === sword) {
        mat.metalness = 0.08
        mat.emissive.set(foe ? 0x8b2815 : 0x8499a4)
      }
      if (o.name === 'Knight_Helmet') {
        mat.color.set(0xc9e4ff)
        mat.onBeforeCompile = (s: T.WebGLProgramParametersWithUniforms) => {
          s.fragmentShader = s.fragmentShader.replace(
            '#include <opaque_fragment>',
            `
 vec3 r=reflect(-normalize(vViewPosition),normal);
 outgoingLight+=mix(vec3(.035,.04,.08),vec3(.27,.43,.57),smoothstep(-.1,.5,r.y));
 outgoingLight+=vec3(.67,.54,.3)*pow(max(0.,dot(r,normalize(vec3(-.6,.5,.38)))),13.);
 #include <opaque_fragment>`,
          )
        }
      }
      if (o.name === 'Knight_Cape') {
        mat.map = null
        mat.color.set(0xd62014)
        mat.side = T.DoubleSide
        mat.onBeforeCompile = (s: T.WebGLProgramParametersWithUniforms) => {
          s.vertexShader =
            'uniform float clock; varying vec3 cloth;\n' +
            s.vertexShader.replace(
              '#include <begin_vertex>',
              `#include <begin_vertex>
 cloth=position;
 transformed.z-=.17+.19*length(position); transformed.z+=.067*length(position)*sin(6.*position.y+clock*4.+4.*position.x);`,
            )
          s.uniforms.clock = clock
          s.fragmentShader =
            'varying vec3 cloth;\n' +
            s.fragmentShader.replace(
              '#include <color_fragment>',
              `#include <color_fragment>
 float d=length(cloth);
 float mark=abs(abs(cloth.x)+abs(d-.43)-.154);
 if(mark<.022||abs(d-1.)<.024||abs(d-.94)<.009) diffuseColor.rgb=vec3(1.,.62,.15);`,
            )
        }
      }
    }
  })
  if (!foe) {
    const helm = obj('Knight_Helmet')
    const brass = new T.MeshStandardMaterial({
      color: 0xf0ad39,
      roughness: 0.31,
      metalness: 0.19,
    })
    const band = new T.Mesh(new T.TorusGeometry(0.545, 0.029, 6, 32), brass)
    band.rotation.x = Math.PI / 2
    band.position.y = 0.43
    band.scale.y = 1.06
    helm.add(band)
    const crest = new T.Mesh(
      new T.TubeGeometry(
        new T.CatmullRomCurve3([
          new T.Vector3(0, 0.88, 0.2),
          new T.Vector3(0, 1.16, -0.2),
          new T.Vector3(0, 1.04, -0.65),
          new T.Vector3(0, 0.61, -0.94),
        ]),
        18,
        0.127,
        8,
        false,
      ),
      new T.MeshStandardMaterial({ color: 0xdc2719 }),
    )
    crest.scale.x = 0.84
    helm.add(crest)
    const profile = new T.Shape()
    profile.moveTo(-0.084, 0.18)
    profile.lineTo(-0.058, 1.17)
    profile.lineTo(0, 1.41)
    profile.lineTo(0.058, 1.17)
    profile.lineTo(0.084, 0.18)
    profile.closePath()
    sword.geometry = new T.ExtrudeGeometry(profile, {
      depth: 0.02,
      bevelSize: 0.012,
      bevelThickness: 0.012,
      bevelSegments: 2,
    }).translate(0, 0, -0.01)
    sword.material = new T.MeshStandardMaterial({
      color: 0xebf8ff,
      emissive: 0x82acca,
      roughness: 0.21,
    })
    const fuller = new T.Mesh(
      new T.BoxGeometry(0.032, 0.86, 0.048),
      new T.MeshStandardMaterial({ color: 0x22808b, emissive: 0x094a61 }),
    )
    fuller.position.y = 0.65
    sword.add(fuller)
    const guard = new T.Mesh(new T.BoxGeometry(0.52, 0.062, 0.085), brass)
    guard.position.y = 0.186
    sword.add(guard)
    const hilt = new T.Mesh(
      new T.CylinderGeometry(0.043, 0.046, 0.49, 10),
      new T.MeshStandardMaterial({ color: 0x522c23 }),
    )
    hilt.position.y = -0.052
    sword.add(hilt)
    const gem = new T.Mesh(new T.OctahedronGeometry(0.104), brass)
    gem.position.y = -0.298
    sword.add(gem)
  }
  const clock = { value: 0 }
  const sh = shadow(scene, 0.56)
  const gear = foe ? null : flightGear(root, obj('handslotl'))
  let active: T.AnimationAction | undefined
  function pose(dt: number, name: string, speed = 1, progress?: number) {
    const a = actions.get(name)!
    if (a !== active) {
      if (active) active.fadeOut(0.075)
      a.reset()
        .setEffectiveWeight(1)
        .setLoop(progress === undefined ? T.LoopRepeat : T.LoopOnce, Infinity)
        .fadeIn(active ? 0.075 : 0.001)
        .play()
      active = a
    }
    a.paused = progress !== undefined
    if (progress !== undefined)
      a.time = clamp(progress, 0, 0.9999) * a.getClip().duration
    a.timeScale = speed
    mixer.update(dt)
    clock.value += dt
  }
  return { root, body, gear, sh, sword, shield, pose, obj }
}

const count = 13
export class Blade {
  base = new T.Vector3()
  tip = new T.Vector3()
  oldBase = new T.Vector3()
  oldTip = new T.Vector3()
  private buffer = new Float32Array(count * 6)
  private mesh: T.Mesh<T.BufferGeometry, T.MeshBasicMaterial>
  private samples = 0
  constructor() {
    const geo = new T.BufferGeometry(),
      indices = [],
      colors = []
    for (let i = 0; i < count; i++) {
      const k = 2 * i,
        f = (1 - i / count) ** 2
      colors.push(0.22 * f, 0.08 * f, 0.03 * f, f, 0.94 * f, 0.63 * f)
      if (i > 0) indices.push(k - 2, k - 1, k, k, k - 1, k + 1)
    }
    geo.setIndex(indices)
    geo.setAttribute('position', new T.BufferAttribute(this.buffer, 3))
    geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
    this.mesh = new T.Mesh(
      geo,
      new T.MeshBasicMaterial({
        side: T.DoubleSide,
        transparent: true,
        depthWrite: false,
        vertexColors: true,
        blending: T.AdditiveBlending,
      }),
    )
    this.mesh.frustumCulled = false
    this.mesh.visible = false
    scene.add(this.mesh)
  }
  sample(sword: T.Object3D, on: boolean, dt: number) {
    this.oldBase.copy(this.base)
    this.oldTip.copy(this.tip)
    sword.updateWorldMatrix(true, false)
    this.base.set(0, 0.18, 0).applyMatrix4(sword.matrixWorld)
    this.tip.set(0, 1.41, 0).applyMatrix4(sword.matrixWorld)
    if (on) {
      this.buffer.copyWithin(6, 0)
      this.base.clone().lerp(this.tip, 0.3).toArray(this.buffer)
      this.tip.toArray(this.buffer, 3)
      this.samples = Math.min(count, this.samples + 1)
      this.mesh.geometry.setDrawRange(0, (this.samples - 1) * 6)
      this.mesh.geometry.attributes.position.needsUpdate = true
      this.mesh.material.opacity = 1.35
      this.mesh.visible = true
    } else {
      this.samples = 0
      this.mesh.material.opacity -= dt * 8.2
      if (this.mesh.material.opacity <= 0) this.mesh.visible = false
    }
  }
  // Two triangles span the swept blade between fixed simulation substeps.
  contact(target: T.Vector3, r: number) {
    const tri = new T.Triangle(this.oldBase, this.oldTip, this.tip),
      p = new T.Vector3()
    tri.closestPointToPoint(target, p)
    if (p.distanceToSquared(target) <= r * r) return p
    tri.set(this.oldBase, this.tip, this.base).closestPointToPoint(target, p)
    return p.distanceToSquared(target) <= r * r ? p : null
  }
}
