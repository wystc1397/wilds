import * as T from 'three'
import { clamp } from './terrain'

type Joint = (name: string) => T.Object3D
const V = T.Vector3
const axis = new V(0, 1, 0)

// Solve each arm in the chest's local space. The original clips continue to
// drive hips and feet during aiming, with elbows guided by a separate pole.
function arm(bone: Joint, side: string) {
  const upper = bone('upperarm' + side),
    lower = bone('lowerarm' + side),
    wrist = bone('wrist' + side),
    hand = bone('hand' + side)
  const a = lower.position.length(),
    b = wrist.position.length() + hand.position.length() + 0.068
  const dir = new V(),
    bend = new V(),
    fore = new V(),
    rotation = new T.Quaternion(),
    undo = new T.Quaternion()
  return (target: T.Vector3, pole: T.Vector3, weight: number) => {
    dir.copy(target).sub(upper.position)
    const length = T.MathUtils.clamp(dir.length(), b - a + 0.003, b + a - 0.001)
    dir.normalize()
    const along = (length * length + a * a - b * b) / (2 * length)
    bend
      .copy(pole)
      .addScaledVector(dir, -pole.dot(dir))
      .normalize()
      .multiplyScalar(Math.sqrt(Math.max(0, a * a - along * along)))
      .addScaledVector(dir, along)
    fore.copy(dir).multiplyScalar(length).sub(bend).normalize()
    rotation.setFromUnitVectors(axis, bend.normalize())
    fore.applyQuaternion(undo.copy(rotation).invert())
    upper.quaternion.slerp(rotation, weight)
    lower.quaternion.slerp(rotation.setFromUnitVectors(axis, fore), weight)
    wrist.quaternion.slerp(rotation.identity(), weight)
    hand.quaternion.slerp(rotation, weight)
  }
}

export function traveller(bone: Joint, club: T.Mesh, shield: T.Object3D) {
  const chest = bone('chest'),
    hip = bone('hips')
  const back = shield.clone()
  back.position.set(0.11, -0.14, -0.254)
  back.rotation.set(0.08, Math.PI - 0.11, -0.35)
  back.scale.setScalar(0.89)
  chest.add(back)
  const stick = club.clone()
  stick.scale.set(1, 1.04, 1)
  stick.rotation.set(0.1, 0, -1.09)
  stick.position.set(-0.62, 0.06, -0.257)
  hip.add(stick)
  const arms = [arm(bone, 'l'), arm(bone, 'r')]
  const v = new V(),
    p = new V(),
    toe = new V()
  const inverse = new T.Matrix4(),
    relative = new T.Matrix4()
  const knees = [bone('lowerlegl'), bone('lowerlegr')]
  const kneeDepth = (knee: T.Object3D) => {
    knee.updateWorldMatrix(true, false)
    return toe.setFromMatrixPosition(knee.matrixWorld).applyMatrix4(inverse).z
  }
  let swing = 0
  return (
    dt: number,
    pace: number,
    stow: boolean,
    free: boolean,
    aim: T.Object3D | null,
    draw: number,
    climb: boolean,
    glide: boolean,
    phase: number,
  ) => {
    back.visible = stick.visible = stow
    const k = 1 - Math.exp(-18 * dt)
    swing += ((free ? pace : 0) - swing) * k
    if (free) chest.rotateX(swing * 0.04)
    if (aim) {
      chest.quaternion
        .copy(hip.quaternion)
        .multiply(bone('spine').quaternion)
        .invert()
      chest.rotateY(-0.92)
      bone('head').quaternion.setFromAxisAngle(axis, 0.94)
      bone('head').rotateX(aim.rotation.x * 0.46)
    }
    if (!free && !aim && !climb && !glide) return
    chest.updateWorldMatrix(true, false)
    inverse.copy(chest.matrixWorld).invert()
    if (aim) {
      aim.updateWorldMatrix(true, false)
      relative.multiplyMatrices(inverse, aim.matrixWorld)
      arms[0](v.set(0, 0, 0).applyMatrix4(relative), p.set(1, -1, 0), 1)
      arms[1](
        v.set(-0.035, 0, -draw).applyMatrix4(relative),
        p.set(-1, 0, -1),
        1,
      )
      return
    }
    inverse.copy(hip.matrixWorld).invert()
    const lead = clamp(
      (kneeDepth(knees[1]) - kneeDepth(knees[0])) * 3.35,
      -1,
      1,
    )
    for (let i = 0; i < 2; i++) {
      const sign = i === 0 ? 1 : -1
      if (glide) {
        v.set(sign * 0.44, 0.56, 0.16)
      } else if (climb) {
        v.set(sign * 0.275, 0.28 + 0.34 * sign * Math.sin(phase), 0.35)
      } else {
        // Opposite arm advances with the leading leg, even during crossfades.
        const stride = lead * sign * swing
        v.set(
          sign * (0.295 + 0.044 * swing),
          -0.49 + 0.39 * swing + 0.36 * stride,
          0.04 + 0.14 * swing + 0.26 * stride,
        )
      }
      arms[i](
        v,
        p.set(sign * 0.33, -1, -0.28),
        glide || climb ? 1 : clamp(0.79 + swing),
      )
    }
  }
}
