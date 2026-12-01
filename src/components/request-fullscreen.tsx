"use client"

import { Skeleton } from "@/components/ui/skeleton"
import { Button } from "@/components/ui/button"
import { useState, useEffect } from "react"
import { toast } from "sonner"
import { cn } from "cn"

export const RequestFullscreen = ({ className }: React.ComponentProps<typeof Button>) => {
  const [mounted, setMounted] = useState(false)
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    ;(() => setMounted(true))()
    const update = () => setVisible(!document.fullscreenElement)
    update()
    document.addEventListener("fullscreenchange", update)
    return () => document.removeEventListener("fullscreenchange", update)
  }, [])

  const fullscreen = async () => {
    try {
      const orientation = screen.orientation as ScreenOrientation & { lock?: (o: "landscape") => Promise<void> }
      await document.documentElement.requestFullscreen()
      await orientation.lock?.("landscape").catch(() => {})
    } catch (error) {
      toast.error(String(error))
    }
  }

  if (!mounted)
    return (
      <Skeleton className={cn("inline-block", className)}>
        <Button className="invisible" tabIndex={-1} aria-hidden>
          Fullscreen
        </Button>
      </Skeleton>
    )

  return (
    visible && (
      <Button className={className} onClick={fullscreen}>
        Fullscreen
      </Button>
    )
  )
}
