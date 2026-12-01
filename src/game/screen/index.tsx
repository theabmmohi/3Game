import { AlertDialog, AlertDialogContent, AlertDialogDescription, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog"
import { RequestFullscreen } from "@/components/request-fullscreen"
import { useEffect, useState } from "react"
import { Stats } from "@react-three/drei"
import { SettingsIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import { CameraLook } from "./camera-look"
import { Settings } from "./settings"
import { Joystick } from "./joystick"

export function Screen() {
  const [isTouch, setIsTouch] = useState(false)

  useEffect(() => {
    setIsTouch(window.matchMedia("(pointer: coarse)").matches)
  }, [])

  return (
    <div className="safe-area pointer-events-none absolute inset-0 flex touch-none select-none">
      <RequestFullscreen className="pointer-events-auto fixed top-2 right-12 z-50" />
      <AlertDialog>
        <AlertDialogTrigger render={<Button variant="outline" size="icon" className="pointer-events-auto fixed top-2 right-2 z-50" />}>
          <SettingsIcon aria-hidden="true" />
        </AlertDialogTrigger>
        <Settings />
      </AlertDialog>
      <Stats className="safe-area top-auto! bottom-0! left-0!" />
      {isTouch && (
        <>
          <Joystick />
          <CameraLook />
        </>
      )}
    </div>
  )
}
