import * as T from 'three'
import { clamp, ground } from './terrain'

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
          -0.52 + 0.29 * swing + 0.24 * stride,
          0.075 + 0.09 * swing + 0.34 * stride,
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

// Two passes of cyclic coordinate descent. Each correction is solved in
// parent space so the body scale and slope don't stretch the leg bones.
function footPlant(bone: Joint, side: string) {
  const thigh = bone('upperleg' + side),
    shin = bone('lowerleg' + side),
    foot = bone('foot' + side)
  const origin = new V(),
    tip = new V(),
    goal = new V(),
    a = new V(),
    b = new V()
  const q = new T.Quaternion(),
    id = new T.Quaternion(),
    inv = new T.Matrix4()
  const joints = [shin, thigh]
  let lift = 0,
    tilt = 0,
    bank = 0
  return (dt: number, base: number, weight: number) => {
    if (!weight) {
      lift = tilt = bank = 0
      return
    }
    foot.getWorldPosition(goal)
    const x = goal.x,
      z = goal.z
    const influence = weight * clamp((base + 0.36 - goal.y) / 0.19)
    const alpha = 1 - Math.exp(-dt * 24)
    lift += (clamp(ground(x, z) - base, -0.09, 0.16) * influence - lift) * alpha
    goal.y += lift
    const parent = thigh.parent!
    parent.getWorldQuaternion(q)
    const forward = a.set(0, 0, 1).applyQuaternion(q)
    const dx = forward.x * 0.13,
      dz = forward.z * 0.13
    tilt +=
      (clamp(
        (ground(x + dx, z + dz) - ground(x - dx, z - dz)) / 0.26,
        -0.42,
        0.42,
      ) *
        influence -
        tilt) *
      alpha
    bank +=
      (clamp(
        (ground(x + dz, z - dx) - ground(x - dz, z + dx)) / 0.26,
        -0.32,
        0.32,
      ) *
        influence -
        bank) *
      alpha
    if (Math.abs(lift) > 0.002)
      for (let i = 0; i < 2; i++)
        for (const j of joints) {
          foot.getWorldPosition(tip)
          inv.copy(j.parent!.matrixWorld).invert()
          origin.copy(j.position)
          a.copy(tip).applyMatrix4(inv).sub(origin).normalize()
          b.copy(goal).applyMatrix4(inv).sub(origin).normalize()
          q.setFromUnitVectors(a, b)
          j.quaternion.premultiply(id.identity().rotateTowards(q, 0.24))
        }
    foot.rotateX(-tilt)
    foot.rotateZ(bank * 0.7)
  }
}
export function kinetics(bone: Joint, body: T.Object3D) {
  const feet = ['l', 'r'].map((s) => footPlant(bone, s))
  const chest = bone('chest'),
    hips = bone('hips'),
    head = bone('head')
  const shins = ['l', 'r'].map((s) => bone('lowerleg' + s)),
    legs = ['l', 'r'].map((s) => bone('upperleg' + s))
  let old = 0,
    lean = 0,
    turn = 0,
    pace = 0,
    flight = 0,
    roll = 0,
    braking = 0,
    gaitSpeed = 0,
    wallBlend = 0,
    clock = 0
  return (
    dt: number,
    y: number,
    angle: number,
    speed: number,
    free: boolean,
    air: boolean,
    glide: boolean,
    swim: boolean,
    climbing: boolean,
    phase: number,
    landing: number,
    move: number,
    swing: number,
    contact: number,
    finish: number,
  ) => {
    clock += dt
    const mix = 1 - Math.exp(-dt * 11)
    const delta = Math.atan2(Math.sin(angle - old), Math.cos(angle - old))
    old = angle
    // Ease into a wall even when a single collision step changes the movement mode.
    wallBlend += ((climbing ? 1 : 0) - wallBlend) * (1 - Math.exp(-dt * 18))
    const drive = free ? speed : 0
    braking +=
      (clamp((gaitSpeed - drive) * 2.3) - braking) * (1 - Math.exp(-dt * 18))
    gaitSpeed += (drive - gaitSpeed) * (1 - Math.exp(-dt * 6))
    turn += (clamp(delta / Math.max(dt, 0.001), -4, 4) * drive - turn) * mix
    lean += (clamp((drive - pace) * 0.42, -0.14, 0.17) - lean) * mix
    pace += (drive - pace) * mix
    flight += ((swim ? 1.14 : glide ? 0.26 : 0) - flight) * mix
    roll += ((glide ? clamp(delta * 4, -0.42, 0.42) : 0) - roll) * mix
    body.rotation.set(flight, 0, roll)
    if (free) {
      chest.rotateX(
        0.088 * pace + lean + 0.035 * Math.sin(clock * 2.6) * (1 - pace),
      )
      chest.rotateZ(-turn * 0.047)
      hips.rotateY(turn * 0.028)
      chest.rotateY(-turn * 0.043)
      head.rotateY(-turn * 0.035 + 0.075 * Math.sin(clock * 0.87) * (1 - pace))
      chest.rotateX(-braking * 0.21)
      hips.rotateX(0.18 * braking)
      for (let i = 0; i < 2; i++) {
        legs[i].rotateX(braking * (i ? 0.19 : 0.32))
        shins[i].rotateX(-0.36 * braking)
      }
      head.rotateY(turn * 0.053)
      head.rotateX(-lean * 0.65 - 0.04 * pace)
      const squash = clamp(landing / 0.21)
      chest.rotateX(0.23 * squash)
      hips.rotateX(0.065 * squash)
    }
    if (move >= 0) {
      const prep = clamp(swing / contact)
      const strike = clamp((swing - contact) / (finish - contact))
      const recover = clamp((swing - finish) / (1 - finish))
      const twist =
        Math.sin(prep * Math.PI * 0.5) - 1.82 * strike + 0.82 * recover
      const side = move === 1 ? -1 : 1
      chest.rotateY(side * twist * (move === 3 ? 0.14 : 0.088))
      chest.rotateX(
        (move === 2 || move === 5 ? 0.19 : 0.09) * (strike - recover) -
          0.06 * Math.sin(prep * Math.PI),
      )
      // Weight shifts from the rear leg through the hips, then the shoulders settle.
      const load = Math.sin(prep * Math.PI)
      const drive = strike - recover
      hips.rotateY(side * twist * 0.085)
      hips.rotateX(-0.052 * load + 0.064 * drive)
      legs[0].rotateX(-0.12 * load + 0.07 * drive)
      shins[0].rotateX(-0.15 * load)
      chest.rotateZ(side * (0.06 * load - 0.08 * drive))
      head.rotateY(-side * twist * 0.075)
    }
    // On top of a pillar the terrain lies below the actual contact surface.
    const plant =
      free &&
      !air &&
      !climbing &&
      !swim &&
      Math.abs(y - ground(body.parent!.position.x, body.parent!.position.z)) <
        0.2
        ? (1 - wallBlend) * (1 - 0.45 * clamp(landing / 0.21))
        : 0
    for (let i = 0; i < 2; i++) {
      const sign = i ? 1 : -1
      if (climbing || (free && wallBlend > 0.001)) {
        const step = 0.5 + 0.5 * Math.sin(phase) * sign
        legs[i].rotateX((0.25 + 0.34 * step) * wallBlend)
        shins[i].rotateX(-0.42 * step * wallBlend)
      } else if (swim || glide) {
        legs[i].rotateX(
          sign * (swim ? 0.29 : 0.07) * Math.sin(clock * (swim ? 7 : 3)),
        )
        shins[i].rotateX(-0.18)
      }
      feet[i](dt, y, plant)
    }
  }
}
