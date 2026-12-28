// Only in the check build (see Cargo.toml): goes through the app like a person would, saves every kind of file and writes down what happened.
addEventListener('load', async () => {
  const report = { errors: [], agent: navigator.userAgent, alone: crossOriginIsolated, step: 'start' }, wait = (ms) => new Promise((r) => setTimeout(r, ms)), $ = (s) => document.querySelector(s), all = (s) => [...document.querySelectorAll(s)]
  const until = async (f, what, most = 20000) => { report.step = what; for (const t = Date.now(); Date.now() - t < most;) { if (f()) return true; await wait(80) } throw Error('waited too long for ' + what) }
  const put = (r) => window.__TAURI_INTERNALS__.invoke('save_file', new TextEncoder().encode(JSON.stringify(r, null, 1)), { headers: { name: 'report.json' } })
  addEventListener('error', (e) => report.errors.push(String(e.message))); addEventListener('unhandledrejection', (e) => report.errors.push('promise: ' + (e.reason?.message ?? e.reason)))
  addEventListener('securitypolicyviolation', (e) => report.errors.push(`rules: ${e.violatedDirective} ${e.blockedURI}`)); const error = console.error; console.error = (...a) => { report.errors.push(a.map((x) => x?.message ?? x).join(' ')); error(...a) }
  const press = (text) => { const b = all('button').filter((b) => b.textContent === text && b.offsetParent).at(-1); if (!b) throw Error('no button ' + text); b.click() }
  const type = (e, text) => { e = typeof e === 'string' ? $(e) : e; e.value = text; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })) }
  const said = () => $('#said').textContent
  const picture = (name, w, h, seed) => new Promise((ok) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.fillStyle = seed; x.fillRect(0, 0, w, h); x.fillStyle = '#d8632b'; x.beginPath(); x.arc(w / 2, h / 2, h / 3.4, 0, 7); x.fill(); x.fillStyle = '#2b1a10'; x.beginPath(); x.arc(w / 2 - h / 9, h / 2 - h / 12, h / 30, 0, 7); x.arc(w / 2 + h / 9, h / 2 - h / 12, h / 30, 0, 7); x.fill(); x.font = `${h / 16}px serif`; x.fillText(name, 20, h - 24); c.toBlob((b) => ok(new File([b], name, { type: b.type })), /png$/.test(name) ? 'image/png' : 'image/jpeg', 0.9) })
  const hand = (sel, files) => { const t = new DataTransfer(); for (const f of files) t.items.add(f); const i = $(sel); i.files = t.files; i.dispatchEvent(new Event('change', { bubbles: true })) }
  try {
    await until(() => document.body.classList.contains('ready'), 'the app')
    if (localStorage.checked) { await until(() => all('.stub').length === 1, 'the sheet after a restart'); report.before = JSON.parse(localStorage.checked); report.kept = $('.stub').textContent; report.done = true; await put(report); return }
    type('#from', 'Pine Row Gardens\n12 Pine Row, Willow Bay'); type('#to', 'Café Żółć\ncafe@zolc.example'); type('#lines li textarea', 'Hedge trimming'); type('#lines li .qty', '3'); type('#lines li .price', '45'); await wait(900)
    report.total = $('#o-total').textContent; press('See the PDF'); await until(() => $('#view[open] svg'), 'the page'); $('#save').click(); await until(() => /is saved/.test(said()), 'the PDF'); report.said = [said()]; press('Write the email'); await until(() => $('#mail a')?.offsetParent, 'the email'); report.mail = $('#mail a').href; $('#mail a').click(); await wait(1500); if (!$('#view[open]')) throw Error('the mail link took the page away'); press('Close')
    press('Keep your book safe'); await until(() => $('#keep[open]'), 'the copies'); press('Save a copy'); await until(() => !$('#keep[open]'), 'the copy'); press('Keep your book safe'); await wait(300); press('List for a spreadsheet'); await until(() => !$('#keep[open]'), 'the list')
    await wait(800); localStorage.checked = JSON.stringify(report); location.reload(); return
    report.done = true; await put(report)
  } catch (e) { report.failed = `${report.step}: ${e.message}`; await put(report) }
})
