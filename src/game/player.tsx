import { CapsuleCollider, RigidBody, useRapier, type RapierCollider, type RapierRigidBody } from "@react-three/rapier"
import { Group, Vector3, Euler, MathUtils, Quaternion } from "three"
import { useKeyboardControls } from "@react-three/drei"
import { useFrame, useThree } from "@react-three/fiber"
import { useRef, useEffect } from "react"
import { Character } from "@/game/character"
import { input, motion } from "@/game/input"

const HEIGHT = 1.75
const DISTANCE = 1.75
const lookOffset = new Vector3(0, 1.75, 0)
const pivot = new Vector3()
const offset = new Vector3()
const euler = new Euler()

const WALK_SPEED = 1.25 // metres per second
const SPRINT_SPEED = 2.5 // metres per second while Shift is held
const JUMP_HEIGHT = 0.5 // metres
const GRAVITY = 9.78876 // m/s², estimated at RAJUK Uttara Model College
const JUMP_VELOCITY = Math.sqrt(2 * GRAVITY * JUMP_HEIGHT)
const direction = new Vector3()
const Y = new Vector3(0, 1, 0)
const targetQuat = new Quaternion()
const currentPosition = new Vector3()

export function Player({ onReady }: { onReady: () => void }) {
  const body = useRef<RapierRigidBody>(null)
  const collider = useRef<RapierCollider>(null)
  const visual = useRef<Group>(null)
  const jumpWasPressed = useRef(false)
  const grounded = useRef(false)
  const ready = useRef(false)
  const { world, rapier } = useRapier()
  const groundRay = useRef<InstanceType<typeof rapier.Ray> | null>(null)
  const [, getKeys] = useKeyboardControls()
  const { gl } = useThree()

  useEffect(() => {
    groundRay.current = new rapier.Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: -1, z: 0 })
    return () => {
      groundRay.current = null
    }
  }, [rapier])

  useEffect(() => {
    const canvas = gl.domElement
    const lock = () => canvas.requestPointerLock()
    const move = (e: MouseEvent) => {
      if (document.pointerLockElement !== canvas) return
      input.yaw -= e.movementX * 0.002 * (input.sensitivity / 50)
      input.pitch = MathUtils.clamp(input.pitch + e.movementY * 0.002 * (input.sensitivity / 50), -0.1, 1.2)
    }
    canvas.addEventListener("click", lock)
    document.addEventListener("mousemove", move)
    return () => {
      canvas.removeEventListener("click", lock)
      document.removeEventListener("mousemove", move)
    }
  }, [gl])

  useFrame((state, delta) => {
    if (!body.current || !collider.current) return

    const position = body.current.translation()
    currentPosition.set(position.x, position.y, position.z)

    // The player body is dynamic, so Rapier applies gravity and resolves floor contacts.
    // This short ray is only used to decide whether a jump may start.
    const ray = groundRay.current
    if (!ray) return
    ray.origin.x = position.x
    ray.origin.y = position.y + 0.05
    ray.origin.z = position.z
    grounded.current = world.castRay(ray, 0.2, true, undefined, undefined, collider.current, body.current) !== null

    pivot.copy(currentPosition).add(lookOffset)
    offset.set(0, 0, DISTANCE).applyEuler(euler.set(-input.pitch, input.yaw, 0, "YXZ"))
    state.camera.position.copy(pivot).add(offset)
    state.camera.lookAt(pivot)

    const { forward, back, left, right, sprint, jump } = getKeys()
    const sprinting = sprint || input.mobileSprint

    const velocity = body.current.linvel()
    if (((jump && !jumpWasPressed.current) || input.mobileJump) && grounded.current) {
      velocity.y = JUMP_VELOCITY
      grounded.current = false
    }
    jumpWasPressed.current = jump
    input.mobileJump = false

    direction.set(Number(right) - Number(left) + input.moveX, 0, Number(back) - Number(forward) - input.moveY)
    const walk = Math.min(direction.length(), 1)
    motion.walk = walk
    motion.sprint = walk > 0 && sprinting
    const speed = sprinting ? SPRINT_SPEED : WALK_SPEED
    if (walk > 0) {
      direction.setLength(walk).applyAxisAngle(Y, input.yaw)
      motion.vx = direction.x * speed
      motion.vz = direction.z * speed
      const angle = Math.atan2(-direction.x, -direction.z)
      targetQuat.setFromAxisAngle(Y, angle)
      visual.current?.quaternion.slerp(targetQuat, 1 - Math.exp(-12 * delta))
    } else {
      motion.vx = 0
      motion.vz = 0
    }

    body.current.setLinvel(
      {
        x: motion.vx,
        y: velocity.y,
        z: motion.vz
      },
      true
    )
    motion.jumping = !grounded.current || velocity.y > 0.05

    if (!ready.current && grounded.current && Math.abs(position.y) < 0.01 && Math.abs(velocity.y) < 0.01) {
      ready.current = true
      onReady()
    }
  })

  return (
    <RigidBody ref={body} type="dynamic" position={[0, 0.05, 0]} colliders={false} enabledRotations={[false, false, false]}>
      <CapsuleCollider ref={collider} args={[0.6, 0.28]} position={[0, 0.88, 0]} />
      <group ref={visual}>
        <Character height={HEIGHT} />
      </group>
    </RigidBody>
  )
}
