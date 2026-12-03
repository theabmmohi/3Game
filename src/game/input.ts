export const input = {
  moveX: 0,
  moveY: 0,
  yaw: 0,
  pitch: 0.3,
  sensitivity: 50,
  mobileJump: false,
  mobileSprint: false
}

/**
 * Written by Player every frame, read by the character animation.
 * `walk` is 0..1 (idle..full walk speed); `vx`/`vz` are the world velocity in m/s,
 * used to drag the hair and skirt backwards while moving.
 */
export const motion = {
  walk: 0,
  sprint: false,
  jumping: false,
  vx: 0,
  vz: 0
}
