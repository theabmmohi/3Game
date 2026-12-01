import { Bone, BufferAttribute, Matrix4, Object3D, Quaternion, Skeleton, SkinnedMesh, Vector3 } from "three"
import { getBone } from "@/game/animations/bone"

/**
 * The bell sleeve ends in a wide black cuff that is skinned to the *elbow*, so it
 * is a rigid ring around the hand: the hand stays exactly in the middle of the
 * circle no matter how the arm moves.
 *
 * This gives the cuff a bone of its own at the wrist and a small damped lag, so
 * the cloth follows the arm a beat later instead of being welded to it. The
 * white part of the bell keeps following the elbow; only the cuff end (the
 * vertices closer to the wrist than half the forearm) is moved onto the new bone.
 *
 * The bone is placed at the wrist with the wrist's inverse bind matrix, so the
 * rest pose is unchanged: only the animated lag is new.
 */
const LAG = 0.045 // seconds of lag per rad/s of arm rotation
const MAX = 0.14 // radians (~8 deg) the cuff may tilt
const STIFFNESS = 90
const DAMPING = 9
const MAX_STEP = 0.05

type Cuff = {
  bone: Bone
  wrist: Bone
  theta: Vector3 // rotation vector in the wrist's local space
  vel: Vector3
  prev: Quaternion
  ready: boolean
}

const worldQ = new Quaternion()
const prevInv = new Quaternion()
const delta = new Quaternion()
const localInv = new Quaternion()
const axis = new Vector3()
const target = new Vector3()

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))

/** Adds a bone to this mesh's own skeleton (each skinned mesh has one). */
function addToSkeleton(skeleton: Skeleton, bone: Bone, inverseBind: Matrix4) {
  const index = skeleton.bones.length
  // SkeletonUtils shares the boneInverses array between every clone of the
  // model, so copy it before appending or the indices stop matching.
  skeleton.bones = skeleton.bones.slice()
  skeleton.boneInverses = skeleton.boneInverses.slice()
  skeleton.bones.push(bone)
  skeleton.boneInverses.push(inverseBind)
  skeleton.boneMatrices = new Float32Array(skeleton.bones.length * 16)
  if (skeleton.boneTexture) {
    skeleton.boneTexture.dispose()
    skeleton.boneTexture = null
  }
  skeleton.computeBoneTexture()
  return index
}

export function createSleeves(root: Object3D) {
  root.updateMatrixWorld(true)

  const cuffs: Cuff[] = []
  const meshes: SkinnedMesh[] = []
  root.traverse((o) => {
    if ((o as SkinnedMesh).isSkinnedMesh) meshes.push(o as SkinnedMesh)
  })

  for (const side of ["L", "R"] as const) {
    const wrist = getBone(root, `Wrist_${side}`)
    const elbow = getBone(root, `Elbow_${side}`)
    if (!wrist || !elbow) continue

    const elbowPos = elbow.getWorldPosition(new Vector3())
    const wristWorldPos = wrist.getWorldPosition(new Vector3())
    const forearm = wristWorldPos.distanceTo(elbowPos)
    if (!(forearm > 0)) continue

    const cuff = new Bone()
    cuff.name = `Sleeve_${side}`
    wrist.add(cuff)
    cuff.updateMatrixWorld(true)

    let reweighted = 0
    for (const mesh of meshes) {
      const skeleton = mesh.skeleton
      const wristIndex = skeleton.bones.indexOf(wrist)
      const elbowIndex = skeleton.bones.indexOf(elbow)
      if (wristIndex < 0 || elbowIndex < 0) continue

      const initialIndex = mesh.geometry.attributes.skinIndex as BufferAttribute | undefined
      const skinWeight = mesh.geometry.attributes.skinWeight
      if (!initialIndex || !skinWeight) continue

      // Which vertices are the cuff? Elbow-weighted vertices near the wrist.
      // Selection uses the posed bind pose (the model is still a T-pose here).
      const position = mesh.geometry.attributes.position
      const selected: { i: number; t: number }[] = []
      const p = new Vector3()
      for (let i = 0; i < position.count; i++) {
        let dominant = -1
        let weight = 0
        for (let k = 0; k < 4; k++) {
          const w = skinWeight.getComponent(i, k)
          if (w > weight) {
            weight = w
            dominant = initialIndex.getComponent(i, k)
          }
        }
        if (dominant !== elbowIndex || weight < 0.5) continue

        p.fromBufferAttribute(position, i)
        mesh.applyBoneTransform(i, p)
        p.applyMatrix4(mesh.matrixWorld)
        const d = p.distanceTo(wristWorldPos)
        if (d > forearm * 0.98) continue
        // The cuff (and the ring mesh around it) is fully on the new bone; the
        // bell fades back to the elbow over the rest of the forearm, so the two
        // meshes bend together instead of splitting at the cuff edge.
        const t = Math.min(1, Math.max(0, (forearm * 0.98 - d) / (forearm * 0.53)))
        selected.push({ i, t })
      }
      if (!selected.length) continue

      // The geometry is shared with the cached gltf scene and every other clone,
      // so reweight a private copy instead of the one everybody uses.
      mesh.geometry = mesh.geometry.clone()
      let skinIndex = mesh.geometry.attributes.skinIndex as BufferAttribute

      // The glb stores joint indices as bytes. Bone 276 would wrap to 20, so
      // widen the attribute before the new index is written into it.
      if (skinIndex.array instanceof Uint8Array) {
        skinIndex = new BufferAttribute(new Uint16Array(skinIndex.array), 4)
        mesh.geometry.setAttribute("skinIndex", skinIndex)
      }

      const cuffIndex = addToSkeleton(skeleton, cuff, skeleton.boneInverses[wristIndex].clone())
      const weights = mesh.geometry.attributes.skinWeight
      for (const { i, t } of selected) {
        let slot = -1
        for (let k = 0; k < 4; k++) {
          if (skinIndex.getComponent(i, k) === elbowIndex) {
            slot = k
            break
          }
        }
        if (slot < 0) continue

        const weight = weights.getComponent(i, slot)
        if (t >= 0.999) {
          skinIndex.setComponent(i, slot, cuffIndex)
          continue
        }

        // give the remaining elbow part its own slot, so the vertex keeps moving
        // partly with the forearm (and the total weight stays the same)
        let free = -1
        for (let k = 0; k < 4; k++) {
          if (weights.getComponent(i, k) === 0) {
            free = k
            break
          }
        }
        if (free < 0) {
          skinIndex.setComponent(i, slot, cuffIndex)
          continue
        }
        weights.setComponent(i, slot, weight * t)
        skinIndex.setComponent(i, slot, cuffIndex)
        weights.setComponent(i, free, weight * (1 - t))
        skinIndex.setComponent(i, free, elbowIndex)
      }
      skinIndex.needsUpdate = true
      weights.needsUpdate = true
      reweighted += selected.length
    }

    if (!reweighted) {
      wrist.remove(cuff)
      continue
    }

    cuffs.push({ bone: cuff, wrist, theta: new Vector3(), vel: new Vector3(), prev: new Quaternion(), ready: false })
  }

  function update(deltaTime: number) {
    if (!cuffs.length) return
    const dt = Math.min(Math.max(deltaTime, 1 / 240), MAX_STEP)

    // the walk runs before this; refresh the bones so the wrist is current
    root.updateMatrixWorld(true)

    for (const cuff of cuffs) {
      cuff.wrist.getWorldQuaternion(worldQ)

      if (!cuff.ready) {
        cuff.prev.copy(worldQ)
        cuff.ready = true
        continue
      }

      prevInv.copy(cuff.prev).invert()
      delta.copy(prevInv).multiply(worldQ) // arm rotation since the last frame
      cuff.prev.copy(worldQ)

      const angle = 2 * Math.acos(clamp(Math.abs(delta.w), -1, 1))
      axis.set(0, 0, 0)
      if (angle > 1e-5) {
        const s = Math.sin(angle / 2) || 1e-5
        axis.set(delta.x / s, delta.y / s, delta.z / s)
        localInv.copy(worldQ).invert()
        axis.applyQuaternion(localInv) // world axis -> wrist-local axis
      }

      // trailing target: opposite the arm's rotation, capped
      const omega = angle / dt
      target.copy(axis).multiplyScalar(-omega * LAG)
      if (target.length() > MAX) target.setLength(MAX)

      cuff.vel.addScaledVector(target.sub(cuff.theta), STIFFNESS * dt)
      cuff.vel.multiplyScalar(Math.exp(-DAMPING * dt))
      cuff.theta.addScaledVector(cuff.vel, dt)
      if (cuff.theta.length() > MAX) cuff.theta.setLength(MAX)

      const length = cuff.theta.length()
      if (length > 1e-5) {
        cuff.bone.quaternion.setFromAxisAngle(axis.copy(cuff.theta).normalize(), length)
      } else {
        cuff.bone.quaternion.identity()
      }
    }
  }

  return { update, count: cuffs.length }
}
