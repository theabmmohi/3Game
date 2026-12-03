export function up(database: IDBDatabase) {
  if (!database.objectStoreNames.contains("settings")) {
    database.createObjectStore("settings")
  }
}
