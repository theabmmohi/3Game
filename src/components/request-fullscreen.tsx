import { Button } from "@/components/ui/button"
import { useState, useEffect } from "react"
import { toast } from "sonner"

export const RequestFullscreen = ({ className }: React.ComponentProps<typeof Button>) => {
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    const update = () => setVisible(!document.fullscreenElement)
    update()
    document.addEventListener("fullscreenchange", update)
    return () => document.removeEventListener("fullscreenchange", update)
  }, [])

  const fullscreen = async () => {
    try {
      const orientation = screen.orientation as ScreenOrientation & { lock?: (o: "landscape") => Promise<void> }
      await document.documentElement.requestFullscreen()
      await orientation.lock?.("landscape")
    } catch (error) {
      toast.error(String(error))
    }
  }

  return visible ? (
    <Button className={className} onClick={fullscreen}>
      Fullscreen
    </Button>
  ) : null
}
