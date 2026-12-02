export type GameSettings = {
  sensitivity: number
}

const DATABASE_NAME = "3game"
const DATABASE_VERSION = 1
const SETTINGS_STORE = "settings"
const SETTINGS_KEY = "game-settings"
const DEFAULT_SETTINGS: GameSettings = { sensitivity: 50 }

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE_NAME, DATABASE_VERSION)

    request.onupgradeneeded = () => {
      const database = request.result
      if (!database.objectStoreNames.contains(SETTINGS_STORE)) {
        database.createObjectStore(SETTINGS_STORE)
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
  if (typeof value !== "number" || !Number.isFinite(value)) return DEFAULT_SETTINGS.sensitivity
  return Math.round(Math.min(100, Math.max(0, value)))
}

export async function loadSettings(): Promise<GameSettings> {
  if (typeof indexedDB === "undefined") return { ...DEFAULT_SETTINGS }

  let database: IDBDatabase | undefined
  try {
    database = await openDatabase()
    const transaction = database.transaction(SETTINGS_STORE, "readonly")
    const request = transaction.objectStore(SETTINGS_STORE).get(SETTINGS_KEY)
    const stored = await new Promise<unknown>((resolve, reject) => {
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(request.error ?? new Error("Could not load game settings."))
    })

    const settings = stored && typeof stored === "object" ? (stored as Partial<GameSettings>) : {}
    return { sensitivity: normalizeSensitivity(settings.sensitivity) }
  } catch {
    return { ...DEFAULT_SETTINGS }
  } finally {
    database?.close()
  }
}

export async function saveSettings(settings: GameSettings): Promise<void> {
  if (typeof indexedDB === "undefined") return

  const database = await openDatabase()
  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction(SETTINGS_STORE, "readwrite")
      transaction.objectStore(SETTINGS_STORE).put({ sensitivity: normalizeSensitivity(settings.sensitivity) }, SETTINGS_KEY)
      transaction.oncomplete = () => resolve()
      transaction.onerror = () => reject(transaction.error ?? new Error("Could not save game settings."))
      transaction.onabort = () => reject(transaction.error ?? new Error("Saving game settings was canceled."))
    })
  } finally {
    database.close()
  }
}
