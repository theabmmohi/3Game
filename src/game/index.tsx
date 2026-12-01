import { KeyboardControls, Environment, PerformanceMonitor } from "@react-three/drei"
import { Canvas } from "@react-three/fiber"
import { CuboidCollider, Physics, RigidBody } from "@react-three/rapier"
import { useState, Suspense } from "react"
import { Screen } from "@/game/screen"
import { Player } from "@/game/player"

const keyMap = [
  { name: "forward", keys: ["KeyW", "ArrowUp"] },
  { name: "back", keys: ["KeyS", "ArrowDown"] },
  { name: "left", keys: ["KeyA", "ArrowLeft"] },
  { name: "right", keys: ["KeyD", "ArrowRight"] },
  { name: "sprint", keys: ["ShiftLeft", "ShiftRight"] },
  { name: "jump", keys: ["Space"] }
]

export function Game() {
  const [dpr, setDpr] = useState(1.5)

  return (
    <div className="relative size-full">
      <KeyboardControls map={keyMap}>
        <Canvas dpr={dpr} camera={{ fov: 60, near: 0.25, far: 999 }} gl={{ antialias: false, powerPreference: "high-performance" }} className="size-full touch-none">
          <color attach={"background"} args={["#aaaaaa"]} />
          <Environment preset="night" />

          <PerformanceMonitor onDecline={() => setDpr(1)} onIncline={() => setDpr(1.5)} />
          <gridHelper args={[100, 100]} rotation={[0, Math.PI / 2, 0]} />

          <Suspense fallback={null}>
            <Physics gravity={[0, -9.78876, 0]}>
              <RigidBody type="fixed">
                <CuboidCollider args={[100, 0.1, 100]} position={[0, -0.1, 0]} />
              </RigidBody>
              <Player />
            </Physics>
          </Suspense>
        </Canvas>
      </KeyboardControls>
      <Screen />
    </div>
  )
}
