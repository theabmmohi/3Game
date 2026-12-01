import { Bone, Object3D, Quaternion, Vector3 } from "three"

/**
 * Spring physics for the skirt and hair. Those 182 bones (`jointNNN` and `SKT1`-`SKT8`)
 * hang under Spine1_M and Head_M, have no animation, and stay frozen when the body moves.
 *
 * Each bone gets a direction vector that is pulled toward where the body would put it,
 * but with a spring and damping of its own: it lags behind when the character walks or
 * turns, then swings past and settles. Chains are processed parent first, so a bending
 * strand carries its children with it.
 *
 * Walking also drags the root of every chain backwards (`WIND`), the way air and
 * inertia push cloth back. It swings forward again when you stop.
 *
 * Moving hair is gently kept outside its authored distance from the body axis,
 * which stops the front strands from passing through the head and torso. The
 * rule is off at rest so it does not change the idle shape.
 */
const CHAIN = /^(joint\d+|SKT\d+)$/
const HAIR_PARENTS = ["Hear", "Hear1CT", "ER"]
const INWARD = 0.82

const STIFFNESS = 900 // how hard the first bone of a chain is pulled to its rest direction
const DAMPING = 0.45 // share of critical damping; lower wobbles more
const DEPTH_FALLOFF = 0.92 // joints further out are looser, so tips trail further
const MAX_STEP = 0.05 // seconds; a long frame must not blow the spring up
const WIND = 0.17 // how far a strand leans back per m/s of walking

type Joint = {
  bone: Bone
  rest: Quaternion // rest rotation, relative to the parent bone
  local: Vector3 // the bone's own direction, in its local space
  dir: Vector3 // simulated direction in world space
  vel: Vector3 // how fast that direction is turning
  world: Quaternion // simulated world rotation, used by the children
  stiffness: number
  damping: number
  root: boolean // first bone of its chain, where the drag is applied
  depth: number // distance from the chain root
  hair: boolean
  length: number // bone length in (unscaled) world units
  minRadius: number
  tip: Vector3 // where this bone ends this frame, for its children
}

const targetQ = new Quaternion()
const correction = new Quaternion()
const inverse = new Quaternion()
const restDir = new Vector3()
const targetDir = new Vector3()
const pull = new Vector3()
const identity = new Quaternion()
const startPos = new Vector3()
const scaleVec = new Vector3()
const pelvisPos = new Vector3()
const radial = new Vector3()

/**
 * The direction a bone points, expressed in its own space: the offset to its
 * first child. The last bone of a strand has no child, so it keeps pointing the
 * way the segment above it points.
 */
function localDirection(bone: Bone, world: Quaternion) {
  for (const child of bone.children) {
    if (child.position.lengthSq() > 0) return child.position.clone().normalize()
  }

  const parent = bone.parent
  if (!parent || bone.position.lengthSq() === 0) return new Vector3(1, 0, 0)

  const parentWorld = parent.getWorldQuaternion(new Quaternion())
  const inWorld = bone.position.clone().normalize().applyQuaternion(parentWorld)
  return inWorld.applyQuaternion(world.clone().invert())
}

export function createSecondaryMotion(root: Object3D) {
  root.updateMatrixWorld(true)

  let rootM: Bone | undefined
  root.traverse((o) => {
    const bone = o as Bone
    if (!rootM && bone.isBone && bone.name === "Root_M") rootM = bone
  })
  const pelvis = rootM ? rootM.getWorldPosition(new Vector3()) : new Vector3()

  const chainBones = new Set<Bone>()
  root.traverse((o) => {
    const bone = o as Bone
    if (bone.isBone && CHAIN.test(bone.name)) chainBones.add(bone)
  })

  // traverse() visits parents before children, so this order is already correct.
  const joints: Joint[] = []
  const byBone = new Map<Bone, Joint>()

  root.traverse((o) => {
    const bone = o as Bone
    if (!chainBones.has(bone)) return

    const rest = bone.quaternion.clone()
    const world = bone.getWorldQuaternion(new Quaternion())
    const local = localDirection(bone, world)

    // the depth inside the chain decides how loose the joint is
    let depth = 0
    for (let p = bone.parent as Bone | null; p && chainBones.has(p); p = p.parent as Bone | null) depth++
    const isRoot = !chainBones.has(bone.parent as Bone)

    let chainRoot = bone
    while (chainBones.has(chainRoot.parent as Bone)) chainRoot = chainRoot.parent as Bone
    const hair = !!chainRoot.parent && HAIR_PARENTS.includes(chainRoot.parent.name)

    const stiffness = STIFFNESS * Math.pow(DEPTH_FALLOFF, depth)
    const origin = bone.getWorldPosition(new Vector3())
    const child = bone.children.find((c) => c.position.lengthSq() > 0)
    const length = child ? origin.distanceTo(child.getWorldPosition(new Vector3())) : 0
    const minRadius = hair ? Math.hypot(origin.x - pelvis.x, origin.z - pelvis.z) * INWARD : 0

    const joint: Joint = {
      bone,
      rest,
      local,
      dir: local.clone().applyQuaternion(world),
      vel: new Vector3(),
      world,
      stiffness,
      damping: 2 * Math.sqrt(stiffness) * DAMPING,
      root: isRoot,
      depth,
      hair,
      length,
      minRadius,
      tip: new Vector3()
    }
    joints.push(joint)
    byBone.set(bone, joint)
  })

  // parents that are part of the animated body (Spine1_M, Hear, ...)
  const parents = new Map<Object3D, Quaternion>()
  for (const joint of joints) {
    const parent = joint.bone.parent
    if (parent && !byBone.has(parent as Bone)) parents.set(parent, new Quaternion())
  }

  function update(delta: number, vx = 0, vz = 0) {
    const dt = Math.min(delta, MAX_STEP)

    // walking drags every chain backwards, in world space
    const windX = -vx * WIND
    const windZ = -vz * WIND

    root.updateMatrixWorld(true)
    const scale = root.getWorldScale(scaleVec).x
    if (rootM) rootM.getWorldPosition(pelvisPos)

    // current world rotation of the body parts the chains hang from
    for (const [object, quat] of parents) object.getWorldQuaternion(quat)

    for (const joint of joints) {
      const parent = joint.bone.parent as Bone
      const parentJoint = byBone.get(parent)
      const parentWorld = parentJoint?.world ?? parents.get(parent) ?? identity

      if (parentJoint) startPos.copy(parentJoint.tip)
      else parent.getWorldPosition(startPos)

      // where the un-simulated bone would point this frame
      targetQ.copy(parentWorld).multiply(joint.rest)
      restDir.copy(joint.local).applyQuaternion(targetQ)

      // ...and where the spring is heading: rest, plus the walking drag
      targetDir.copy(restDir)
      if (joint.root) targetDir.set(restDir.x + windX, restDir.y, restDir.z + windZ).normalize()

      // spring: pull toward the target, drag the velocity back toward zero
      pull.copy(targetDir).sub(joint.dir)
      joint.vel.addScaledVector(pull, joint.stiffness * dt)
      joint.vel.multiplyScalar(Math.exp(-joint.damping * dt))
      joint.dir.addScaledVector(joint.vel, dt).normalize()

      joint.tip.copy(startPos).addScaledVector(joint.dir, joint.length * scale)

      // Only constrain hair while moving; idle keeps the model's authored pose.
      if (Math.abs(vx) + Math.abs(vz) > 0.05 && joint.hair && joint.depth >= 2 && joint.length > 0) {
        const min = joint.minRadius * scale
        const dx = joint.tip.x - pelvisPos.x
        const dz = joint.tip.z - pelvisPos.z
        const radius = Math.hypot(dx, dz)
        if (min > 0.04 && radius < min) {
          const k = min / Math.max(radius, 1e-4)
          joint.tip.x = pelvisPos.x + dx * k
          joint.tip.z = pelvisPos.z + dz * k
          joint.dir.copy(joint.tip).sub(startPos).normalize()

          radial.set(dx, 0, dz)
          if (radial.lengthSq() > 1e-8) {
            radial.normalize()
            const inward = joint.vel.dot(radial)
            if (inward < 0) joint.vel.addScaledVector(radial, -inward)
          }
        }
      }

      // rotate the rest pose so the bone points along the simulated direction
      correction.setFromUnitVectors(restDir, joint.dir)
      joint.world.copy(correction).multiply(targetQ)

      inverse.copy(parentWorld).invert()
      joint.bone.quaternion.copy(inverse).multiply(joint.world)
    }
  }

  return { update }
}
