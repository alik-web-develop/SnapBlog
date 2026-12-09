const DATABASE_NAME = 'snapblog-images'
const STORE_NAME = 'covers'

function openDatabase() {
  return new Promise((resolve, reject) => {
    if (!window.indexedDB) {
      reject(new Error('IndexedDB is unavailable'))
      return
    }

    const request = window.indexedDB.open(DATABASE_NAME, 1)

    request.onupgradeneeded = () => {
      const database = request.result
      if (!database.objectStoreNames.contains(STORE_NAME)) {
        database.createObjectStore(STORE_NAME)
      }
    }

    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

async function withStore(mode, operation) {
  const database = await openDatabase()

  return new Promise((resolve, reject) => {
    const transaction = database.transaction(STORE_NAME, mode)
    const store = transaction.objectStore(STORE_NAME)
    const request = operation(store)

    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
    transaction.oncomplete = () => database.close()
  })
}

export async function saveImage(imageId, blob) {
  await withStore('readwrite', (store) => store.put(blob, imageId))
}

export async function getImageBlob(imageId) {
  return withStore('readonly', (store) => store.get(imageId))
}

export async function deleteImage(imageId) {
  await withStore('readwrite', (store) => store.delete(imageId))
}

export function createImageObjectUrl(blob) {
  return blob ? URL.createObjectURL(blob) : ''
}

export function revokeImageObjectUrl(objectUrl) {
  if (objectUrl) URL.revokeObjectURL(objectUrl)
}
