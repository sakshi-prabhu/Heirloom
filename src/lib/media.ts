// Recordings (and calibration photos) kept on this device, in IndexedDB (localStorage can't hold video).
// Stand-in for S3: later `saveRecording` becomes "upload with a presigned URL" and the id becomes the S3 key.

export interface StoredRecording {
  id: string
  blob: Blob
  mime: string
  secs: number
  kind: 'audio' | 'video' | 'image'
  createdAt: string
}

const DB = 'heirloom-media'
const STORE = 'recordings'

function db(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1)
    req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: 'id' })
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

async function tx<T>(mode: IDBTransactionMode, run: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const d = await db()
  return new Promise<T>((resolve, reject) => {
    const t = d.transaction(STORE, mode)
    const req = run(t.objectStore(STORE))
    t.oncomplete = () => {
      d.close()
      resolve(req.result)
    }
    t.onerror = t.onabort = () => {
      d.close()
      reject(t.error ?? req.error)
    }
  })
}

export async function saveRecording(r: Omit<StoredRecording, 'id' | 'createdAt'>): Promise<string> {
  const id = `rec-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`
  await tx('readwrite', (s) => s.put({ ...r, id, createdAt: new Date().toISOString() }))
  return id
}

export const getRecording = (id: string) => tx<StoredRecording | undefined>('readonly', (s) => s.get(id))

export const deleteRecording = (id: string) => tx('readwrite', (s) => s.delete(id)).catch(() => {})
