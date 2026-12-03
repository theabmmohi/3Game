import { Checkbox } from "@/components/ui/checkbox"

export function Display({
  performanceMonitor,
  onPerformanceMonitorChange
}: {
  performanceMonitor: boolean
  onPerformanceMonitorChange: (enabled: boolean) => void
}) {
  return (
    <label htmlFor="performance-monitor" className="flex items-center justify-between gap-3 text-xs">
      <span>Performance monitor</span>
      <Checkbox
        id="performance-monitor"
        checked={performanceMonitor}
        onCheckedChange={(checked) => {
          if (typeof checked === "boolean") onPerformanceMonitorChange(checked)
        }}
      />
    </label>
  )
}
