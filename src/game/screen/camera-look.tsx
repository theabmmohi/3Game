import { input } from "@/game/input"
import { MathUtils } from "three"
import { useRef } from "react"

export function CameraLook() {
  const look = useRef<{ id: number; x: number; y: number } | null>(null)

  return (
    <div
      className="pointer-events-auto h-full w-1/2"
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId)
        look.current = { id: e.pointerId, x: e.clientX, y: e.clientY }
      }}
      onPointerMove={(e) => {
        const l = look.current
        if (!l || l.id !== e.pointerId) return
        input.yaw -= (e.clientX - l.x) * 0.005 * (input.sensitivity / 50)
        input.pitch = MathUtils.clamp(input.pitch + (e.clientY - l.y) * 0.005 * (input.sensitivity / 50), -0.1, 1.2)
        l.x = e.clientX
        l.y = e.clientY
      }}
      onPointerUp={() => (look.current = null)}
      onPointerCancel={() => (look.current = null)}
    />
  )
}
