import { Bone, Object3D, Quaternion, Vector3 } from "three"
import { getBone } from "@/game/animations/bone"

const DEG = Math.PI / 180

/**
 * Bend axes measured from the rig's rest pose (AGENTS.md §4):
 * every bone's long axis is local X, so it is the twist axis.
 *
 *   Hip      +Z  swings the leg forward          (same sign for both legs)
 *   Knee     -Z  bends the knee, heel back and up (same sign for both legs)
 *   Shoulder +X  swings the arm forward          (applied *before* the lowering)
 *   Elbow    +Z  bends the elbow, hand goes forward
 *   Spine    +X  twists the torso                (the spine points up)
 *   Head     +X  turns the head, +Z nods it forward
 */
const AXES = {
  x: new Vector3(1, 0, 0),
  y: new Vector3(0, 1, 0),
  z: new Vector3(0, 0, 1)
} as const

type Axis = keyof typeof AXES

// Tuning, in degrees unless marked otherwise.
const HIP_SWING = 26 // how far a leg swings forward and back
const KNEE_BEND = 30 // extra bend of the swinging knee
const KNEE_REST = 5 // knees never lock fully straight
const ARM_SWING = 18 // opposite to the leg on the same side
const RUN_ARM_SWING = 46 // stronger arm pump while sprinting
const ARM_LOWER = 70 // T-pose -> arms at the sides
const ELBOW_BEND = 12
const RUN_ELBOW_BEND = 34
const BOB = 0.069 // metres the body drops when the legs are spread
const BOB_SHIFT = 1.7 // radians; part of the cycle where a foot is lowest

// Fingers are modelled perfectly straight. Curl them a little towards the palm
// and let them wobble; +Y is the curl axis on both hands (measured, AGENTS.md).
const FINGERS = ["Index", "Middle", "Ring", "Pinky"] as const
const FINGER_CURL = [10, 16, 13, 9] // degrees per joint, base to tip
const THUMB_CURL = [5, 8, 7, 5]

type Track = { bone: Bone; rest: Quaternion; lower: number }
type Finger = { track: Track; curl: number; phase: number }

const q = new Quaternion()
const lowerQ = new Quaternion()

function track(root: Object3D, name: string, lower = 0): Track | null {
  const bone = getBone(root, name)
  if (!bone) return null
  return { bone, rest: bone.quaternion.clone(), lower }
}

/** bone.quaternion = rest * rotate(axis) * rotate(axis2) * lowerArm */
function pose(t: Track | null, axis: Axis, degrees: number, axis2?: Axis, degrees2 = 0, lowerOverride?: number) {
  if (!t) return

  t.bone.quaternion.copy(t.rest)

  q.setFromAxisAngle(AXES[axis], degrees * DEG)
  t.bone.quaternion.multiply(q)

  if (axis2) {
    q.setFromAxisAngle(AXES[axis2], degrees2 * DEG)
    t.bone.quaternion.multiply(q)
  }

  const lower = lowerOverride ?? t.lower
  if (lower) {
    lowerQ.setFromAxisAngle(AXES.y, lower * DEG)
    t.bone.quaternion.multiply(lowerQ)
  }
}

/**
 * Creates the walk/idle animation for one cloned character.
 * Call `update` once per frame and subtract the returned value from the model's
 * height: the body drops as the legs spread so the feet stay near the ground.
 */
export function createWalk(root: Object3D) {
  const hipL = track(root, "Hip_L")
  const hipR = track(root, "Hip_R")
  const kneeL = track(root, "Knee_L")
  const kneeR = track(root, "Knee_R")
  const shoulderL = track(root, "Shoulder_L", ARM_LOWER)
  const shoulderR = track(root, "Shoulder_R", ARM_LOWER)
  const elbowL = track(root, "Elbow_L")
  const elbowR = track(root, "Elbow_R")
  const spine = track(root, "Spine1_M")
  const chest = track(root, "Chest_M")
  const head = track(root, "Head_M")

  const fingers: Finger[] = []
  for (const side of ["L", "R"] as const) {
    FINGERS.forEach((name, f) => {
      FINGER_CURL.forEach((curl, j) => {
        const t = track(root, `${name}Finger${j + 1}_${side}`)
        if (t) fingers.push({ track: t, curl, phase: f * 1.3 + j * 0.55 + (side === "R" ? 1.6 : 0) })
      })
    })
    THUMB_CURL.forEach((curl, j) => {
      const t = track(root, `ThumbFinger${j + 1}_${side}`)
      if (t) fingers.push({ track: t, curl, phase: j * 0.55 + (side === "R" ? 1.6 : 0) + 2.2 })
    })
  }

  let blend = 0 // 0 = idle, 1 = full walk
  let runBlend = 0 // smoothly blends the arm pose into a running pump
  let jumpBlend = 0 // blends locomotion into the airborne pose
  let phase = 0 // position in the walk cycle, radians
  let clock = 0 // free-running time, for the idle breathing

  function update(delta: number, walk: number, sprint = false, jumping = false) {
    blend += (Math.min(Math.max(walk, 0), 1) - blend) * (1 - Math.exp(-9 * delta))
    runBlend += ((sprint ? 1 : 0) - runBlend) * (1 - Math.exp(-8 * delta))
    jumpBlend += ((jumping ? 1 : 0) - jumpBlend) * (1 - Math.exp(-14 * delta))
    clock += delta

    const b = blend
    const gait = b * (1 - jumpBlend)
    // Faster cadence the harder the stick is pushed. Stops when idle.
    phase += delta * (2.2 + 4.4 * b + 2.5 * runBlend)

    const swing = Math.sin(phase) // +1: left leg forward, right leg back
    const step = Math.cos(phase) //  +1: left leg mid-swing
    const breathe = Math.sin(clock * 1.7) * (1 - b)
    const idleArmL = Math.sin(clock * 1.15) * (1 - b)
    const idleArmR = Math.sin(clock * 1.15 + 1.4) * (1 - b)

    // Legs: hips opposite each other. Only the leg in its swing phase bends at
    // the knee (`step` is positive while the left leg swings forward).
    pose(hipL, "z", HIP_SWING * swing * gait + 8 * jumpBlend)
    pose(hipR, "z", -HIP_SWING * swing * gait + 8 * jumpBlend)
    pose(kneeL, "z", -(KNEE_REST + KNEE_BEND * Math.max(0, step)) * gait - 30 * jumpBlend)
    pose(kneeR, "z", -(KNEE_REST + KNEE_BEND * Math.max(0, -step)) * gait - 30 * jumpBlend)

    // Arms swing against the legs; the elbow bends more on the forward swing.
    const armSwing = ARM_SWING + (RUN_ARM_SWING - ARM_SWING) * runBlend
    const elbowBend = ELBOW_BEND + (RUN_ELBOW_BEND - ELBOW_BEND) * runBlend
    const armLower = ARM_LOWER - 20 * jumpBlend
    pose(shoulderL, "x", -armSwing * swing * gait + 1.5 * idleArmL * (1 - jumpBlend) + 5 * Math.sin(phase) * jumpBlend, undefined, 0, armLower)
    pose(shoulderR, "x", armSwing * swing * gait + 1.5 * idleArmR * (1 - jumpBlend) - 5 * Math.sin(phase) * jumpBlend, undefined, 0, armLower)
    pose(elbowL, "z", (elbowBend + 10 * Math.max(0, -swing)) * gait + (2 + 1.5 * idleArmR) * (1 - b) * (1 - jumpBlend) + 24 * jumpBlend)
    pose(elbowR, "z", (elbowBend + 10 * Math.max(0, swing)) * gait + (2 + 1.5 * idleArmL) * (1 - b) * (1 - jumpBlend) + 24 * jumpBlend)

    // Torso twists against the hips, with a slight lean into the walk.
    const twist = -5 * swing * gait
    pose(spine, "x", twist, "z", 4 * runBlend * gait)
    pose(chest, "x", twist * 0.6, "z", 2.5 * gait - 0.8 * breathe * (1 - jumpBlend) + 3 * runBlend * gait)

    // Head stays level: mostly counters the torso, nods with the steps.
    pose(head, "x", -twist * 0.8, "z", 0.45 * Math.cos(phase) * gait + 0.35 * breathe * (1 - jumpBlend))

    // Relaxed hands: a constant curl plus a slow wobble, a little tighter when
    // walking. The multiplier keeps the fingers from snapping open at idle.
    for (const f of fingers) {
      const wobble = Math.sin(clock * 2.1 + f.phase) * 2
      pose(f.track, "y", (f.curl + wobble) * (0.6 + 0.4 * b))
    }

    // Spreading the legs shortens the vertical reach of both of them, so the
    // body has to come down or the feet would float. Shape measured on this rig.
    const drop = (shift: number) => Math.max(0, Math.cos(phase - BOB_SHIFT + shift)) ** 4
    return BOB * gait * Math.max(drop(0), drop(Math.PI))
  }

  return { update }
}
