// Opens the published app, cuts the internet, and uses it: EDGE=<edge.mjs> node checks/live.mjs [address]
import { pathToFileURL } from 'node:url'
const { edge, given, catchFiles } = await import(pathToFileURL(process.env.EDGE)), at = process.argv[2] ?? 'https://alithmdev.github.io/free-invoice/', b = await edge([])
const ok = (n, y, more = '') => { console.log((y ? 'ok   ' : 'FAIL ') + n + (y ? '' : ' ' + more)); if (!y) process.exitCode = 1 }
const type = async (p, sel, text) => { await p.js(`(()=>{const e=document.querySelector('${sel}');e.focus();e.select()})()`); await p.send('Input.insertText', { text }) }, press = (p, t) => p.js(`[...document.querySelectorAll('button')].find(b=>b.textContent==='${t}'&&b.offsetParent).click()`)
try {
  const p = await b.page(1200, 800, { awake: true }); await catchFiles(p); await p.open(at); await p.until(`navigator.serviceWorker.controller`, 30000); await p.open(at); await p.until(`document.body.classList.contains('ready')`); ok('opens', true)
  await p.send('Network.enable'); await p.send('Network.emulateNetworkConditions', { offline: true, latency: 0, downloadThroughput: 0, uploadThroughput: 0 })
  await type(p, '#to', 'Łukasz Żółć'); await type(p, '#lines .price', '19.99'); await new Promise((r) => setTimeout(r, 700)); await p.open(at); await p.until(`document.querySelector('.stub')`); ok('kept, and opens without internet', (await p.js(`document.querySelector('#o-total').textContent+navigator.onLine`)) === '$19.99false')
  await press(p, 'See the PDF'); await p.until(`document.querySelector('#view[open]')`); await press(p, 'Save PDF'); const f = await given(p, '.pdf'); ok('saves without internet', f.bytes.length > 5000, f.bytes.length); ok('no errors', !b.errors.length, b.errors.join(' | '))
} catch (e) { ok('ran to the end', false, e.message + ' ' + b.errors.join(' | ')) } finally { b.close() }
