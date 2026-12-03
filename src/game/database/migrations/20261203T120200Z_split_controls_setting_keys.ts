type LegacyControlsSettings = {
  sensitivity?: unknown
  mobileHud?: {
    jump?: { x?: unknown; y?: unknown }
    sprint?: { x?: unknown; y?: unknown }
  }
}

function sensitivity(value: unknown) {
  if (typeof value !== "number" || !Number.isFinite(value)) return 50
  return Math.round(Math.min(100, Math.max(0, value)))
}

function position(value: { x?: unknown; y?: unknown } | undefined) {
  return {
    x: typeof value?.x === "number" && Number.isFinite(value.x) ? value.x : 0,
    y: typeof value?.y === "number" && Number.isFinite(value.y) ? value.y : 0
  }
}

export function up(_database: IDBDatabase, transaction: IDBTransaction) {
  const controls = transaction.objectStore("controls")
  const request = controls.get("settings")

  request.onsuccess = () => {
    if (!request.result || typeof request.result !== "object") return

    const legacy = request.result as LegacyControlsSettings
    controls.put(sensitivity(legacy.sensitivity), "sensitivity")
    controls.put(
      {
        jump: position(legacy.mobileHud?.jump),
        sprint: position(legacy.mobileHud?.sprint)
      },
      "mobileHud"
    )
    controls.delete("settings")
  }
}
