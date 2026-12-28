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
}
