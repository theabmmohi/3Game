# AGENTS.md

Context for any AI agent or developer working on this project. Facts marked **(unverified)** were inferred, not tested in the running game.

## 1. Project

A third-person 3D game in the browser, built while the owner learns Three.js.

- **Stack:** Next.js 16 (App Router, Turbopack), React, TypeScript, `three`, `@react-three/fiber` (R3F), `@react-three/drei`, `nipplejs` 1.x (checked against 1.0.4).
- **Route:** `/play` renders `<Game />` (`app/play/page.tsx`).
- **Dev environment:** GitHub Codespaces, tested on a Chromebook (60 Hz) and an Android phone (probably 90 Hz).
- **Owner:** knows JavaScript and TypeScript well, has no 3D experience, and has **no PC and no Blender**. Everything must work from code and in the browser.
- **Style of help they want:** small snippets with an explanation of each, not whole files at once. Define 3D terms (yaw, pivot, quaternion...) with real-world examples when you use them.

### Files

| File                           | Purpose                                                                                                                                                                                                                                     |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `game/index.tsx`               | `Game`: `KeyboardControls` + `Canvas` + `TouchControls`. Dev helpers (`gridHelper`, `Stats`) sit inside `{/* dev */}` blocks.                                                                                                               |
| `game/player.tsx`              | Moving group, orbit camera, camera-relative movement, turn toward walking direction.                                                                                                                                                        |
| `game/character.tsx`           | Loads `/models/character.glb`, clones it, fixes facing, scales to `height`, grounds feet. Owns the animation loop: walk/idle pose, body bob, sleeve physics, skirt/hair physics.                                                            |
| `game/input.ts`                | Shared plain object: `moveX`, `moveY` (joystick, -1..1), `yaw`, `pitch`. Plus `motion` (`walk` 0..1, `vx`/`vz` in m/s), written by `Player` every frame and read by `Character`. Not React state, so it is safe to write 60 times a second. |
| `game/touch-controls.tsx`      | Phones only (`pointer: coarse`): left half = nipplejs joystick, right half = drag to orbit. Loads nipplejs with dynamic `import()` inside an effect (it touches `window` at import time and crashes SSR otherwise).                         |
| `game/animations/bone.ts`      | `getBone(root, name)` (skips the non-bone `ER`/`Hear` nodes) and `rotateBone(root, name, axis, degrees)`: poses a bone relative to its stored rest rotation.                                                                                |
| `game/animations/walk.ts`      | `createWalk(root)` → `{ update(delta, walk) }`: sine-driven walk and idle breathing, plus the A-pose arm lowering and the ground-keeping body bob it returns.                                                                               |
| `game/animations/secondary.ts` | `createSecondaryMotion(root)` → `{ update(delta, vx, vz) }`: spring physics for the 182 skirt/hair bones, plus the hair/body keep-out.                                                                                                      |
| `game/animations/sleeves.ts`   | `createSleeves(root)` → `{ update(delta) }`: adds a `Sleeve_L`/`Sleeve_R` bone at each wrist, moves the cuff end of the bell sleeve onto it and gives it a damped lag.                                                                      |
| `public/models/character.glb`  | The character (see section 3).                                                                                                                                                                                                              |

### Conventions

- **1 unit = 1 meter.** `HEIGHT = 1.75`, `SPEED = 1.5` m/s, `DISTANCE = 4` (camera to pivot).
- **Axes:** +X right, +Y up, **-Z forward**. The model's front must point to -Z.
- **Allocation:** reuse module-level `Vector3`/`Quaternion`/`Euler` objects inside `useFrame` (no `new` per frame).
- **Time:** all movement and smoothing use `delta` (`1 - Math.exp(-k * delta)` for frame-rate-independent smoothing).
- **Camera model:** `pivot = player.position + lookOffset(0,1,0)`; `camera = pivot + offset(0,0,DISTANCE) rotated by (pitch, yaw, "YXZ")`; `camera.lookAt(pivot)`. The mouse (pointer lock) or right-half touch drag only changes `input.yaw` and `input.pitch` (pitch clamped to -0.1..1.2).
- **Movement:** keyboard + joystick are summed into a direction, `clampLength(0, 1)`, rotated by `input.yaw` around Y, then the group is turned with `slerp` toward the walking direction. `atan2(-x, -z)` assumes the model faces -Z.
- **Performance notes:** `dpr` is capped (about `[1, 1.5]`), grids are 1 m cells (`args={[100, 100]}`). On a 90 Hz phone, frame times near 11 ms flip between 90 and 45 fps; a smooth cap on 90 Hz screens is 45 fps, not 60.

## 2. Character facing and scale (important)

- The glTF root node `AllLily` has rotation +90° about X (Maya Z-up) and scale 0.01 (Maya centimeters). `Character` measures the real size with `Box3` and rescales, so the numbers below are in **rig units** (centimeter-like), not game meters.
- The model natively faces **+Z**. `Character` sets `copy.rotation.y = Math.PI` on the cloned scene _before_ measuring the bounding box so it faces -Z. Do not add a second 180° rotation in `Player`.
- The T-pose arms are lowered into an A-pose by `createWalk` (`ARM_LOWER = 70`° about `Shoulder_*` local Y), not by `Character` any more: the walk pose rewrites the shoulders every frame and would drop it.
- `Character` should be centered by the pelvis bone and not by the bounding-box center: the box center shifts when arms or pose change. A change to use `Root_M`'s world position for X/Z (and `box.min.y` for the feet) was suggested; check `character.tsx` for whether it was applied.

## 3. The model: `character.glb`

Downloaded from the internet, so check its license before sharing the game.

- 3.99 MB, glTF 2.0, exported from Blender, no extensions (not VRM).
- 15 mesh nodes, about 35.5k triangles, 10 materials, 4 textures (`FaceUV`, `HearUV`, `BodyUpUV`, `BodyDownUV`).
- 1 skin with **276 joints**: 174 generic `jointNNN` + 102 named.
- **Animations: none.** It is a static T-pose (arms are lowered in code by `game/animations/walk.ts`).
- **Morph targets:** 17, all on one skinned mesh (node `polySurface968`). Their names are generic (`polySurface967` to `polySurface983`), so inspect them before use. Target 16 moves face geometry above the eyes but does not close the separate eyeball meshes. The empty nodes under `AllFace` (`Hap`, `Sad`, `O`, `MaUp`, `MaDown`, ...) may hint at other expressions.

### Node hierarchy (non-bone part)

```
AllLily                      scene root: rot X +90 deg, scale 0.01
├─ AllFace                   empty nodes only: BigEyes, CHLeyes, CHReyes, CLeyes, CReyes, ESad,
│                            Hap, MaDown, MaUp, Mmm, O, o, oe(>LAng), RAng, Sad, ye
├─ Body
│  ├─ AllFac
│  │  ├─ ER                  NOT a bone (see gotchas)
│  │  ├─ LEyes               meshes pCylinder26.001, pCylinder3.001  (not skinned)
│  │  └─ REyes               meshes pCylinder26, pCylinder3          (not skinned)
│  ├─ BodyDown
│  └─ Hear                   NOT a bone (see gotchas)
└─ LilyRig
   └─ DeformationSystem
      ├─ 11 skinned mesh nodes: Body_AllFac_ER_polySurface926, MoIn_KiBaDown, pCube14,
      │  pCylinder10, pCylinder28, pCylinder31, polySurface968 (has the 17 morph targets),
      │  polySurface985, Sk4, sweep3, sweep5
      └─ Root_M             <- skeleton root (below)
```

### Skeleton (named bones; naming follows Maya Advanced Skeleton)

Suffix `_M` = middle, `_L` = left, `_R` = right (the character's own left and right). `*Part1/Part2` bones are twist helpers.

```
Root_M
├─ Hip_R → HipPart1_R → HipPart2_R → Knee_R → Ankle_R → Toes_R → ToesEnd_R
├─ Hip_L → HipPart1_L → HipPart2_L → Knee_L → Ankle_L → Toes_L → ToesEnd_L
└─ RootPart1_M → RootPart2_M → Spine1_M
   ├─ [16 skirt chains, see below]
   └─ Spine1Part1_M → Spine1Part2_M → Chest_M
      ├─ Neck_M → NeckPart1_M → NeckPart2_M → Head_M
      │  ├─ HeadEnd_M
      │  │  ├─ Hear2CT → Hear (bone) → [hair chains]
      │  │  ├─ Hear1CT → [hair chain]
      │  │  └─ ER (bone) → joint152 → joint153
      │  ├─ Eye_R → EyeEnd_R
      │  ├─ Eye_L → EyeEnd_L
      │  └─ Jaw_M → JawEnd_M
      ├─ Scapula_R → Shoulder_R → ShoulderPart1_R → ShoulderPart2_R → Elbow_R
      │     → ElbowPart1_R → ElbowPart2_R → Wrist_R → [hand, below]
      └─ Scapula_L → Shoulder_L → ... (same as the right arm)

Hand (both sides): Wrist_X has 4 children
  MiddleFinger1..4_X, ThumbFinger1..4_X, IndexFinger1..4_X, and Cup_X
  Cup_X → PinkyFinger1..4_X, RingFinger1..4_X
```

### Secondary-motion chains (generic names)

All 174 `jointNNN` bones are skirt and hair chains with no meaningful names.

| Group          | Parent        | Chains                                                                           | Joints |
| -------------- | ------------- | -------------------------------------------------------------------------------- | ------ |
| Skirt (type A) | `Spine1_M`    | 8 chains starting at `joint163`, `172`, `182`, `200`, `209`, `218`, `227`, `245` | 9 each |
| Skirt (type B) | `Spine1_M`    | `SKT1` to `SKT8`, each followed by 8 `jointNNN`                                  | 9 each |
| Hair/ears      | `Hear` (bone) | one chain `joint106`-`125` with a branch `joint144`-`151`                        | 28     |
| Hair           | `Hear1CT`     | `joint155`-`162`                                                                 | 8      |
| Ear            | `ER` (bone)   | `joint152`-`153`                                                                 | 2      |

These bones have **no animation data** and nothing simulates them, so the skirt and hair stay frozen while the body moves (the skirt can clip through the legs). A spring-bone style simulation would have to be written by hand: the model is not VRM, so `three-vrm`'s spring bones do not apply directly.

## 4. Gotchas for anyone touching bones

1. **Duplicate names `ER` and `Hear`.** Each name exists twice: once as an empty non-bone node under `Body` (`Body/AllFac/ER`, `Body/Hear`) and once as a real bone. `getObjectByName("Hear")` searches depth-first and finds the **non-bone node first**. Search among bones only:
   ```ts
   function getBone(root: Object3D, name: string) {
     let found: Bone | undefined
     root.traverse((o) => {
       if (!found && (o as Bone).isBone && o.name === name) found = o as Bone
     })
     return found
   }
   ```
2. **Left and right bones are mirrored differently.** For example `Hip_R` rest rotation is about 180° around Y and `Hip_L` about 180° around X, and child offsets have opposite signs (`Shoulder_L` translation x is negative, `Shoulder_R` positive). Do **not** assume the same axis and sign work on both sides; test each side.
3. **Local axes (measured).** Every bone's long axis is local **X**, so X never moves the child and is the twist/roll axis. Bending happens on Y and Z. Measured by forward kinematics on the rest rig:

   | Bone                        | Forward swing                                  | Bend | Sideways                           |
   | --------------------------- | ---------------------------------------------- | ---- | ---------------------------------- |
   | `Hip_L` / `Hip_R`           | +Z (leg forward)                               | —    | local Y                            |
   | `Knee_L` / `Knee_R`         | −Z bends the knee (heel goes back and up)      |      | local Y                            |
   | `Shoulder_L` / `Shoulder_R` | +X swings the arm forward                      |      | local Y (this is the arm lowering) |
   | `Elbow_L` / `Elbow_R`       | +Z bends the elbow (hand goes forward)         |      |                                    |
   | `Spine1_M` / `Chest_M`      | +X twists the torso (yaw), +Z leans it forward |      | local Y                            |
   | `Head_M`                    | +X turns the head, +Z nods it forward          |      | local Y                            |

   Left and right use the **same** sign for hip Z, knee Z, elbow Z and shoulder X, so no mirroring is needed there; only Y (sideways) is mirrored.
   The shoulder swing must be composed as `rest * swingX * lowerY`. Applying the swing _after_ the lowering only twists the arm around its own axis instead of swinging it.
   **Fingers:** local +Y curls a finger towards −Y (into the palm) on both hands; Z spreads it sideways. `walk.ts` curls every finger joint by 9–16° on Y.

4. **Sleeve/cuff skinning.** The black cuff is not weighted to the wrist: its ring meshes `pCylinder10`/`pCylinder31` and the end of the bell (`Mesh014_1`) are weighted to the **elbow**, so the hand slides through a rigid ring. `sleeves.ts` solves this by appending a bone at the wrist. Three things are required and were bugs on the first attempt:
   - Each `SkinnedMesh` has its own `Skeleton`, but `SkeletonUtils.clone` makes all of them **share one `boneInverses` array**. Copy `bones` and `boneInverses` (`slice()`) before pushing, or the left and right bones get the wrong inverse binds and the sleeve stretches into a spike.
   - The geometry is shared with the cached gltf scene and every other clone. Clone it (`mesh.geometry = mesh.geometry.clone()`) before writing `skinIndex`, or another clone's skeleton has no bone 276 and `Box3` throws `Cannot read properties of undefined (reading 'matrixWorld')`.
   - `skinIndex` may be `Uint8Array` (wraps 276 → 20); widen it to `Uint16Array` before writing the new index. In this file GLTFLoader already produced `Uint16Array`, but do not rely on it.
     The new bone's inverse bind is the wrist's (`skeleton.boneInverses[wristIndex]`), so the bind pose is unchanged; only the lag animation is new.
5. **Rotate relative to the rest pose.** Store `bone.userData.rest = bone.quaternion.clone()` the first time, then set `bone.quaternion.copy(rest).multiply(delta)` every frame. Never accumulate rotations frame to frame. A helper `rotateBone(root, name, axis, degrees)` was designed this way (use `getBone` inside it).
6. **Eyes do not follow the head.** The eye meshes (`pCylinder*`) hang under `Body/AllFac/LEyes|REyes`, which are static transforms, not under `Eye_L`/`Eye_R` bones, and they are not skinned **(unverified in motion; check when the head turns)**.
7. **Cloned scenes and skeletons.** Use `clone` from `three/examples/jsm/utils/SkeletonUtils.js` (as `Character` does), never `scene.clone()`, or the clone's skinned meshes keep pointing at the original skeleton.
8. **`frustumCulled = false`** is set on all children in `Character` because skinned bounds can be wrong (meshes vanish at some angles otherwise).
9. **Node names with dots** (such as `pCylinder26.001`) may be sanitized by `GLTFLoader` (dots removed), so do not rely on exact names with punctuation.

## 5. Animation status and options

- Animation is written in code (no Blender available), driven by one sine cycle: hips and knees per leg, arms opposite the legs, a torso twist and a small head nod, growing in with `motion.walk`. Idle is breathing on chest and head. The hands are never flat: every finger is curled 9–16° per joint on local Y with a slow wobble, a little tighter while walking.
- `walk.ts` bends only the leg that is swinging (`Math.max(0, cos(phase))`), not both at mid-stride: bending both turns the walk into a march. Foot height was checked with forward kinematics across the cycle, so the body bob keeps the feet within ±1 cm of the ground (bob 6.9 cm at leg spread).
- Cadence is tied to input strength, not to metres walked, so the feet slide a little at low joystick values.
- `secondary.ts`: a spring per skirt/hair bone, stiffness falling off with chain depth (0.92 per joint), damping 0.45 of critical. The last bone of a strand has no child, so it keeps the direction of the segment above it. Walking drags the root of each chain backwards (`WIND`, 0.17 per m/s ≈ 13° at full speed), so cloth leans back and whips forward on stopping. 182 bones a frame, no allocations in `update`.
- Hair also has a body keep-out: each hair joint is at least 95% of its rest distance from the body axis (through `Root_M`). It cannot be dragged through the torso or the dress, while the authored idle pose is untouched. The skirt is deliberately excluded (it would need leg collision, not a body cone).
- `sleeves.ts`: the cuff gets a small damped angular lag (max ~8°) from the arm's angular velocity, so it trails the hand instead of being welded to it. Only the cuff end bends; the rest of the bell stays on the elbow, with a smooth weight falloff.
- `blink.ts`: briefly scales the separate eye meshes vertically around their centers, with randomized pauses and occasional double blinks. The model has no working eyelid mesh.
- A third-party file `retargeted_animations.glb` (126 MB, 250 clips, for this exact skeleton and bone names) was inspected: it works with these names but is far too large for the web (15 duplicated skins). If used, trim it to a few clips (for example `Idle_A_RT`, `Walk_RT`, `Run_Anime_RT`) and avoid `_RM` clips (root motion fights the controller). In those clips all 174 skirt and hair tracks are constant, so cloth stays frozen there too. The owner prefers writing animation by hand; check that site's license before use.

## 6. Open items

- The walk doesn't animate ankles or toes; skinned skirt cloth can still clip through the legs (hair no longer does).
- The sleeve lag was tuned from stills only; check it in motion and adjust `LAG`/`MAX` in `sleeves.ts` if the cuff separates from the bell.
- Ground, collisions, jumping; collectibles and score.
- Remove the dev-only `Stats` and helper grids before release.
