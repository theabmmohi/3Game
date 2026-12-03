import { RequestFullscreen } from "@/components/request-fullscreen"
import { useEffect, useRef, useState, useSyncExternalStore } from "react"
import { Stats } from "@react-three/drei"
import { Button } from "@/components/ui/button"
import { DEFAULT_MOBILE_HUD_POSITIONS, loadSettings, saveSettings, type HudPosition, type MobileHudPositions } from "@/game/database"
import { CameraLook } from "./camera-look"
import { Settings } from "./settings"
import { MobileActions } from "./mobile-actions"
import { Joystick } from "./joystick"

const subscribeToCoarsePointer = (onChange: () => void) => {
  const query = window.matchMedia("(pointer: coarse)")
  query.addEventListener("change", onChange)
  return () => query.removeEventListener("change", onChange)
}

const getCoarsePointer = () => window.matchMedia("(pointer: coarse)").matches

export function Screen() {
  const isTouch = useSyncExternalStore(subscribeToCoarsePointer, getCoarsePointer, () => false)
  const [hudEditing, setHudEditing] = useState(false)
  const [mobileHudPositions, setMobileHudPositions] = useState(DEFAULT_MOBILE_HUD_POSITIONS)
  const mobileHudPositionsRef = useRef(mobileHudPositions)
  const userChangedHud = useRef(false)

  useEffect(() => {
    let active = true
    void loadSettings("controls").then((settings) => {
      if (!active || userChangedHud.current) return
      mobileHudPositionsRef.current = settings.mobileHud
      setMobileHudPositions(settings.mobileHud)
    })

    return () => {
      active = false
    }
  }, [])

  const updateMobileHudPosition = (action: keyof MobileHudPositions, position: HudPosition) => {
    userChangedHud.current = true
    const next = { ...mobileHudPositionsRef.current, [action]: position }
    mobileHudPositionsRef.current = next
    setMobileHudPositions(next)
  }

  const saveMobileHudPositions = () => {
    void saveSettings("controls", { mobileHud: mobileHudPositionsRef.current }).catch((error: unknown) => {
      console.error("Could not save HUD positions.", error)
    })
  }

  const resetMobileHud = () => {
    const defaults = {
      jump: { ...DEFAULT_MOBILE_HUD_POSITIONS.jump },
      sprint: { ...DEFAULT_MOBILE_HUD_POSITIONS.sprint }
    }
    userChangedHud.current = true
    mobileHudPositionsRef.current = defaults
    setMobileHudPositions(defaults)
    void saveSettings("controls", { mobileHud: defaults }).catch((error: unknown) => {
      console.error("Could not reset HUD positions.", error)
    })
  }

  return (
    <div className="safe-area pointer-events-none absolute inset-0 flex touch-none select-none">
      <Stats className="safe-area top-auto! bottom-0! left-0!" />

      <RequestFullscreen className="pointer-events-auto fixed top-2 right-12 z-50" />
      <Settings isTouch={isTouch} onCustomizeHUD={() => setHudEditing(true)} />

      {hudEditing && (
        <div
          role="status"
          className="pointer-events-auto fixed top-14 left-1/2 z-50 flex -translate-x-1/2 items-center gap-3 border bg-background/90 p-2 text-xs shadow-sm backdrop-blur-sm"
        >
          <div>
            <p className="font-medium">HUD editing mode</p>
            <p className="text-muted-foreground">Drag the action buttons to reposition them.</p>
          </div>
          <div className="flex gap-2">
            <Button size="sm" variant="outline" onClick={resetMobileHud}>
              Reset
            </Button>
            <Button size="sm" onClick={() => setHudEditing(false)}>
              Done
            </Button>
          </div>
        </div>
      )}

      {isTouch && !hudEditing && (
        <>
          <Joystick />
          <CameraLook />
        </>
      )}
      {isTouch && (
        <MobileActions
          editing={hudEditing}
          positions={mobileHudPositions}
          onPositionChange={updateMobileHudPosition}
          onPositionCommitted={saveMobileHudPositions}
        />
      )}
    </div>
  )
}
