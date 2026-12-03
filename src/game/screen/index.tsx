import { RequestFullscreen } from "@/components/request-fullscreen"
import { useEffect, useRef, useState, useSyncExternalStore } from "react"
import { Stats, useProgress } from "@react-three/drei"
import { Button } from "@/components/ui/button"
import Draggable from "react-draggable"
import { input } from "@/game/input"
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

export function Screen({ playerReady, onReady }: { playerReady: boolean; onReady: () => void }) {
  const isTouch = useSyncExternalStore(subscribeToCoarsePointer, getCoarsePointer, () => false)
  const loadingAssets = useProgress((state) => state.active)
  const [settingsLoaded, setSettingsLoaded] = useState(false)
  const [hudEditing, setHudEditing] = useState(false)
  const [sensitivity, setSensitivity] = useState(input.sensitivity)
  const [performanceMonitor, setPerformanceMonitor] = useState(false)
  const [mobileHudPositions, setMobileHudPositions] = useState(DEFAULT_MOBILE_HUD_POSITIONS)
  const mobileHudPositionsRef = useRef(mobileHudPositions)
  const userChangedHud = useRef(false)
  const hudEditorRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    let active = true
    void Promise.all([loadSettings("controls"), loadSettings("display")]).then(([controls, display]) => {
      if (!active) return
      input.sensitivity = controls.sensitivity
      setSensitivity(controls.sensitivity)
      mobileHudPositionsRef.current = controls.mobileHud
      setMobileHudPositions(controls.mobileHud)
      setPerformanceMonitor(display.performanceMonitor)
      setSettingsLoaded(true)
    })

    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    if (settingsLoaded && playerReady && !loadingAssets) onReady()
  }, [settingsLoaded, playerReady, loadingAssets, onReady])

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

  const updatePerformanceMonitor = (enabled: boolean) => {
    setPerformanceMonitor(enabled)
    void saveSettings("display", { performanceMonitor: enabled }).catch((error: unknown) => {
      console.error("Could not save display settings.", error)
    })
  }

  const updateSensitivity = (value: number) => {
    setSensitivity(value)
    input.sensitivity = value
  }

  if (!settingsLoaded || !playerReady || loadingAssets) return null

  return (
    <div className="safe-area pointer-events-none absolute inset-0 flex touch-none select-none">
      {performanceMonitor && <Stats className="safe-area top-auto! bottom-0! left-0!" />}

      <RequestFullscreen className="pointer-events-auto fixed top-2 right-12 z-50" />
      <Settings isTouch={isTouch} onCustomizeHUD={() => setHudEditing(true)} sensitivity={sensitivity} onSensitivityChange={updateSensitivity} performanceMonitor={performanceMonitor} onPerformanceMonitorChange={updatePerformanceMonitor} />

      {hudEditing && (
        <Draggable nodeRef={hudEditorRef} handle=".hud-editing-handle">
          <div ref={hudEditorRef} role="status" className="pointer-events-auto fixed top-14 left-1/2 z-50 flex -translate-x-1/2 items-center gap-3 border bg-background/90 p-2 text-xs shadow-sm backdrop-blur-sm">
            <div className="hud-editing-handle touch-none cursor-move">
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
        </Draggable>
      )}

      {isTouch && !hudEditing && (
        <>
          <Joystick />
          <CameraLook />
        </>
      )}
      {isTouch && <MobileActions editing={hudEditing} positions={mobileHudPositions} onPositionChange={updateMobileHudPosition} onPositionCommitted={saveMobileHudPositions} />}
    </div>
  )
}
