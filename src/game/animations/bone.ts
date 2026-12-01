import { Bone, Object3D, Quaternion, Vector3 } from "three"

const q = new Quaternion()
const AXES = {
  x: new Vector3(1, 0, 0),
  y: new Vector3(0, 1, 0),
  z: new Vector3(0, 0, 1)
}

/** Find a bone by name. Skips the non-bone nodes that share names with bones (ER, Hear). */
export function getBone(root: Object3D, name: string) {
  let found: Bone | undefined
  root.traverse((o) => {
    if (!found && (o as Bone).isBone && o.name === name) found = o as Bone
  })
  return found
}

export function rotateBone(root: Object3D, name: string, axis: "x" | "y" | "z", degrees: number) {
  const bone = getBone(root, name)
  if (!bone) return

  bone.userData.rest ??= bone.quaternion.clone()

  q.setFromAxisAngle(AXES[axis], (degrees * Math.PI) / 180)
  bone.quaternion.copy(bone.userData.rest).multiply(q)
}
