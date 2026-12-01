import { Dialog, DialogTrigger, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { SettingsIcon } from "lucide-react"

export function Settings() {
  return (
    <Dialog>
      <DialogTrigger render={<Button variant="outline" size="icon" className="pointer-events-auto fixed top-2 right-2 z-50" />}>
        <SettingsIcon aria-hidden="true" />
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>3Game Settings</DialogTitle>
          <DialogDescription>
            hello
          </DialogDescription>
        </DialogHeader>
      </DialogContent>
      <Settings />
    </Dialog>
  )
}
