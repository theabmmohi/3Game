import { useEffect, useRef } from "react"
import { input } from "@/game/input"

export function Joystick() {
  const joyZone = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!joyZone.current) return
    let cancelled = false
    let joy: { destroy: () => void } | undefined

    import("nipplejs").then(({ default: nipplejs }) => {
      if (cancelled || !joyZone.current) return
      const collection = nipplejs.create({ zone: joyZone.current, mode: "dynamic", color: "white" })

      collection.on("move", (evt) => {
        const d = evt.data
        const force = Math.min(d.force, 1)
        input.moveX = d.vector.x * force
        input.moveY = d.vector.y * force
      })
      collection.on("end", () => {
        input.moveX = 0
        input.moveY = 0
      })

      joy = collection
    })

    return () => {
      cancelled = true
      joy?.destroy()
      input.moveX = 0
      input.moveY = 0
    }
  }, [])

  return <div ref={joyZone} className="pointer-events-auto relative h-full w-1/2" />
}
