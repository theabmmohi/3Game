import { Dialog, DialogTrigger, DialogContent } from "@/components/ui/dialog"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Gamepad2, SettingsIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Controls } from "./controls"
import { useState } from "react"

const groups = [{ id: "controls", label: "Controls", Icon: Gamepad2, Component: Controls }]

export function Settings({ isTouch, onCustomizeHUD }: { isTouch: boolean; onCustomizeHUD: () => void }) {
  const [open, setOpen] = useState(false)
  const [selectedGroupId, setSelectedGroupId] = useState(groups[0].id)
  const selectedGroup = groups.find((group) => group.id === selectedGroupId) ?? groups[0]
  const SelectedGroup = selectedGroup.Component

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button variant="outline" size="icon" className="pointer-events-auto fixed top-2 right-2 z-50" />}>
        <SettingsIcon aria-hidden="true" />
      </DialogTrigger>
      <DialogContent className="grid grid-cols-[minmax(20%,auto)_1fr] gap-0 p-0" showCloseButton={false}>
        <ScrollArea>
          {groups.map(({ id, label, Icon }) => (
            <div key={id}>
              <Button variant={selectedGroupId === id ? "default" : "outline"} className="w-full justify-start" aria-current={selectedGroupId === id ? "page" : undefined} onClick={() => setSelectedGroupId(id)}>
                <Icon aria-hidden="true" />
                {label}
              </Button>
            </div>
          ))}
        </ScrollArea>
        <div className="p-2.5">
          <SelectedGroup
            isTouch={isTouch}
            onCustomizeHUD={() => {
              setOpen(false)
              onCustomizeHUD()
            }}
          />
        </div>
      </DialogContent>
    </Dialog>
  )
}
