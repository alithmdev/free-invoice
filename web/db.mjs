// Keeps the book in this browser. One entry for every sheet.
let base
const open = () => base ??= new Promise((ok, no) => { const r = indexedDB.open('free-invoice', 1); r.onupgradeneeded = () => { r.result.createObjectStore('docs', { keyPath: 'id' }); r.result.createObjectStore('kv') }; r.onsuccess = () => { r.result.onversionchange = () => { r.result.close(); base = null }; ok(r.result) }; r.onerror = () => { base = null; no(r.error) } })
const run = async (store, mode, f) => { const t = (await open()).transaction(store, mode), r = f(t.objectStore(store)); return new Promise((ok, no) => { t.oncomplete = () => ok(r?.result); t.onabort = t.onerror = () => no(t.error ?? r?.error) }) }
export const all = () => run('docs', 'readonly', (s) => s.getAll())
// Every write reads first, in the same transaction, so nothing another window wrote is missed.
/** f gets every stored sheet and says which to write: { put: [sheet, ...] }. */
export const change = (f) => { let out; return run('docs', 'readwrite', (s) => { const r = s.getAll(); r.onsuccess = () => { out = f(r.result); for (const d of out.put) s.put(d) } }).then(() => out) }
export const put = (...docs) => run('docs', 'readwrite', (s) => { for (const d of docs) s.put(d) }) // for checks that set a book up
/** Deletes only the version this window has seen. False when another window wrote it since. */
export const drop = (id, seen) => { let yes = true; return run('docs', 'readwrite', (s) => { const r = s.get(id); r.onsuccess = () => { if (r.result && r.result.edited !== seen) yes = false; else s.delete(id) } }).then(() => yes) }
export const get = (k) => run('kv', 'readonly', (s) => s.get(k))
export const set = (k, v) => run('kv', 'readwrite', (s) => { s.put(v, k) })
