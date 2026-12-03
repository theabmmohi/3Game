export function up(database: IDBDatabase) {
  if (!database.objectStoreNames.contains("display")) {
    database.createObjectStore("display")
  }
}
