// Drives the real app in a hidden browser: EDGE=<edge.mjs> SHOTS=<folder> node checks/app.mjs
import fs from 'node:fs'; import path from 'node:path'; import { pathToFileURL } from 'node:url'
import { serve } from '../serve.mjs'
const { edge, sleep, catchFiles, given } = await import(pathToFileURL(process.env.EDGE)), S = process.env.SHOTS
const ok = (name, yes, more = '') => { console.log((yes ? 'ok   ' : 'FAIL ') + name + (yes ? '' : ' ' + more)); if (!yes) process.exitCode = 1 }
const server = await serve(0), at = 'http://localhost:' + server.address().port + '/', b = await edge([])
const press = (p, text) => p.js(`(()=>{const b=[...document.querySelectorAll('button')].filter(b=>b.textContent===${JSON.stringify(text)}&&b.offsetParent).at(-1); if(!b)throw Error('no button '+${JSON.stringify(text)}); b.click()})()`)
const type = async (p, sel, text) => { await p.js(`(()=>{const e=document.querySelector(${JSON.stringify(sel)});e.focus();e.select?.()})()`); await p.send('Input.insertText', { text }) }
const out = (p, id) => p.js(`document.querySelector(${JSON.stringify(id)}).textContent`), stubs = (p) => p.js(`[...document.querySelectorAll('.stub')].map(s=>s.innerText.replace(/\\n+/g,' / '))`)
const file = async (p, f) => { const { root } = await p.send('DOM.getDocument'), { nodeId } = await p.send('DOM.querySelector', { nodeId: root.nodeId, selector: '#file' }); await p.send('DOM.setFileInputFiles', { nodeId, files: [path.resolve(f)] }) }
const line = async (p, n, text, qty, price) => { const li = `#lines li:nth-child(${n}) `; await type(p, li + 'textarea', text); await type(p, li + '.qty', qty); await type(p, li + '.price', price) }
const key = (p, k, code) => p.send('Input.dispatchKeyEvent', { type: 'keyDown', key: k, code: k, windowsVirtualKeyCode: code, text: k === 'Enter' ? '\r' : undefined }).then(() => p.send('Input.dispatchKeyEvent', { type: 'keyUp', key: k, code: k, windowsVirtualKeyCode: code }))
try {
  const p = await b.page(1360, 900, { awake: true }); await catchFiles(p); await p.open(at); await p.until(`document.body.classList.contains('ready')`); await sleep(300); await p.shot(S + '/start.jpg')
  ok('nothing is kept before something is written', (await stubs(p)).length === 0)
  await type(p, '#from', 'Pine Row Gardens\n12 Pine Row, Willow Bay\nhello@example.com'); await type(p, '#to', 'Willow Cafe\n4 Mill Lane'); await line(p, 1, 'Hedge trimming, front and back', '3', '45'); await key(p, 'Enter', 13)
  ok('Enter makes the next line', (await p.js(`document.querySelectorAll('#lines li').length`)) === 2 && (await p.js(`document.activeElement===document.querySelector('#lines li:nth-child(2) textarea')`)))
  await line(p, 2, 'Plants for the terrace', '12', '8.50'); await type(p, '#discount', '10%'); await type(p, '#taxRate', '8.25'); await type(p, '#paid', '50'); await type(p, '#pay', 'Bank transfer within 30 days.\nPine Row Gardens, account on file'); await type(p, '#note', 'Thank you for letting us work in your garden.')
  // 135 + 102 = 237, less 23.70 = 213.30, tax 17.60 (17.59725), total 230.90, less 50 = 180.90
  const sum = [await out(p, '#o-sum'), await out(p, '#o-cut'), await out(p, '#o-tax'), await out(p, '#o-total'), await out(p, '#o-due')].join(' '); ok('adds up', sum === '$237.00 -$23.70 $17.60 $230.90 $180.90', sum)
  await type(p, '#lines li:nth-child(2) .price', '8.50x'); await sleep(50); await p.shot(S + '/draft.jpg'); ok('one sheet in the book', /Willow Cafe \/ \$230.90 \/ INV-0001 \/ Draft/.test((await stubs(p))[0]), await stubs(p))
  await press(p, 'See the PDF'); await p.until(`document.querySelector('#view[open] svg')`); await sleep(200); await p.shot(S + '/view.jpg'); await press(p, 'Save PDF'); const f = await given(p, '.pdf'); fs.writeFileSync(path.join(S, 'one.pdf'), f.bytes); ok('PDF has the customer in its name', f.name === 'INV-0001 Willow Cafe.pdf', f.name)
  await press(p, 'Mark as sent'); await press(p, 'Close'); await sleep(900); await p.shot(S + '/sent.jpg'); ok('says who owes', (await out(p, '#owed')) === 'You are owed $180.90', await out(p, '#owed'))
  // the next one: own details stay, the customer can be chosen, an old line comes back
  await press(p, 'New invoice'); ok('own details stay', /Pine Row/.test(await p.js(`document.querySelector('#from').value`)) && (await p.js(`document.querySelector('#no').value`)) === 'INV-0002' && (await p.js(`document.querySelector('#paid').value`)) === '')
  await p.js(`(()=>{const s=document.querySelector('#known');s.value='0';s.dispatchEvent(new Event('change'))})()`); await press(p, 'Plants for the terrace'); ok('customer and line come back', (await p.js(`document.querySelector('#to').value`)).startsWith('Willow Cafe') && (await out(p, '#o-sum')) === '$8.50', await out(p, '#o-sum'))
  await type(p, '#no', 'INV-0001'); ok('a number is not used twice', /already used/.test(await out(p, '#twice'))); await type(p, '#no', 'INV-0002')
  await p.js(`(()=>{const d=document.querySelector('#due');d.value='2026-01-10';d.dispatchEvent(new Event('input'))})()`); await press(p, 'Sent'); await sleep(700); ok('late', /days late/.test((await stubs(p))[0]), await stubs(p)); await press(p, 'Paid'); await sleep(200); await p.shot(S + '/tear.jpg'); await sleep(900); await p.shot(S + '/paid.jpg'); await p.js(`scrollTo(0,500)`); await sleep(100); await p.shot(S + '/paid-2.jpg'); ok('paid', (await out(p, '#o-due')) === '$0.00' && /Paid/.test((await stubs(p))[0]))
  await press(p, 'Estimate'); await type(p, '#to', 'Łukasz Żółć'); await line(p, 1, 'Garden plan', '1', '1,200'); await press(p, 'Make it an invoice'); await sleep(100); ok('estimate becomes an invoice', (await p.js(`document.querySelector('#no').value`)) === 'INV-0003' && (await out(p, '#o-total')) === '$1,299.00', await out(p, '#o-total'))
  await press(p, 'Delete'); ok('deleted', (await stubs(p)).length === 3); await press(p, 'Undo'); await sleep(100); ok('and back', (await stubs(p)).length === 4)
  // it is still there after closing
  await sleep(500); await p.open(at); await p.until(`document.querySelectorAll('.stub').length===4`); ok('kept after closing', true)
  await p.js(`window.given=[]`); await press(p, 'Keep your book safe'); await p.until(`document.querySelector('#keep[open]')`); await p.shot(S + '/keep.jpg'); await press(p, 'Save a copy'); const copy = await given(p, '.json'), kept = path.join(S, 'book.json'); fs.writeFileSync(kept, copy.bytes)
  await press(p, 'Keep your book safe'); await p.until(`/Last copy/.test(document.querySelector('#keep[open]')?.textContent)`); await press(p, 'List for a spreadsheet'); const csv = Buffer.from((await given(p, '.csv')).bytes).toString(); ok('spreadsheet', csv.split('\r\n').length === 6 && csv.includes('INV-0001'), csv)
  await press(p, 'Keep your book safe'); await p.js(`document.querySelector('#file').click=()=>{}`); await press(p, 'Open a copy'); await file(p, kept); await p.until(`/already has/.test(document.querySelector('#said').textContent)`); ok('the same copy changes nothing', (await stubs(p)).length === 4)
  fs.writeFileSync(path.join(S, 'bad.json'), '{"docs":[]}'); await press(p, 'Keep your book safe'); await press(p, 'Open a copy'); await file(p, path.join(S, 'bad.json')); await p.until(`document.querySelector('#said').className.includes('bad')`); ok('another file is refused in plain words', /isn't a copy/.test(await out(p, '#said')))
  const older = JSON.parse(copy.bytes.length ? Buffer.from(copy.bytes).toString() : '{}'); older.docs.forEach((d) => { d.edited = 1; d.to = 'Old name' }); older.docs.push({ ...older.docs[0], id: 'fromelsewhere', no: 'X-1', to: 'From the other laptop', made: 1 }); fs.writeFileSync(path.join(S, 'older.json'), JSON.stringify(older)); await press(p, 'Keep your book safe'); await press(p, 'Open a copy'); await file(p, path.join(S, 'older.json')); await p.until(`/1 sheet added/.test(document.querySelector('#said').textContent)`); const now = (await stubs(p)).join(); ok('an older copy adds only what is missing', !now.includes('Old name') && now.includes('From the other laptop'), now)
  // two windows
  const q = await b.page(1200, 800, { awake: true }); await q.open(at); await q.until(`document.querySelectorAll('.stub').length===5`); await type(q, '#to', 'Changed in window two'); await p.until(`document.querySelector('#to').value==='Changed in window two'`); await type(p, '#to', 'And back in one'); ok('two windows agree', (await stubs(p)).join().includes('And back in one')); await q.until(`document.querySelector('#to').value==='And back in one'`); await q.send('Page.close').catch(() => {}); await type(p, '#to', 'Łukasz Żółć')
  // a logo
  const png = await p.js(`(()=>{const c=document.createElement('canvas');c.width=420;c.height=130;const x=c.getContext('2d');x.fillStyle='#0f6b4f';x.beginPath();x.arc(65,65,60,0,7);x.fill();x.fillRect(150,40,260,50);return c.toDataURL()})()`); fs.writeFileSync(path.join(S, 'logo.png'), Buffer.from(png.split(',')[1], 'base64')); await press(p, 'Add your logo'); await file(p, path.join(S, 'logo.png')); await p.until(`document.querySelector('.logo img')?.naturalWidth===420`)
  await p.js(`window.given=[]`); await press(p, 'See the PDF'); await p.until(`document.querySelector('#view[open] svg image')`); await press(p, 'Save PDF'); fs.writeFileSync(path.join(S, 'logo.pdf'), (await given(p, '.pdf')).bytes); await press(p, 'Close'); ok('logo is on the page', true)
  const m = await b.page(375, 740, { touch: true, scale: 2, awake: true }); await m.open(at); await m.until(`document.querySelectorAll('.stub').length`); await sleep(300); await m.shot(S + '/phone.jpg'); const wide = `Math.max(document.documentElement.scrollWidth,...[...document.querySelectorAll('.paper *,#bar *')].map(e=>e.getBoundingClientRect().right))-innerWidth`; ok('no list sticks out of the book', (await p.js(`(()=>{const b=document.querySelector('#book');return b.scrollWidth-b.clientWidth})()`)) <= 0); ok('phone: nothing sticks out', (await m.js(wide)) <= 0, await m.js(wide))
  await press(m, 'Paid'); await sleep(900); await m.js(`scrollTo(0,560)`); await sleep(150); await m.shot(S + '/phone-2.jpg'); await press(m, 'Your book'); await sleep(150); await m.shot(S + '/phone-book.jpg')
  const small = await m.js(`[...document.querySelectorAll('button,input,select')].filter(e=>e.offsetParent&&e.getBoundingClientRect().height<27).map(e=>e.id||e.textContent||e.className)`); ok('phone: everything is large enough to touch', !small.filter((s) => s !== '').length, small)
  // ---- several windows, saving, undo. New pages from here on: they put the earlier ones in the background.
  await m.close(); await parts(p, await b.page(1200, 800, { awake: true }))
  ok('no errors in the browser', !b.errors.length, b.errors.join(' | '))
} catch (e) { ok('ran to the end', false, e.message + ' ' + b.errors.join(' | ')) } finally { b.close(); server.close(); server.closeAllConnections() }

/** Each part starts from its own made-up book, open in two windows, p and q. */
async function parts(p, q) {
  const day = (n) => new Date(Date.now() + n * 864e5).toLocaleDateString('sv'), ready = `document.body.classList.contains('ready')`
  const sheet = (n, to, o = {}) => ({ id: 'sheet' + n, made: 100 - n, edited: 1, kind: 'invoice', no: 'INV-000' + n, date: day(-1), due: day(30), from: 'Pine Row Gardens', to, items: [{ text: 'Work', qty: '1', price: '100', tax: true }], discount: '', taxName: 'Tax', taxRate: '', extraName: 'Shipping', extra: '', paid: '', status: 'sent', paidOn: '', note: '', pay: '', paper: 'letter', currency: 'USD', color: '#27318b', logo: null, ...o })
  const stored = () => p.js(`import('./db.mjs').then(db=>db.all())`), value = (page, sel) => page.js(`document.querySelector(${JSON.stringify(sel)})?.value`)
  const open = (page, name) => page.js(`[...document.querySelectorAll('.stub')].find(s=>s.innerText.includes(${JSON.stringify(name)})).click()`)
  const set = (page, sel, v) => page.js(`(()=>{const e=document.querySelector(${JSON.stringify(sel)});e.value=${JSON.stringify(v)};e.dispatchEvent(new Event('input'))})()`)
  const later = (page, name, ms) => page.js(`(()=>{const f=window[${JSON.stringify(name)}];window[${JSON.stringify(name)}]=(...a)=>new Promise(r=>setTimeout(r,${ms})).then(()=>f(...a))})()`)
  const breaks = (page, op, when) => page.js(`(()=>{const P=IDBObjectStore.prototype,real=window.real_${op}??=P.${op};P.${op}=function(v,...a){if(${when}){this.transaction.abort();return {}}return real.call(this,v,...a)}})()`)
  const mend = (page, op) => page.js(`IDBObjectStore.prototype.${op}=window.real_${op}`)
  const setup = async (list) => {
    await q.open(at + 'words.mjs'); await p.open(at + 'words.mjs')
    await p.js(`import('./db.mjs').then(async db=>{localStorage.clear();await db.all();await new Promise(ok=>{const r=indexedDB.open('free-invoice');r.onsuccess=()=>{const t=r.result.transaction('docs','readwrite');t.objectStore('docs').clear();t.oncomplete=()=>{r.result.close();ok()}}});const l=${JSON.stringify(list)};if(l.length)await db.put(...l)})`)
    await p.open(at); await p.until(ready); await q.open(at); await q.until(ready)
  }
  const part = async (name, list, f) => { try { await setup(list); await f() } catch (e) { ok(name, false, e.message.split('\n')[0]) } }
  const owed = (page) => out(page, '#owed'), said = (page) => out(page, '#said')

  await part('two windows change one invoice', [sheet(1, 'Ada')], async () => {
    await type(p, '#to', 'From one'); await type(q, '#to', 'From two'); await sleep(2500)
    const all = await stored(), tos = all.map((d) => d.to).sort()
    ok('two windows change one invoice: both versions are kept', tos.join() === 'From one,From two', tos)
    ok('two windows change one invoice: nothing is counted twice', (await owed(p)) === 'You are owed $100.00' && (await owed(q)) === 'You are owed $100.00', [await owed(p), await owed(q)])
    ok('two windows change one invoice: the person is told', /Another window/.test((await said(p)) + (await said(q))), [await said(p), await said(q)])
  })
  await part('two windows both make a new one', [sheet(1, 'Ada')], async () => {
    await press(p, 'New invoice'); await press(q, 'New invoice'); await type(p, '#to', 'First'); await type(q, '#to', 'Second'); await sleep(2500)
    const all = await stored(), nos = all.map((d) => d.no).sort()
    ok('two windows both make a new one: two numbers', nos.join() === 'INV-0001,INV-0002,INV-0003', nos)
    ok('two windows both make a new one: each shows its own', (await value(p, '#no')) === all.find((d) => d.to === 'First').no && (await value(q, '#no')) === all.find((d) => d.to === 'Second').no, [await value(p, '#no'), await value(q, '#no')])
  })
  await part('the same number typed in two windows', [sheet(1, 'Ada')], async () => {
    await press(p, 'New invoice'); await press(q, 'New invoice'); await type(p, '#no', 'INV-042'); await type(q, '#no', 'INV-042'); await sleep(2500)
    ok('the same number typed in two windows: both are told', /already used/.test(await out(p, '#twice')) && /already used/.test(await out(q, '#twice')), [await out(p, '#twice'), await out(q, '#twice')])
  })
  await part('deleted in the other window', [sheet(1, 'Ada'), sheet(2, 'Bob')], async () => {
    await press(p, 'Delete'); await sleep(1500)
    ok('deleted in the other window: it leaves this one too', (await value(q, '#to')) === 'Bob' && /deleted/.test(await said(q)), [await value(q, '#to'), await said(q)])
    await type(q, '#note', 'still typing'); await sleep(1500); ok('deleted in the other window: typing does not bring it back', (await stored()).map((d) => d.to).join() === 'Bob', (await stored()).map((d) => d.to))
  })
  await part('a copy of the book comes from storage', [sheet(1, 'Ada')], async () => {
    await p.js(`import('./db.mjs').then(db=>db.put(${JSON.stringify(sheet(2, 'Never announced'))}))`)
    await p.js(`window.given=[]`); await press(p, 'Keep your book safe'); await p.until(`document.querySelector('#keep[open]')`); await press(p, 'Save a copy'); const copy = Buffer.from((await given(p, '.json')).bytes).toString()
    ok('a copy of the book has what is stored, not what the window remembers', copy.includes('Never announced'))
  })
  await part('a save that fails', [sheet(1, 'Ada'), sheet(2, 'Bob')], async () => {
    await breaks(p, 'put', `String(v?.to).includes('Unsaved')`); await type(p, '#to', 'Ada Unsaved'); await open(p, 'Bob'); await sleep(900)
    ok('a failed save says which invoice', /INV-0001/.test(await said(p)), await said(p))
    await mend(p, 'put'); await type(p, '#note', 'on Bob'); await sleep(1500); const tos = (await stored()).map((d) => d.to).sort()
    ok('a failed save is tried again, for the right invoice', tos.join() === 'Ada Unsaved,Bob', tos)
  })
  await part('a deletion that fails', [sheet(1, 'Ada'), sheet(2, 'Bob')], async () => {
    await breaks(p, 'delete', 'true'); await press(p, 'Delete'); await sleep(900)
    ok('a failed deletion is said as failed and the invoice stays', (await stubs(p)).length === 2 && /not deleted/.test(await said(p)), [(await stubs(p)).length, await said(p)])
  })
  await part('undo after the other window wrote', [sheet(1, 'Ada'), sheet(2, 'Bob')], async () => {
    await press(p, 'Delete'); await sleep(500)
    await q.js(`import('./db.mjs').then(async db=>{await db.put(${JSON.stringify(sheet(1, 'Ada', { edited: 9, items: [{ text: 'Work', qty: '1', price: '150', tax: true }] }))});new BroadcastChannel('free-invoice').postMessage('sheet1')})`); await sleep(900)
    await press(p, 'Undo'); await sleep(900); const all = await stored(), ada = all.find((d) => d.id === 'sheet1')
    ok('undo does not write an old version over a newer one', ada?.items[0].price === '150', ada?.items[0].price)
    ok('undo does not make two of one', (await stubs(p)).length === all.length && all.length === 2, [(await stubs(p)).length, all.length])
  })
  await part('paid, then it costs more', [sheet(1, 'Ada')], async () => {
    await press(p, 'Paid'); await sleep(900); await set(p, '#lines .price', '150'); await sleep(900)
    const got = [await out(p, '#o-due'), await value(p, '#paid'), await owed(p), await p.js(`document.querySelector('.steps [aria-pressed=true]').textContent`)].join()
    ok('paid, then it costs more: the rest is owed', got === '$50.00,100.00,You are owed $50.00,Sent', got)
    await press(p, 'Paid'); await sleep(900); ok('paid again takes the rest', (await value(p, '#paid')) === '150.00' && (await out(p, '#o-due')) === '$0.00', [await value(p, '#paid'), await out(p, '#o-due')])
    await press(p, 'Sent'); await sleep(900); ok('sent again keeps no payment nobody typed', (await value(p, '#paid')) === '' && (await out(p, '#o-due')) === '$150.00', [await value(p, '#paid'), await out(p, '#o-due')])
  })
  await part('using a line again', [sheet(1, 'Ada', { items: [{ text: 'Consulting', qty: '1', price: '100', tax: true }] })], async () => {
    await press(p, 'New invoice'); await set(p, '#lines .qty', '5'); await p.js(`document.querySelector('#lines .tax input').click()`); await press(p, 'Consulting')
    ok('a line used again keeps the quantity and the tax box', (await out(p, '#o-sum')) === '$500.00' && !(await p.js(`document.querySelector('#lines .tax input').checked`)), await out(p, '#o-sum'))
  })
  await part('the date of a receipt', [], async () => {
    await press(p, 'Receipt'); await set(p, '#date', '2026-03-05'); await sleep(900)
    ok('a receipt is paid on its own date', (await stored())[0]?.paidOn === '2026-03-05' && /March 5/.test(await out(p, '.stamp')), [(await stored())[0]?.paidOn, await out(p, '.stamp')])
  })
  await part('another invoice opened while the PDF is made', [sheet(1, 'Ada'), sheet(2, 'Bob')], async () => {
    await later(p, 'fetch', 800); await press(p, 'See the PDF'); await sleep(150); await open(p, 'Bob'); await p.until(`document.querySelector('#view[open] svg')`); const t = await p.js(`document.querySelector('#view svg').textContent`)
    ok('the PDF is of the invoice that was open at the click', t.includes('Ada') && !t.includes('Bob'), t.slice(0, 120))
  })
  await part('a slow picture', [sheet(1, 'Ada'), sheet(2, 'Bob')], async () => {
    await later(p, 'createImageBitmap', 900); await press(p, 'Add your logo'); await file(p, path.join(S, 'logo.png')); await sleep(100); await open(p, 'Bob'); await sleep(2000)
    const all = await stored(); ok('a logo lands on the invoice it was picked for', !!all.find((d) => d.to === 'Ada').logo && !all.find((d) => d.to === 'Bob').logo, all.map((d) => [d.to, !!d.logo]))
  })
  await part('the next day', [sheet(1, 'Ada', { due: day(1) })], async () => {
    await p.js(`(()=>{const R=Date,more=5*864e5;window.Date=class extends R{constructor(...a){if(a.length)super(...a);else super(R.now()+more)}static now(){return R.now()+more}};document.dispatchEvent(new Event('visibilitychange'))})()`); await sleep(100)
    ok('late is late after midnight', /days late/.test((await stubs(p))[0]), await stubs(p))
  })
  await part('typed just before closing', [sheet(1, 'Ada')], async () => {
    await type(p, '#to', 'Typed before reload'); await p.open(at); await p.until(ready); await sleep(300); ok('what is typed just before a reload is kept', (await value(p, '#to')) === 'Typed before reload', await value(p, '#to'))
    await type(q, '#note', ''); await q.open(at); await q.until(ready); await type(q, '#note', 'Typed before closing'); await q.close(); await sleep(900); ok('what is typed just before the window closes is kept', (await stored()).some((d) => d.note === 'Typed before closing'), (await stored()).map((d) => d.note))
    await type(p, '#note', 'The only window'); await p.open(at); await p.until(ready); ok('and with one window only', (await value(p, '#note')) === 'The only window' && (await stored()).length === 1 && !(await p.js(`Object.keys(localStorage).length`)), [await value(p, '#note'), (await stored()).length])
  })
  q = await b.page(1200, 800, { awake: true })
  await part('a copy with a value that cannot be read', [sheet(1, 'Ada')], async () => {
    fs.writeFileSync(path.join(S, 'odd.json'), JSON.stringify({ app: 'free-invoice', docs: [sheet(2, 'Fine'), sheet(3, 'Odd', { items: [{ price: { v: 1 } }] })] }))
    await press(p, 'Keep your book safe'); await p.js(`document.querySelector('#file').click=()=>{}`); await press(p, 'Open a copy'); await file(p, path.join(S, 'odd.json')); await sleep(900)
    ok('a copy with a value that cannot be read changes nothing and says so', (await stored()).length === 1 && /can't be read/.test(await said(p)), [(await stored()).length, await said(p)])
  })
  await part('a copy with a PNG logo', [], async () => {
    const png = 'data:image/png;base64,' + fs.readFileSync(path.join(S, 'logo.png')).toString('base64'); fs.writeFileSync(path.join(S, 'png.json'), JSON.stringify({ app: 'free-invoice', docs: [sheet(2, 'With a picture', { logo: png, made: 5e12 })] }))
    await p.until(`document.querySelector('#to')`); await p.js(`document.querySelector('#safe').hidden=false`); await press(p, 'Keep your book safe'); await p.js(`document.querySelector('#file').click=()=>{}`); await press(p, 'Open a copy'); await file(p, path.join(S, 'png.json')); await p.until(`document.querySelector('#to').value==='With a picture'`, 2000)
    await p.js(`window.given=[]`); await press(p, 'See the PDF'); await p.until(`document.querySelector('#view[open] svg image')`, 2000); await press(p, 'Save PDF'); const pdf = Buffer.from((await given(p, '.pdf')).bytes), from = pdf.indexOf('stream\n', pdf.indexOf('/DCTDecode')) + 7
    ok('a PNG logo from a copy goes into the PDF as a JPEG', pdf[from] === 0xff && pdf[from + 1] === 0xd8, [pdf[from], pdf[from + 1]])
  })
  // pictures of the pages that are hardest to set
  const pictures = [['long-address', sheet(1, 'Willow Cafe\n' + Array.from({ length: 42 }, (_, i) => `Unit ${i + 1}, Long Harbour Road West, Willow Bay, Oregon 97000`).join('\n'), { from: 'Pine Row Gardens and Landscape Company of the Northern Valley\n12 Pine Row, Willow Bay\nhello@example.com', no: 'INV-2026-HARBOUR-0000000000000001' })],
    ['huge-amounts', sheet(1, 'Willow Cafe\n4 Mill Lane', { items: [{ text: 'A very large thing with a description that runs the whole width of its column', qty: '1', price: '1234567890123.45', tax: true }, { text: 'Many small ones', qty: '123456789012', price: '12345.67', tax: true }], taxName: 'State and county sales tax for the far end of the valley', taxRate: '8.25%', extraName: 'Delivery with two people, a trailer and a long walk up the hill', extra: '999999999.99', paid: '1' })]]
  for (const [name, s] of pictures) await part('picture of ' + name, [s], async () => {
    await press(p, 'See the PDF'); await p.until(`document.querySelector('#view[open] svg')`)
    const n = await p.js(`(()=>{const pages=[...document.querySelectorAll('#view .page')];document.querySelector('#view').close();const box=document.createElement('div');Object.assign(box.style,{position:'fixed',left:0,top:0,right:0,bottom:0,zIndex:99,background:'#777',display:'flex',gap:'16px',padding:'16px',alignItems:'flex-start'});for(const p of pages){Object.assign(p.style,{width:'612px',flex:'none',margin:0,background:'#fff'});box.append(p)}document.body.append(box);return pages.length})()`)
    await p.size(Math.min(n, 3) * 628 + 16, 824); await sleep(300); await p.shot(`${S}/${name}.jpg`); await p.size(1360, 900); ok('picture of ' + name, true)
  })
  // ---- totals
  const rows = (page) => page.js(`[...document.querySelectorAll('#totals tbody tr')].map(r=>[...r.children].map(c=>c.textContent).join(' | '))`)
  const totals = async (page) => { await press(page, 'Totals'); await page.until(`document.querySelector('#totals[open]')`) }
  const work = (price, o = {}) => ({ items: [{ text: 'Work', qty: '1', price, tax: true }], ...o })
  await part('totals', [sheet(1, 'Ada', { date: '2026-01-10', taxRate: '10%', paid: '40' }), sheet(2, 'Bob', { date: '2026-03-02', status: 'paid', paidOn: '2026-04-01', got: '100.00' }), sheet(3, 'Draft', { date: '2027-01-01', status: 'draft' }), sheet(4, 'Maybe', { date: '2027-01-01', kind: 'estimate' }), sheet(5, 'Eve', { date: '2025-06-01', currency: 'EUR' }), sheet(6, 'Cash', { date: '2026-05-01', kind: 'receipt', status: 'paid' }), sheet(7, 'Undated', { date: '' })], async () => {
    await totals(p)
    const years = () => p.js(`[...document.querySelectorAll('#totals .years button')].map(b=>b.textContent+(b.ariaPressed==='true'?'*':''))`)
    ok('totals: the newest year with sheets is open', (await years()).join() === '2026*,2025,No date', await years())
    const got = (await rows(p)).join(' / '), want = '2026 | $200.00 | $10.00 | $210.00 | $140.00 | $70.00 / January | $100.00 | $10.00 | $110.00 | $40.00 | $70.00 / March | $100.00 | $0.00 | $100.00 | $100.00 | $0.00 / Receipts | $100.00 | $0.00 | $100.00 | $100.00 | '
    ok('totals: year, months and receipts apart', got === want, got)
    await p.js(`document.querySelectorAll('#totals .years button')[1].focus()`); await key(p, 'Enter', 13); await sleep(100)
    ok('totals: another year by keyboard, the cursor stays', (await years()).join() === '2026,2025*,No date' && (await p.js(`document.activeElement.textContent`)) === '2025' && (await rows(p))[0].startsWith('2025 | €100.00'), [await years(), await rows(p)])
    await p.js(`window.given=[]`); await press(p, 'Save for a spreadsheet'); const f = await given(p, '.csv'), csv = Buffer.from(f.bytes).toString()
    ok('totals: the spreadsheet is of that year', f.name === 'Totals 2025.csv' && csv.includes('EUR,2025,Whole year,100.00,0.00,100.00,0.00,100.00') && csv.includes('EUR,2025,June,'), [f.name, csv])
    await press(p, 'No date'); ok('totals: no date has its own row', (await rows(p)).join() === 'No date | $100.00 | $0.00 | $100.00 | $0.00 | $100.00', await rows(p))
    await press(p, '2026'); await p.js(`window.print=()=>{window.printed=1}`); await press(p, 'Print')
    ok('totals: printing puts the tables on the paper', (await p.js(`window.printed===1&&document.querySelector('#print').className==='totals'&&document.querySelectorAll('#print table').length===1&&document.querySelector('#print h2').textContent==='Totals 2026'`)), await out(p, '#print'))
    const { data } = await p.send('Page.printToPDF', { preferCSSPageSize: true }); fs.writeFileSync(path.join(S, 'totals-print.pdf'), Buffer.from(data, 'base64'))
    await press(p, 'Close'); await open(p, 'Bob'); await press(p, 'Write a receipt'); await sleep(900)
    ok('totals: a receipt from an invoice remembers it', (await stored()).some((d) => d.of === 'sheet2'), (await stored()).map((d) => d.of))
    await totals(p); ok('totals: that receipt changes nothing', (await rows(p)).join(' / ') === want, await rows(p))
  })
  // ---- moving a line
  const three = sheet(1, 'Ada', { items: ['Alpha', 'Bravo', 'Charlie'].map((text) => ({ text, qty: '1', price: '10', tax: true })) })
  await part('moving a line', [three], async () => {
    const order = () => p.js(`[...document.querySelectorAll('#lines textarea')].map(t=>t.value).join()`), off = () => p.js(`[...document.querySelectorAll('#lines .move button')].map(b=>+b.disabled).join('')`), at = () => p.js(`document.activeElement.ariaLabel`)
    ok('moving a line: the useless buttons are off', (await off()) === '100001', await off())
    await p.js(`document.querySelector('#lines li:first-child .down').focus()`); await key(p, 'Enter', 13); await sleep(100)
    ok('moving a line: down, the cursor goes along', (await order()) === 'Bravo,Alpha,Charlie' && (await at()) === 'Move this line down 2', [await order(), await at()])
    await key(p, 'Enter', 13); await sleep(100)
    ok('moving a line: at the end the cursor takes the other button', (await order()) === 'Bravo,Charlie,Alpha' && (await at()) === 'Move this line up 3' && (await off()) === '100001', [await order(), await at()])
    await sleep(900); ok('moving a line: the new order is kept', (await stored())[0].items.map((i) => i.text).join() === 'Bravo,Charlie,Alpha', (await stored())[0].items)
    await press(p, 'See the PDF'); await p.until(`document.querySelector('#view[open] svg')`); const t = await p.js(`document.querySelector('#view svg').textContent`), where = ['Bravo', 'Charlie', 'Alpha'].map((w) => t.indexOf(w))
    ok('moving a line: the PDF follows', where[0] >= 0 && where[0] < where[1] && where[1] < where[2], where); await press(p, 'Close')
    await p.js(`document.querySelectorAll('#lines .x')[1].click();document.querySelector('#lines .x').click()`); ok('moving a line: one line has nothing to move', (await p.js(`document.querySelectorAll('#lines .move').length`)) === 0)
  })
  // ---- closing with something not saved
  await part('warning before closing', [sheet(1, 'Ada')], async () => {
    const asks = () => p.js(`(()=>{const e=new Event('beforeunload',{cancelable:true});dispatchEvent(e);return e.defaultPrevented})()`), told = () => p.js(`window.__TAURI_INTERNALS__.calls.filter(c=>c[0]==='unsaved').map(c=>c[1].yes).join()`)
    const hears = (yes) => p.until(`window.__TAURI_INTERNALS__.calls.filter(c=>c[0]==='unsaved').at(-1)?.[1].yes===${yes}`) // a busy computer takes a while to save
    const { identifier } = await p.send('Page.addScriptToEvaluateOnNewDocument', { source: `window.__TAURI_INTERNALS__={calls:[],invoke(...a){this.calls.push(a);return Promise.resolve()}}` })
    try {
      await p.open(at); await p.until(ready)
      ok('closing: no question when all is saved', !(await asks())); await type(p, '#to', 'Ada B'); ok('closing: no question while a save is only on its way', !(await asks())); await sleep(900); ok('closing: no question after a save', !(await asks()))
      await breaks(p, 'put', 'true'); await type(p, '#to', 'Ada C'); await hears(true)
      ok('closing: asks while a sheet could not be saved', await asks()); ok('closing: the installed app is told', (await told()).endsWith('true'), await told())
      await mend(p, 'put'); await type(p, '#to', 'Ada D'); await hears(false)
      ok('closing: no question once it is saved', !(await asks())); ok('closing: and the installed app hears that', (await told()).endsWith('false'), await told())
    } finally { await p.send('Page.removeScriptToEvaluateOnNewDocument', { identifier }) }
  })
  // ---- pictures of the totals and the line buttons. The phone is a new page, so it comes last.
  const big = (n, month, price, o) => sheet(n, 'Customer ' + n, work(price, { date: `2026-${month}-05`, taxRate: '8.875%', ...o }))
  await part('pictures of the totals', [big(1, '01', '1234567890.12', { paid: '1000000' }), big(2, '03', '48250.00', { status: 'paid', got: '52532.19' }), big(3, '12', '98765432.10', { currency: 'EUR' }), big(4, '02', '1200', { currency: 'EUR', paid: '1500' }), sheet(5, 'Cash', work('999999.99', { date: '2026-04-01', kind: 'receipt', status: 'paid' })), sheet(6, 'Old', { date: '2025-02-02' }), { ...three, id: 'lines', no: 'INV-0099', made: 500 }], async () => {
    await p.size(1360, 900); await p.js(`document.querySelector('#lines').scrollIntoView({block:'center'});document.querySelector('#lines li:nth-child(2) .down').focus()`); await sleep(200); ok('moving a line: on a wide page the arrows add no height and stay on the paper', await p.js(`(()=>{const l=document.querySelector('#lines li:nth-child(2)'),b=l.querySelector('.up').getBoundingClientRect(),q=l.querySelector('.paper')??l.closest('.paper'),t=l.querySelector('textarea').getBoundingClientRect();return l.getBoundingClientRect().height<56&&b.left>=q.getBoundingClientRect().left&&b.right<=t.left+1})()`)); await p.shot(S + '/lines-desktop.jpg')
    await totals(p); await sleep(200); await p.shot(S + '/totals-desktop.jpg')
    const m = await b.page(375, 812, { touch: true, scale: 2, awake: true }); await m.open(at); await m.until(ready); await sleep(300)
    await m.js(`document.querySelector('#lines').scrollIntoView({block:'center'})`); await sleep(200); await m.shot(S + '/lines-375.jpg')
    const size = await m.js(`[...document.querySelectorAll('.move button')].map(b=>{const r=b.getBoundingClientRect();return Math.min(r.width,r.height)})`)
    ok('line buttons are 44 px on touch', size.length === 6 && size.every((s) => s >= 44), size)
    const row = `[...document.querySelectorAll('#lines li')].every(li=>{const y=s=>li.querySelector(s).getBoundingClientRect().top;return Math.abs(y('.qty')-y('.price'))<2&&y('.move button')>y('.price')+20})`
    ok('phone: quantity and price stay on one row, the buttons below', await m.js(row))
    await press(m, 'Your book'); await sleep(150); await m.shot(S + '/totals-button-375.jpg'); await totals(m)
    const out = `(()=>{const v=document.querySelector('#totals'),r=v.getBoundingClientRect();return [v.scrollWidth-v.clientWidth,Math.max(...[...v.querySelectorAll('*')].filter(e=>!e.closest('thead')).map(e=>Math.max(e.getBoundingClientRect().right-r.right,e.scrollWidth-e.clientWidth)).filter(Number.isFinite)),r.right-innerWidth]})()`
    for (const [w, h] of [[375, 1500], [320, 1600]]) { await m.size(w, h); await sleep(300); await m.shot(`${S}/totals-${w}.jpg`); const [a, c, d] = await m.js(out); ok(`totals at ${w} px: nothing is cut off`, a <= 0 && c <= 0 && d <= 0, [a, c, d]) }
    await m.size(320, 640); await m.js(`document.querySelector('#totals').close()`); await press(m, 'Back to the sheet'); await m.js(`document.querySelector('#lines').scrollIntoView({block:'center'})`); await sleep(200); ok('320 px: quantity and price stay on one row too', await m.js(row)); await m.shot(S + '/lines-320.jpg')
    ok('line buttons at 320 px: nothing sticks out', (await m.js(`Math.max(...[...document.querySelectorAll('.paper *')].map(e=>e.getBoundingClientRect().right))-innerWidth`)) <= 0)
    ok('the page is not wider than the phone', (await m.js(`document.documentElement.scrollWidth`)) <= 320, await m.js(`document.documentElement.scrollWidth`))
    await m.close()
  })
  // ---- the language of the paper
  const pickLang = (page, v) => page.js(`(()=>{const s=document.querySelector('#language');s.focus();s.value=${JSON.stringify(v)};s.dispatchEvent(new Event('change'))})()`)
  const words = (page) => page.js(`(()=>{const t=s=>[...document.querySelectorAll(s)].map(e=>e.textContent).join(',');return [t('.paper h2'),t('.who label'),t('.head span'),t('.sum > span, .sum > label, .sum > b'),document.querySelector('#taxName').value,document.querySelector('#extraName').value].join(' | ')})()`)
  const viewText = async (page) => { await press(page, 'See the PDF'); await page.until(`document.querySelector('#view[open] svg')`); return page.js(`[...document.querySelectorAll('#view svg text')].map(t=>t.textContent).join(' | ')`) }
  const saved = async (page) => { await page.js(`window.given=[]`); await press(page, 'Save PDF'); const f = await given(page, '.pdf'); return { name: f.name, pdf: Buffer.from(f.bytes).toString('latin1') } }
  await part('paper languages', [sheet(1, 'Ada', { taxRate: '8.25%', extra: '5' })], async () => {
    ok('languages: an old sheet is English', (await value(p, '#language')) === 'en' && (await p.js(`[...document.querySelectorAll('#language option')].map(o=>o.textContent).join()`)) === 'English,Español,Français,Deutsch', await value(p, '#language'))
    await pickLang(p, 'de'); await sleep(900)
    const de = 'Rechnung | Rechnung an,Datum,Fällig am | Beschreibung,Menge,Preis,Betrag | Zwischensumme,Rabatt,Gesamt,Bereits bezahlt,Noch offen | Steuer | Versand'
    ok('languages: the sheet shows the printed words', (await words(p)) === de, await words(p))
    ok('languages: they say their language, buttons stay English', await p.js(`['.paper h2','.who label','.head','.sum label','.stamp','#due'].every(s=>document.querySelector(s).lang==='de') && document.querySelector('#add').textContent==='Add a line' && !document.querySelector('#add').closest('[lang="de"]') && document.activeElement.id==='language'`))
    ok('languages: sums are written the German way', (await out(p, '#o-total')) === '113,25 $', await out(p, '#o-total'))
    ok('languages: saved with the sheet', (await stored())[0].language === 'de', (await stored())[0].language)
    await press(p, 'New invoice'); ok('languages: a new sheet takes the language of the last one', (await value(p, '#language')) === 'de' && (await value(p, '#taxName')) === 'Steuer', [await value(p, '#language'), await value(p, '#taxName')])
    await type(p, '#to', 'Bea'); await line(p, 1, 'Gartenarbeit', '1.5', '1200'); await type(p, '#taxName', 'MwSt'); await type(p, '#taxRate', '19'); await type(p, '#extra', '7'); await pickLang(p, 'fr')
    ok('languages: a typed name stays, a default follows the language', (await value(p, '#taxName')) === 'MwSt' && (await value(p, '#extraName')) === 'Livraison', [await value(p, '#taxName'), await value(p, '#extraName')])
    await pickLang(p, 'de'); const t = await viewText(p), f = await saved(p); await press(p, 'Close')
    ok('languages: the PDF is in German', ['Rechnung', 'MwSt (19 %)', 'Versand', '1,5', '1.200,00 $'].every((w) => t.includes(w)) && !/Invoice|Bill to/.test(t), t)
    ok('languages: the PDF says so', f.pdf.includes('/Lang(de)') && f.pdf.includes('/Title (Rechnung INV-0002)') && f.name === 'INV-0002 Bea.pdf', f.name)
    await press(p, 'Estimate'); await pickLang(p, 'es'); await type(p, '#to', 'Cleo'); await line(p, 1, 'Plan', '1', '10'); const langs = []
    for (const b of ['Make it an invoice', 'Copy this']) { await press(p, b); await sleep(200); langs.push(await value(p, '#language')) }
    await press(p, 'Paid'); await sleep(900); await press(p, 'Write a receipt'); await sleep(900); langs.push(await value(p, '#language'))
    ok('languages: estimate to invoice, a copy and a receipt keep it', langs.join() === 'es,es,es' && (await p.js(`document.querySelector('.paper h2').textContent`)) === 'Recibo', langs)
    await p.js(`window.given=[]`); await press(p, 'Keep your book safe'); await p.until(`document.querySelector('#keep[open]')`); await press(p, 'Save a copy'); const copy = JSON.parse(Buffer.from((await given(p, '.json')).bytes).toString())
    copy.docs.push({ ...copy.docs[0], id: 'unknownlang', no: 'X-9', to: 'Dora', language: 'it', made: 9e12, edited: 9e12 }); fs.writeFileSync(path.join(S, 'languages.json'), JSON.stringify(copy))
    await setup([]); await p.js(`document.querySelector('#safe').hidden=false`); await press(p, 'Keep your book safe'); await p.js(`document.querySelector('#file').click=()=>{}`); await press(p, 'Open a copy'); await file(p, path.join(S, 'languages.json')); await p.until(`document.querySelector('#to').value==='Dora'`)
    const all = await stored(), got = all.map((d) => d.language).sort().join(); ok('languages: a copy of the book keeps them', got === 'de,de,es,es,es,es,it', got)
    ok('languages: an unknown one shows and prints as English', (await value(p, '#language')) === 'en' && (await p.js(`document.querySelector('.paper h2').textContent`)) !== '' && /Invoice|Receipt|Estimate/.test(await p.js(`document.querySelector('.paper h2').textContent`)))
  })
  await part('every currency in every language', [sheet(1, 'Ada')], async () => {
    const lost = await p.js(`(async()=>{const [{setPages},{openFont},B]=await Promise.all(['./sheet.mjs','./sfnt.mjs','./book.mjs'].map(f=>import(f))),fonts={};for(const n of ['sans','sans-b','viet','viet-b','more','more-b'])fonts[n]=openFont(new Uint8Array(await (await fetch('fonts/'+n+'.ttf')).arrayBuffer()),n);const bad=[];for(const language of ['en','es','fr','de'])for(const currency of Intl.supportedValuesOf('currency')){const s=setPages({...B.fresh([],'invoice'),language,currency,items:[{...B.line(),text:'a',price:'1'}]},fonts);if(s.lost.length)bad.push(language+' '+currency+' '+s.lost.join(''))}return bad.join()})()`)
    ok('languages: every currency sign can be written', lost === '', lost)
  })
  // ---- the email for the sheet. The link to the mail program is read, never clicked.
  await part('the email on a phone held sideways', [sheet(1, 'Ada Fern\n4 Mill Lane\nada@fern.example')], async () => {
    const m = await b.page(740, 340, { touch: true, awake: true }); await m.open(at); await m.until(ready); await press(m, 'See the PDF'); await m.until(`document.querySelector('#view[open] svg')`); await press(m, 'Write the email'); await sleep(200)
    const got = await m.js(`(async()=>{const v=document.querySelector('#view'),out=[];for(const e of [document.querySelector('#mail input'),document.querySelector('#mail textarea'),...document.querySelectorAll('#mail .row > *'),document.querySelector('#view .page')]){e.scrollIntoView({block:'nearest'});await new Promise(r=>setTimeout(r,60));const r=e.getBoundingClientRect(),b=v.getBoundingClientRect(),y=Math.max(r.top,b.top)+Math.min(r.height,40)/2,hit=document.elementFromPoint(r.left+r.width/2,Math.min(y,b.bottom-3));out.push([e.tagName,!!hit&&(e.contains(hit)||hit===e)])}return out})()`)
    ok('email sideways: every part can be reached', got.length === 5 && got.every((g) => g[1]), JSON.stringify(got)); await m.js(`document.querySelector('#mail textarea').scrollIntoView({block:'start'})`); await sleep(100); await m.shot(`${S}/email-side.jpg`); await m.close()
  })
  await part('write the email', [sheet(1, 'Ada Fern\n4 Mill Lane\nada@fern.example')], async () => {
    for (const [w, h, touch] of [[1280, 800, false], [375, 740, true]]) {
      const m = await b.page(w, h, { touch, awake: true }); await m.open(at); await m.until(ready); await press(m, 'See the PDF'); await m.until(`document.querySelector('#view[open] svg')`)
      const href = () => m.js(`document.querySelector('#mail a').getAttribute('href')`), part = (u, k) => decodeURIComponent(new RegExp('[?&]' + k + '=([^&]*)').exec(u)?.[1] ?? '')
      const wide = `(()=>{const v=document.querySelector('#view'),r=v.getBoundingClientRect();return Math.max(document.documentElement.scrollWidth-innerWidth,v.scrollWidth-v.clientWidth,...[...v.querySelectorAll('.row *,#mail,#mail *')].map(e=>Math.ceil(e.getBoundingClientRect().right-r.right)))})()`
      ok(`email at ${w} px: the button is there and the part is closed`, await m.js(`(()=>{const b=[...document.querySelectorAll('#view .row button')].find(b=>b.textContent==='Write the email');return !!b&&b.ariaExpanded==='false'&&!document.querySelector('#mail').offsetParent})()`))
      await press(m, 'Write the email'); await sleep(200); await m.shot(`${S}/email-${w}.jpg`)
      const subject = await value(m, '#mail input'), text = await value(m, '#mail textarea'), first = await href(), paper = await m.js(`[...document.querySelectorAll('#view svg text')].map(t=>t.textContent)`), due = /Please pay by (.+)\.\n/.exec(text)?.[1]
      ok(`email at ${w} px: the text is right`, subject === 'Invoice INV-0001 from Pine Row Gardens' && /^Hello Ada Fern,\n\nAttached is invoice INV-0001 for (US)?\$100\.00\. Please pay by [^\n]+\.\n\nThank you,\nPine Row Gardens$/.test(text), [subject, text])
      ok(`email at ${w} px: amount and due date are written as on the paper`, paper.includes(due) && paper.some((t) => text.includes('for ' + t + '.')), [due, paper])
      ok(`email at ${w} px: the link has the address, the subject and the text`, first.startsWith('mailto:ada@fern.example?subject=') && part(first, 'subject') === subject && part(first, 'body') === text.replace(/\n/g, '\r\n'), first)
      ok(`email at ${w} px: nothing sticks out`, (await m.js(wide)) <= 0, await m.js(wide))
      await type(m, '#mail input', 'New subject'); await type(m, '#mail textarea', 'Other words & more'); const next = await href()
      ok(`email at ${w} px: the link changes with the fields`, part(next, 'subject') === 'New subject' && part(next, 'body') === 'Other words & more', next)
      // by keyboard, from the button on
      await m.js(`[...document.querySelectorAll('#view .row button')].find(b=>b.textContent==='Write the email').focus()`); const seen = []
      for (let i = 0; i < 9 && seen.length < 4; i++) { await key(m, 'Tab', 9); const f = await m.js(`(()=>{const e=document.activeElement,r=e.getBoundingClientRect();return e.closest('#mail')&&[e.tagName,getComputedStyle(e).outlineStyle,r.top>=0&&r.bottom<=innerHeight]})()`); if (f) { seen.push(f); if (f[0] === 'A') { await sleep(150); await m.shot(`${S}/email-focus-${w}.jpg`) } } }
      ok(`email at ${w} px: keyboard focus is visible on the fields and both buttons`, seen.map((s) => s[0]).join() === 'INPUT,TEXTAREA,A,BUTTON' && seen.every((s) => s[1] === 'solid' && s[2]), JSON.stringify(seen))
      await m.js(`navigator.clipboard.writeText=async t=>{window.copied=t}`); await press(m, 'Copy the text'); await sleep(100)
      ok(`email at ${w} px: copy says Copied`, (await m.js('window.copied')) === 'Other words & more' && (await m.js(`!![...document.querySelectorAll('#mail button')].find(b=>b.textContent==='Copied')`)))
      await m.js(`navigator.clipboard.writeText=()=>Promise.reject(Error('no'))`); await m.until(`document.querySelector('#mail button').textContent==='Copy the text'`); await press(m, 'Copy the text'); await sleep(100)
      ok(`email at ${w} px: a refused copy selects the text`, await m.js(`(()=>{const t=document.querySelector('#mail textarea');return document.activeElement===t&&t.selectionStart===0&&t.selectionEnd===t.value.length})()`))
      const long = `!!document.querySelector('#mail .oops').offsetParent`, before = await m.js(long); await type(m, '#mail textarea', 'word '.repeat(500)); const cut = await href()
      ok(`email at ${w} px: a text too long for the link says so`, !before && (await m.js(long)) && cut === 'mailto:ada@fern.example?subject=New%20subject' && (await m.js(wide)) <= 0, [before, cut])
      await m.js(`document.querySelector('#view').scrollTop=1e6`); await sleep(150); await m.shot(`${S}/email-long-${w}.jpg`); await m.close()
    }
  })
  // Six lines, a tax, a discount and part paid, for the pictures; the other has sums over a million.
  const six = (rows) => rows.map(([text, qty, price]) => ({ text, qty, price, tax: true }))
  const shown = (language, o) => sheet(1, 'Willow Cafe\n4 Mill Lane\nWillow Bay', { language, from: 'Pine Row Gardens\n12 Pine Row, Willow Bay\nhello@example.com', date: '2026-09-28', due: '2026-10-28', paidOn: '', taxRate: '8.25%', discount: '10%', extra: '25', paid: '200', color: '#0f6b4f', ...o })
  const TEXTS = { es: ['Poda de seto', 'Plantas para la terraza', 'Macetas de barro', 'Cuidado del césped', 'Retirada de restos', 'Jardineras plantadas', 'Cheque o transferencia bancaria.', 'Gracias por su confianza.'], fr: ['Taille de haie', 'Plantes pour la terrasse', 'Pots en terre cuite', 'Entretien de la pelouse', 'Enlèvement des déchets', 'Jardinières plantées', 'Chèque ou virement bancaire.', 'Merci de votre confiance.'], de: ['Heckenschnitt, vorne und hinten', 'Pflanzen für die Terrasse', 'Terrakottatöpfe', 'Rasenpflege', 'Entsorgung der Gartenabfälle', 'Bepflanzte Blumenkästen', 'Scheck oder Überweisung.', 'Vielen Dank für Ihren Auftrag.'] }
  const usual = (language) => { const t = TEXTS[language]; return shown(language, { items: six([[t[0], '3', '45'], [t[1], '12', '8.50'], [t[2], '4', '32'], [t[3], '1.5', '65'], [t[4], '1', '40'], [t[5], '6', '58']]), pay: t[6], note: t[7] }) }
  const million = (language, o = {}) => ({ ...usual(language), items: six([[TEXTS[language][0], '1000', '1234.56'], [TEXTS[language][4], '2', '4999999.99']]), extra: '1234567.89', paid: '2500000', ...o })
  const paperShot = async (name, s) => {
    await part('picture of ' + name, [s], async () => {
      const z = await b.page(612, 792, { scale: 2, awake: true }); await z.open(at); await z.until(ready); await press(z, 'See the PDF'); await z.until(`document.querySelector('#view[open] svg')`)
      await z.js(`(()=>{const page=document.querySelector('#view .page');document.querySelector('#view').close();document.documentElement.style.overflow='hidden';Object.assign(page.style,{position:'fixed',left:0,top:0,width:'612px',margin:0,zIndex:99,background:'#fff',boxShadow:'none',borderRadius:0});document.body.append(page);return document.fonts.ready.then(()=>1)})()`); await sleep(500); await z.shot(`${S}/${name}.jpg`); await z.close(); ok('picture of ' + name, true)
    })
  }
  for (const l of ['es', 'fr', 'de']) await paperShot('paper-' + l, usual(l))
  await paperShot('paper-de-million', million('de'))
  // Does the sheet itself hold the long words and the large sums? Nothing sticks out, no word or number is cut, no two sit on each other.
  // (A number typed longer than its box scrolls inside it, in every language. Fields lie a few dots into the room around them on purpose.)
  // The wait is for the stamp to land.
  const cut = `(()=>{const bad=[],W=innerWidth,name=e=>e.id||e.className||e.tagName+' '+e.textContent.slice(0,20);if(document.documentElement.scrollWidth>W)bad.push('page '+document.documentElement.scrollWidth);const pr=document.querySelector('.paper').getBoundingClientRect();for(const e of document.querySelectorAll('.paper *, .looks *')){if(!e.offsetParent||e.closest('.gone,option'))continue;const r=e.getBoundingClientRect(),inside=e.closest('.paper')?pr:{left:0,right:W};if(r.right>inside.right+1||r.left<inside.left-3)bad.push('out '+name(e)+' '+Math.round(r.left)+'..'+Math.round(r.right));if(!e.firstElementChild&&!['SELECT','TEXTAREA'].includes(e.tagName)&&!e.matches('.qty,.price,.sum input[inputmode],[type=checkbox],[type=radio],[type=color],[type=date]')&&e.scrollWidth-e.clientWidth>1&&e.clientWidth)bad.push('cut '+name(e)+' '+(e.value??e.textContent).slice(0,30)+' '+e.scrollWidth+'/'+e.clientWidth)}for(const row of document.querySelectorAll('.sum, .head, .what, .dates, #lines li')){const k=[...row.children].filter(e=>e.offsetParent&&!e.matches('.x,.move,.tax,.oops'));for(const a of k)for(const c of k){if(a===c)continue;const x=a.getBoundingClientRect(),y=c.getBoundingClientRect();if(Math.min(x.right,y.right)-Math.max(x.left,y.left)>8&&Math.min(x.bottom,y.bottom)-Math.max(x.top,y.top)>1)bad.push('over '+name(a)+' '+name(c))}}return [...new Set(bad)].slice(0,8).join('; ')})()`
  for (const l of ['es', 'fr', 'de']) await part(`${l} on phones`, [million(l, { status: 'paid', got: '2500000', paidOn: '2026-09-30' })], async () => {
    for (const [w, kind] of [[375, 'invoice'], [320, 'invoice'], [320, 'estimate'], [320, 'receipt']]) {
      await p.js(`import('./db.mjs').then(db=>db.put(${JSON.stringify(million(l, { kind, status: kind === 'estimate' ? 'draft' : 'paid', got: kind === 'invoice' ? '20000000' : '', paidOn: '2026-09-30' }))}))`)
      const m = await b.page(w, 800, { touch: true, scale: 2, awake: true }); await m.open(at); await m.until(ready); await m.js('document.fonts.ready.then(()=>1)'); await sleep(1000)
      const bad = await m.js(cut); ok(`${l} ${kind} at ${w} px: nothing is cut off`, bad === '', bad); await m.close()
    }
  })
  for (const l of ['es', 'de']) await part(`pictures of the ${l} sheet`, [usual(l)], async () => {
    for (const [w, scale, touch] of [[1280, 1, false], [375, 2, true], [320, 2, true]]) {
      const m = await b.page(w, 900, { touch, scale, awake: true }); await m.open(at); await m.until(ready); await m.js('document.fonts.ready.then(()=>1)'); await m.size(w, await m.js('document.documentElement.scrollHeight')); await sleep(1000)
      if (w < 400) { const bad = await m.js(cut); ok(`${l} sheet with six lines at ${w} px: nothing is cut off`, bad === '', bad) }
      const tall = await m.js(`[...document.querySelectorAll('#lines output')].filter(o=>o.getBoundingClientRect().height>50).map(o=>o.textContent).join()`); ok(`${l} sheet at ${w} px: each line amount is on one line`, tall === '', tall)
      await m.shot(`${S}/sheet-${l}-${w}.jpg`); await m.close()
    }
  })
}
