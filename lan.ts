import { wardrobe } from './limbs'
import { face, type Expression } from './lanFace'
import { tunic } from './tunic'
import * as T from 'three'
import { skyState } from './landscape'

// Each joint gets one batch of colored shapes, including the small trim.
export function dressLan(
  body: T.Object3D,
  bone: (key: string) => T.Object3D,
  parts: T.Object3D,
) {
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
    s.uniforms.skyState = skyState
    s.fragmentShader =
      'uniform vec3 skyState; varying float exposure;\n' +
      s.fragmentShader.replace(
        '#include <color_fragment>',
        `
 #include <color_fragment>
 diffuseColor.rgb*=mix(vec3(.49,.53,.68),vec3(1.),smoothstep(-.19,-.045,exposure));
 diffuseColor.rgb*=mix(vec3(.4,.49,.74),vec3(1.),skyState.x);
 diffuseColor.rgb*=1.+.17*smoothstep(.66,.71,exposure);
 `,
      )
  }
  const outline = new T.MeshBasicMaterial({ color: 0x201927, side: T.BackSide })
  outline.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace(
      '#include <begin_vertex>',
      parts.userData.studio
        ? 'vec3 transformed=position+normal*.0025;'
        : 'vec3 transformed=position+normal*.006;',
    )
  }
  const { wear, rigid, mesh, updateSkin } = wardrobe(body, bone, parts)
  wear('Traveller', fabric, outline)
  wear('Coat', tunic(parts.userData.studio))
  const head = bone('head'),
    chest = bone('chest')
  const blink = face(head, rigid('Visage', head), parts.userData.studio)
  const locks = new T.Mesh(rigid('Locks', head), fabric)
  locks.castShadow = true
  head.add(locks)
  function hanging(name: string, parent: T.Object3D, offset: T.Vector3) {
    const g = rigid(name, parent, offset)
    const model = new T.Mesh(g, fabric)
    model.position.copy(offset)
    model.castShadow = true
    parent.add(model)
    model.add(new T.Mesh(g, outline))
    return model
  }
  const tail = hanging('Ponytail', head, new T.Vector3(0, 0.08925, -0.2023))
  const scarf = hanging('Sash', chest, new T.Vector3(0.107, 0.19, -0.165))
  shield.rotation.y = -0.34
  for (const [target, name] of [
    [club, 'Branch'],
    [shield, 'Buckler'],
  ] as const) {
    target.geometry = mesh(name).geometry
    target.material = fabric
    target.castShadow = true
    target.add(new T.Mesh(target.geometry, outline))
  }
  let mood: Expression = 'smile'
  let trail = 0,
    drift = 0,
    velocity = 0,
    windVelocity = 0,
    prev = 0
  return {
    updateSkin,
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
