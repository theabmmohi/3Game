import { clone } from "three/examples/jsm/utils/SkeletonUtils.js"
import { useGLTF } from "@react-three/drei"
import { Box3, Group, Vector3 } from "three"
import { useMemo, useRef } from "react"
import { useFrame } from "@react-three/fiber"
import { createWalk } from "@/game/animations/walk"
import { createSecondaryMotion } from "@/game/animations/secondary"
import { createSleeves } from "@/game/animations/sleeves"
import { createBlink } from "@/game/animations/blink"
import { motion } from "@/game/input"

export function Character({ height }: { height: number }) {
  const { scene } = useGLTF("/models/character.glb")

  const rig = useMemo(() => {
    const copy = clone(scene)

    copy.rotation.y = Math.PI
    copy.traverse((child) => (child.frustumCulled = false))
    copy.updateMatrixWorld(true)

    // The eyes are separate meshes rather than skinned to the head. Reparent
    // their containers while preserving their current world position so they
    // follow the head's small animation instead of appearing to slide around.
    const head = copy.getObjectByName("Head_M")
    if (head) {
      for (const name of ["LEyes", "REyes"]) {
        const eyes = copy.getObjectByName(name)
        if (eyes) head.attach(eyes)
      }
      copy.updateMatrixWorld(true)
    }

    const walk = createWalk(copy) // also lowers the arms from the T-pose
    const secondary = createSecondaryMotion(copy)
    const sleeves = createSleeves(copy)
    const blink = createBlink(copy)

    const box = new Box3().setFromObject(copy)
    const size = box.getSize(new Vector3())
    const hips = copy.getObjectByName("Root_M")!.getWorldPosition(new Vector3())
    const scale = height / size.y

    copy.scale.setScalar(scale)
    copy.position.set(-hips.x * scale, -box.min.y * scale, -hips.z * scale)

    return { model: copy, walk, secondary, sleeves, blink }
  }, [scene, height, createBlink])

  // the body drops as the legs spread so the feet stay near the ground
  const body = useRef<Group>(null)
  useFrame((_, delta) => {
    const bob = rig.walk.update(delta, motion.walk, motion.sprint, motion.jumping)
    if (body.current) body.current.position.y = -bob
    rig.sleeves.update(delta)
    rig.secondary.update(delta, motion.vx, motion.vz)
    rig.blink.update(delta)
  })

  return (
    <group ref={body}>
      <primitive object={rig.model} />
    </group>
  )
}
