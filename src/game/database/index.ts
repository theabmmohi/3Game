import { up as setupControlsStore } from "./migrations/1796293594_controls-store"
import { up as setupDisplayStore } from "./migrations/1796293595_display-store"

export type SettingsByGroup = {
  controls: ControlsSettings
  display: DisplaySettings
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

export type DisplaySettings = {
  performanceMonitor: boolean
}

type Migration = {
  version: number
  up: (database: IDBDatabase, transaction: IDBTransaction, oldVersion: number) => void
}

const DATABASE_NAME = "3game"
const DATABASE_VERSION = 2
const MIGRATIONS: Migration[] = [
  { version: 1, up: setupControlsStore },
  { version: 2, up: setupDisplayStore }
]

export const DEFAULT_MOBILE_HUD_POSITIONS: MobileHudPositions = {
  jump: { x: 0, y: 0 },
  sprint: { x: 0, y: 0 }
}

const DEFAULT_SETTINGS: SettingsByGroup = {
  controls: { sensitivity: 50, mobileHud: DEFAULT_MOBILE_HUD_POSITIONS },
  display: { performanceMonitor: false }
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE_NAME, DATABASE_VERSION)

    request.onupgradeneeded = (event) => {
      const database = request.result
      const transaction = request.transaction
      if (!transaction) return
      const newVersion = event.newVersion ?? DATABASE_VERSION

      for (const migration of MIGRATIONS) {
        if (migration.version > event.oldVersion && migration.version <= newVersion) {
          migration.up(database, transaction, event.oldVersion)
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

  if (group === "display") {
    const settings = stored && typeof stored === "object" ? (stored as Partial<DisplaySettings>) : {}
    return {
      performanceMonitor: typeof settings.performanceMonitor === "boolean" ? settings.performanceMonitor : false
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
    const store = transaction.objectStore(group)
    const entries = await Promise.all(
      Object.keys(DEFAULT_SETTINGS[group]).map(
        (key) =>
          new Promise<[string, unknown]>((resolve, reject) => {
            const request = store.get(key)
            request.onsuccess = () => resolve([key, request.result])
            request.onerror = () => reject(request.error ?? new Error(`Could not load the ${key} setting.`))
          })
      )
    )

    return normalizeSettings(group, Object.fromEntries(entries))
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
      for (const [key, value] of Object.entries(settings)) {
        const normalized = normalizeSettings(group, { [key]: value }) as Record<string, unknown>
        store.put(normalized[key], key)
      }
      transaction.oncomplete = () => resolve()
      transaction.onerror = () => reject(transaction.error ?? new Error("Could not save game settings."))
      transaction.onabort = () => reject(transaction.error ?? new Error("Saving game settings was canceled."))
    })
  } finally {
    database.close()
  }
}
