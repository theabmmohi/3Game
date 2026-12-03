export type SettingsByGroup = {
  controls: ControlsSettings
}

export type ControlsSettings = {
  sensitivity: number
  mobileHud: MobileHudPositions
}

export type HudPosition = { x: number; y: number }

export type MobileHudPositions = {
  jump: HudPosition
  sprint: HudPosition
}

const DATABASE_NAME = "3game"
const DATABASE_VERSION = 2
const SETTINGS_GROUPS: (keyof SettingsByGroup)[] = ["controls"]
const SETTINGS_KEY = "settings"
const LEGACY_STORE = "settings"
const LEGACY_KEY = "game-settings"
export const DEFAULT_MOBILE_HUD_POSITIONS: MobileHudPositions = {
  jump: { x: 0, y: 0 },
  sprint: { x: 0, y: 0 }
}

const DEFAULT_SETTINGS: SettingsByGroup = {
  controls: { sensitivity: 50, mobileHud: DEFAULT_MOBILE_HUD_POSITIONS }
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE_NAME, DATABASE_VERSION)

    request.onupgradeneeded = (event) => {
      const database = request.result
      const transaction = request.transaction

      for (const group of SETTINGS_GROUPS) {
        if (!database.objectStoreNames.contains(group)) database.createObjectStore(group)
      }

      if (event.oldVersion < 2 && database.objectStoreNames.contains(LEGACY_STORE) && transaction) {
        const legacyRequest = transaction.objectStore(LEGACY_STORE).get(LEGACY_KEY)
        legacyRequest.onsuccess = () => {
          const legacy = legacyRequest.result as Partial<ControlsSettings> | undefined
          if (legacy) {
            transaction.objectStore("controls").put(
              { sensitivity: normalizeSensitivity(legacy.sensitivity) },
              SETTINGS_KEY
            )
          }
        }
      }
    }

    request.onsuccess = () => {
      request.result.onversionchange = () => request.result.close()
      resolve(request.result)
    }
    request.onerror = () => reject(request.error ?? new Error("Could not open the game database."))
  })
}

function normalizeSensitivity(value: unknown): number {
  if (typeof value !== "number" || !Number.isFinite(value)) return DEFAULT_SETTINGS.controls.sensitivity
  return Math.round(Math.min(100, Math.max(0, value)))
}

function normalizeHudPosition(value: unknown, fallback: HudPosition): HudPosition {
  if (!value || typeof value !== "object") return { ...fallback }
  const position = value as Partial<HudPosition>
  return {
    x: typeof position.x === "number" && Number.isFinite(position.x) ? position.x : fallback.x,
    y: typeof position.y === "number" && Number.isFinite(position.y) ? position.y : fallback.y
  }
}

function normalizeSettings<Group extends keyof SettingsByGroup>(group: Group, stored: unknown): SettingsByGroup[Group] {
  if (group === "controls") {
    const settings = stored && typeof stored === "object" ? (stored as Partial<ControlsSettings>) : {}
    const mobileHud = settings.mobileHud as Partial<MobileHudPositions> | undefined
    return {
      sensitivity: normalizeSensitivity(settings.sensitivity),
      mobileHud: {
        jump: normalizeHudPosition(mobileHud?.jump, DEFAULT_MOBILE_HUD_POSITIONS.jump),
        sprint: normalizeHudPosition(mobileHud?.sprint, DEFAULT_MOBILE_HUD_POSITIONS.sprint)
      }
    } as SettingsByGroup[Group]
  }

  return DEFAULT_SETTINGS[group] as SettingsByGroup[Group]
}

export async function loadSettings<Group extends keyof SettingsByGroup>(group: Group): Promise<SettingsByGroup[Group]> {
  if (typeof indexedDB === "undefined") return normalizeSettings(group, undefined)

  let database: IDBDatabase | undefined
  try {
    database = await openDatabase()
    const transaction = database.transaction(group, "readonly")
    const request = transaction.objectStore(group).get(SETTINGS_KEY)
    const stored = await new Promise<unknown>((resolve, reject) => {
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(request.error ?? new Error("Could not load game settings."))
    })

    return normalizeSettings(group, stored)
  } catch {
    return normalizeSettings(group, undefined)
  } finally {
    database?.close()
  }
}

export async function saveSettings<Group extends keyof SettingsByGroup>(group: Group, settings: Partial<SettingsByGroup[Group]>): Promise<void> {
  if (typeof indexedDB === "undefined") return

  const database = await openDatabase()
  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction(group, "readwrite")
      const store = transaction.objectStore(group)
      const request = store.get(SETTINGS_KEY)
      request.onsuccess = () => {
        const current = request.result && typeof request.result === "object" ? request.result : {}
        store.put(normalizeSettings(group, { ...current, ...settings }), SETTINGS_KEY)
      }
      request.onerror = () => reject(request.error ?? new Error("Could not read settings before saving."))
      transaction.oncomplete = () => resolve()
      transaction.onerror = () => reject(transaction.error ?? new Error("Could not save game settings."))
      transaction.onabort = () => reject(transaction.error ?? new Error("Saving game settings was canceled."))
    })
  } finally {
    database.close()
  }
}
