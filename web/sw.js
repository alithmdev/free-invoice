// Keeps the app on the device, so it opens without internet. VERSION is raised with every release.
const VERSION = 'free-invoice 0.6.0'
const FILES = ['./', 'style.css', 'app.mjs', 'give.mjs', 'bidi.mjs', 'book.mjs', 'db.mjs', 'email.mjs', 'lines.mjs', 'money.mjs', 'pdf.mjs', 'sfnt.mjs', 'sheet.mjs', 'words.mjs', 'icon.svg', 'icon-192.png', 'app.webmanifest', 'fonts/sans.ttf', 'fonts/sans-b.ttf', 'fonts/viet.ttf', 'fonts/viet-b.ttf', 'fonts/more.ttf', 'fonts/more-b.ttf']
addEventListener('install', (e) => e.waitUntil(caches.open(VERSION).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))).then(() => skipWaiting())))
addEventListener('activate', (e) => e.waitUntil(caches.keys().then((all) => Promise.all(all.filter((k) => k.startsWith('free-invoice ') && k !== VERSION).map((k) => caches.delete(k)))).then(() => clients.claim())))
addEventListener('fetch', (e) => {
  const url = new URL(e.request.url)
  if (e.request.method !== 'GET' || url.origin !== location.origin || !url.href.startsWith(registration.scope)) return
  e.respondWith(caches.open(VERSION).then(async (c) => {
    const kept = await c.match(e.request, { ignoreSearch: true })
    if (kept) return kept
    return fetch(e.request)
  }))
})
