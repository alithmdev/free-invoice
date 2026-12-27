// Keeps the book in this browser. One entry for every sheet.
let base
const open = () => base ??= new Promise((ok, no) => { const r = indexedDB.open('free-invoice', 1); r.onupgradeneeded = () => { r.result.createObjectStore('docs', { keyPath: 'id' }); r.result.createObjectStore('kv') }; r.onsuccess = () => { r.result.onversionchange = () => { r.result.close(); base = null }; ok(r.result) }; r.onerror = () => { base = null; no(r.error) } })
const run = async (store, mode, f) => { const t = (await open()).transaction(store, mode), r = f(t.objectStore(store)); return new Promise((ok, no) => { t.oncomplete = () => ok(r?.result); t.onabort = t.onerror = () => no(t.error ?? r?.error) }) }
export const all = () => run('docs', 'readonly', (s) => s.getAll())
export const put = (...docs) => run('docs', 'readwrite', (s) => { for (const d of docs) s.put(d) })
export const drop = (id) => run('docs', 'readwrite', (s) => { s.delete(id) })
export const get = (k) => run('kv', 'readonly', (s) => s.get(k))
export const set = (k, v) => run('kv', 'readwrite', (s) => { s.put(v, k) })
