import { RequestFullscreen } from "@/components/request-fullscreen"
import { useSyncExternalStore } from "react"
import { Stats } from "@react-three/drei"
import { CameraLook } from "./camera-look"
import { Settings } from "./settings"
import { Joystick } from "./joystick"

const subscribeToCoarsePointer = (onChange: () => void) => {
  const query = window.matchMedia("(pointer: coarse)")
  query.addEventListener("change", onChange)
  return () => query.removeEventListener("change", onChange)
}

const getCoarsePointer = () => window.matchMedia("(pointer: coarse)").matches

export function Screen() {
  const isTouch = useSyncExternalStore(subscribeToCoarsePointer, getCoarsePointer, () => false)

  return (
    <div className="safe-area pointer-events-none absolute inset-0 flex touch-none select-none">
      <Stats className="safe-area top-auto! bottom-0! left-0!" />

      <RequestFullscreen className="pointer-events-auto fixed top-2 right-12 z-50" />
      <Settings />

      {isTouch && (
        <>
          <Joystick />
          <CameraLook />
        </>
      )}
    </div>
  )
}
