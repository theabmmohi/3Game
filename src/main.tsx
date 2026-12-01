import { createRoot } from "react-dom/client"
import { StrictMode } from "react"
import App from "@"

createRoot(document.getElementById("game")!).render(
  <StrictMode>
    <App />
  </StrictMode>
)
