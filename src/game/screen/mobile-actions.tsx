import { Button } from "@/components/ui/button"
import { input } from "@/game/input"
import { ArrowUp, Zap } from "lucide-react"
import Draggable from "react-draggable"
import { MathUtils } from "three"
import { useEffect, useRef } from "react"
import type { HudPosition, MobileHudPositions } from "@/game/database"

type ActionName = keyof MobileHudPositions

type MobileActionsProps = {
  editing: boolean
  positions: MobileHudPositions
  onPositionChange: (action: ActionName, position: HudPosition) => void
  onPositionCommitted: () => void
}

export function MobileActions({ editing, positions, onPositionChange, onPositionCommitted }: MobileActionsProps) {
  const jumpNode = useRef<HTMLButtonElement>(null)
  const sprintNode = useRef<HTMLButtonElement>(null)
  const lookPointers = useRef(new Map<number, { x: number; y: number }>())

  useEffect(() => {
    const pointers = lookPointers.current
    return () => {
      pointers.clear()
      input.mobileSprint = false
      input.mobileJump = false
    }
  }, [])

  const startCameraLook = (event: React.PointerEvent<HTMLButtonElement>) => {
    if (editing) return
    event.currentTarget.setPointerCapture(event.pointerId)
    lookPointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY })
  }

  const stopPointer = (pointerId: number) => lookPointers.current.delete(pointerId)
  const updatePosition = (action: ActionName, data: { x: number; y: number }) => {
    onPositionChange(action, { x: data.x, y: data.y })
  }

  return (
    <div
      className="pointer-events-none fixed inset-0 z-40"
      onPointerMove={(event) => {
        const previous = lookPointers.current.get(event.pointerId)
        if (!previous) return

        input.yaw -= (event.clientX - previous.x) * 0.005 * (input.sensitivity / 50)
        input.pitch = MathUtils.clamp(input.pitch + (event.clientY - previous.y) * 0.005 * (input.sensitivity / 50), -0.1, 1.2)
        previous.x = event.clientX
        previous.y = event.clientY
      }}
      onPointerUp={(event) => stopPointer(event.pointerId)}
      onPointerCancel={(event) => stopPointer(event.pointerId)}
      onLostPointerCapture={(event) => stopPointer(event.pointerId)}
    >
      <Draggable
        nodeRef={jumpNode}
        position={positions.jump}
        disabled={!editing}
        bounds="parent"
        onDrag={(_, data) => updatePosition("jump", data)}
        onStop={(_, data) => {
          updatePosition("jump", data)
          onPositionCommitted()
        }}
      >
        <Button
          ref={jumpNode}
          variant="secondary"
          aria-label="Jump"
          title="Jump"
          className={`pointer-events-auto absolute right-4 bottom-4 size-14 touch-none bg-background/80 p-0 backdrop-blur-sm ${editing ? "border-dashed border-primary transition-none" : ""}`}
          style={{ right: "max(1rem, env(safe-area-inset-right))", bottom: "max(1rem, env(safe-area-inset-bottom))" }}
          onPointerDown={(event) => {
            startCameraLook(event)
            if (!editing) input.mobileJump = true
          }}
        >
          <ArrowUp aria-hidden="true" className="size-6" />
        </Button>
      </Draggable>
      <Draggable
        nodeRef={sprintNode}
        position={positions.sprint}
        disabled={!editing}
        bounds="parent"
        onDrag={(_, data) => updatePosition("sprint", data)}
        onStop={(_, data) => {
          updatePosition("sprint", data)
          onPositionCommitted()
        }}
      >
        <Button
          ref={sprintNode}
          variant="secondary"
          aria-label="Sprint"
          title="Sprint"
          className={`pointer-events-auto absolute right-4 bottom-[calc(1rem+4.5rem)] size-14 touch-none bg-background/80 p-0 backdrop-blur-sm ${editing ? "border-dashed border-primary transition-none" : ""}`}
          style={{ right: "max(1rem, env(safe-area-inset-right))", bottom: "calc(max(1rem, env(safe-area-inset-bottom)) + 4.5rem)" }}
          onPointerDown={(event) => {
            startCameraLook(event)
            if (!editing) input.mobileSprint = true
          }}
          onPointerUp={() => {
            input.mobileSprint = false
          }}
          onPointerCancel={() => {
            input.mobileSprint = false
          }}
          onLostPointerCapture={() => {
            input.mobileSprint = false
          }}
        >
          <Zap aria-hidden="true" className="size-6" />
        </Button>
      </Draggable>
    </div>
  )
}
