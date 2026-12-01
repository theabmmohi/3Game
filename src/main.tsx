import { createRoot } from "react-dom/client"
import { StrictMode } from "react"
import { Toaster } from "sonner"
import { Game } from "@/game"
import "@/main.css"

createRoot(document.getElementById("game")!).render(
  <StrictMode>
    <Toaster position="top-center" swipeDirections={["left", "right", "top"]} className="select-none" duration={2500} />
    <Game />
  </StrictMode>
)
