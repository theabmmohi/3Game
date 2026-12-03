export function up(database: IDBDatabase) {
  if (!database.objectStoreNames.contains("controls")) {
    database.createObjectStore("controls")
  }

  if (database.objectStoreNames.contains("settings")) {
    database.deleteObjectStore("settings")
  }
}
