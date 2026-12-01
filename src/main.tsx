import { createRoot } from "react-dom/client"
import { StrictMode } from "react"
import { Game } from "@/game"
import "@/main.css"

createRoot(document.getElementById("game")!).render(
  <StrictMode>
    <Game />
  </StrictMode>
)
