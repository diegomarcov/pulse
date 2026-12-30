export const us = seconds => Math.round(seconds * 1e6)

export async function fingerprint(bytes) {
  const digest = await crypto.subtle.digest('SHA-256', bytes)
  return Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2,'0')).join('')
}

export function mergeStudy(doc, recording, duration, existing) {
  if (doc?.version !== 1 || !Array.isArray(doc.items)) throw Error('Unsupported study file.')
  if (doc.recording !== recording) throw Error('Open the matching audio file first.')
  const result = [...existing]
  const ids = new Set()
  for (const entry of doc.items) {
    const {id, name, kind, start, end, speed, bpm, click, level} = entry ?? {}
    const integer = (n, min, max) => Number.isSafeInteger(n) && n >= min && n <= max
    if (typeof id !== 'string' || !id || id.length > 80 || ids.has(id) ||
        typeof name !== 'string' || !name.trim() || name.length > 80 ||
        !['section','loop'].includes(kind) || !integer(start,0,duration) ||
        !integer(end,start+100000,duration+1000) || !integer(speed,50,100) ||
        !integer(bpm,30,300) || !integer(level,0,100) || typeof click !== 'boolean') {
      throw Error('Invalid study entry. No changes were made.')
    }
    ids.add(id)
    const item = {id,name,kind,start,end,speed,bpm,click,level}
    const previous = result.find(x => x.id === id)
    if (!previous) result.push(item)
    else if (Object.keys(item).some(k => item[k] !== previous[k])) {
      throw Error('A saved entry has conflicting edits. Export a backup before resolving it.')
    }
  }
  return result
}

let connection
export async function storage(store, key, value) {
  connection ??= new Promise((resolve,reject) => {
    const req = indexedDB.open('pulse',1)
    req.onupgradeneeded = () => {
      req.result.createObjectStore('studies')
      req.result.createObjectStore('audio')
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
  const db = await connection
  return new Promise((resolve,reject) => {
    const tx = db.transaction(store, value === undefined ? 'readonly' : 'readwrite')
    const table = tx.objectStore(store)
    const req = value === undefined ? table.get(key) :
      value === null ? table.delete(key) : table.put(value,key)
    tx.oncomplete = () => resolve(req.result)
    tx.onabort = () => reject(tx.error)
  })
}
