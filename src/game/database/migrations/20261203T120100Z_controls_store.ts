export function up(database: IDBDatabase, transaction: IDBTransaction) {
  if (!database.objectStoreNames.contains("controls")) {
    database.createObjectStore("controls")
  }

  if (!database.objectStoreNames.contains("settings")) return

  const legacyRequest = transaction.objectStore("settings").get("game-settings")
  legacyRequest.onsuccess = () => {
    const legacy = legacyRequest.result as { sensitivity?: unknown } | undefined
    if (typeof legacy?.sensitivity !== "number" || !Number.isFinite(legacy.sensitivity)) return
    const sensitivity = Math.round(Math.min(100, Math.max(0, legacy.sensitivity)))
    transaction.objectStore("controls").put(sensitivity, "sensitivity")
  }
}
