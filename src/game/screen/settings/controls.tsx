import { Slider } from "@/components/ui/slider"
import { Button } from "@/components/ui/button"
import { SquarePen } from "lucide-react"
import { input } from "@/game/input"
import { saveSettings } from "@/game/database"

export function Controls({
  isTouch,
  onCustomizeHUD,
  sensitivity,
  onSensitivityChange
}: {
  isTouch: boolean
  onCustomizeHUD: () => void
  sensitivity: number
  onSensitivityChange: (value: number) => void
}) {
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
            if (typeof value !== "number") onSensitivityChange(value[0])
          }}
          onValueCommitted={() => {
            void saveSettings("controls", { sensitivity: input.sensitivity }).catch((error: unknown) => {
              console.error("Could not save settings.", error)
            })
          }}
          className="w-full"
        />
      </div>
      <div className="mt-4 flex justify-end">
        <Button variant="outline" disabled={!isTouch} onClick={onCustomizeHUD} aria-label="Customize HUD" title="Customize HUD">
          <SquarePen aria-hidden="true" />
          HUD
        </Button>
      </div>
    </>
  )
}
