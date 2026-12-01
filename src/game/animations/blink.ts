import { Box3, Group, Object3D, Vector3 } from "three"

const CLOSE_TIME = 0.055
const HOLD_TIME = 0.025
const OPEN_TIME = 0.09
const CLOSED_SCALE = 0.035
const DOUBLE_BLINK_CHANCE = 0.12
const FOREHEAD_MORPH = 16

type EyePivot = {
  group: Group
  openScale: number
}

function randomBetween(min: number, max: number) {
  return min + Math.random() * (max - min)
}

function ease(value: number) {
  const t = Math.max(0, Math.min(value, 1))
  return t * t * (3 - 2 * t)
}

/** Briefly compresses the separate eyeball meshes, since this rig has no lids. */
export function createBlink(root: Object3D) {
  const head = root.getObjectByName("Head_M")
  const pivots: EyePivot[] = []

  // Target 16 moves the forehead above the eyes, not the eyelids. Clear it so
  // a reused clone or hot reload cannot leave the extra brow line behind.
  root.traverse((object) => {
    const mesh = object as Object3D & { morphTargetInfluences?: number[] | null }
    if (mesh.morphTargetInfluences && mesh.morphTargetInfluences.length > FOREHEAD_MORPH) {
      mesh.morphTargetInfluences[FOREHEAD_MORPH] = 0
    }
  })

  if (head) {
    const box = new Box3()
    const center = new Vector3()

    for (const name of ["LEyes", "REyes"]) {
      const eyes = root.getObjectByName(name)
      if (!eyes) continue

      // Put the scale pivot at the eyes' center so they close in place instead
      // of shrinking toward the head's origin.
      root.updateMatrixWorld(true)
      box.setFromObject(eyes).getCenter(center)
      const pivot = new Group()
      pivot.position.copy(center)
      head.attach(pivot)
      pivot.attach(eyes)
      pivots.push({ group: pivot, openScale: pivot.scale.y })
    }
  }

  let wait = randomBetween(1.2, 3.5)
  let blinkTime = -1

  function update(delta: number) {
    let weight = 0

    if (blinkTime < 0) {
      wait -= delta
      if (wait <= 0) blinkTime = 0
    }

    if (blinkTime >= 0) {
      if (blinkTime < CLOSE_TIME) {
        weight = ease(blinkTime / CLOSE_TIME)
      } else if (blinkTime < CLOSE_TIME + HOLD_TIME) {
        weight = 1
      } else if (blinkTime < CLOSE_TIME + HOLD_TIME + OPEN_TIME) {
        weight = 1 - ease((blinkTime - CLOSE_TIME - HOLD_TIME) / OPEN_TIME)
      }

      blinkTime += delta
      if (blinkTime >= CLOSE_TIME + HOLD_TIME + OPEN_TIME) {
        blinkTime = -1
        wait = Math.random() < DOUBLE_BLINK_CHANCE ? 0.14 : randomBetween(2.1, 4.8)
      }
    }

    for (const eye of pivots) {
      eye.group.scale.y = eye.openScale * (1 - (1 - CLOSED_SCALE) * weight)
    }
  }

  return { update }
}
