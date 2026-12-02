import { Slider } from "@/components/ui/slider"
import { useEffect, useRef, useState } from "react"
import { input } from "@/game/input"
import { loadSettings, saveSettings } from "@/game/database"

export function Controls() {
  const [sensitivity, setSensitivity] = useState(input.sensitivity)
  const changedByUser = useRef(false)

  useEffect(() => {
    let active = true
    void loadSettings().then((settings) => {
      if (!active || changedByUser.current) return
      setSensitivity(settings.sensitivity)
      input.sensitivity = settings.sensitivity
    })

    return () => {
      active = false
    }
  }, [])

  const updateSensitivity = (value: number) => {
    changedByUser.current = true
    setSensitivity(value)
    input.sensitivity = value
  }

  return (
    <>
      <div className="flex flex-col gap-2.5 text-xs">
        <span className="flex items-center justify-between gap-3">
          <span id="sensitivity-label">Sensitivity</span>
          <output htmlFor="sensitivity">{sensitivity}</output>
        </span>
        <Slider
          id="sensitivity"
          aria-labelledby="sensitivity-label"
          min={0}
          max={100}
          step={1}
          value={[sensitivity]}
          onValueChange={(value) => {
            if (typeof value !== "number") updateSensitivity(value[0])
          }}
          onValueCommitted={() => {
            void saveSettings({ sensitivity: input.sensitivity }).catch((error: unknown) => {
              console.error("Could not save settings.", error)
            })
          }}
          className="w-full"
        />
      </div>
    </>
  )
}
