// Does an update keep what somebody wrote? Installs an old version for real, writes an invoice in the window, installs the new version over it and looks again.
// node checks/update.mjs <old setup.exe> <new setup.exe>. Windows only, made for GitHub's machines (.github/workflows/update.yml).
import fs from 'node:fs'; import path from 'node:path'; import { spawn, spawnSync } from 'node:child_process'
const say = (ok, t, more = '') => { console.log((ok ? 'ok   ' : 'FAIL ') + t, more); if (!ok) process.exitCode = 1 }, sleep = (ms) => new Promise((r) => setTimeout(r, ms))
if (!process.env.GITHUB_ACTIONS) { console.log('This installs the app. It only runs on GitHub.'); process.exit(1) }
const [was, now] = process.argv.slice(2).map((f) => path.resolve(f)), home = path.join(process.env.LOCALAPPDATA, 'Free Invoice'), exe = () => path.join(home, fs.readdirSync(home).find((f) => f.endsWith('.exe') && !/^uninstall/i.test(f)))
const shell = (c) => spawnSync('powershell', ['-NoProfile', '-Command', c], { encoding: 'utf8' }).stdout.trim()
const install = (f) => { const r = spawnSync(f, ['/S']); say(r.status === 0, 'installed ' + path.basename(f), shell(`(Get-Item '${exe()}').VersionInfo.ProductVersion`)) }
// The door into the window. GitHub's machine runs everything as administrator, and there WebView takes this setting only from the machine's own registry.
const port = 9301
shell(`New-Item -Force 'HKLM:\\Software\\Policies\\Microsoft\\Edge\\WebView2\\AdditionalBrowserArguments' | New-ItemProperty -Force -Name 'free-invoice.exe' -Value '--remote-debugging-port=${port} --remote-allow-origins=*' | Out-Null`)
/** Opens the installed app and gives its page to drive. */
async function open() {
  const app = spawn(exe()); let page, ended = false; app.on('exit', () => { ended = true })
  for (let i = 0; i < 120 && !page; i++) { await sleep(500); page = await fetch(`http://127.0.0.1:${port}/json`).then((r) => r.json()).then((l) => l.find((t) => t.type === 'page')).catch(() => null) }
  if (!page) { console.log('app ended:', ended, shell(`Get-CimInstance Win32_Process -Filter "Name='msedgewebview2.exe'" | Select-Object -First 1 -ExpandProperty CommandLine`)); throw Error('the window never answered') }
  const ws = new WebSocket(page.webSocketDebuggerUrl); await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = no }); let id = 0; const wait = new Map(), errors = []
  ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text); wait.get(m.id)?.(m); wait.delete(m.id) }
  const send = (method, params = {}) => new Promise((r) => { wait.set(++id, r); ws.send(JSON.stringify({ id, method, params })) }); await send('Runtime.enable')
  const js = async (expression) => { const { result: r } = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text); return r.result.value }
  const until = async (x, what) => { for (let i = 0; i < 150; i++) { if (await js(x).catch(() => false)) return; await sleep(200) } throw Error('waited too long for ' + what) }
  const shot = async (name) => { const r = await send('Page.captureScreenshot', { format: 'png' }); fs.mkdirSync('out', { recursive: true }); fs.writeFileSync(`out/${name}.png`, Buffer.from(r.result.data, 'base64')) }
  // Closed the way a person does it, with the cross of the window.
  const close = async () => { spawnSync('taskkill', ['/PID', String(app.pid)]); for (let i = 0; i < 100 && !ended; i++) await sleep(100); say(ended, 'the window closes without a question'); if (!ended) app.kill(); await sleep(1500) }
  await until(`document.body.classList.contains('ready')`, 'the app'); await js(`window.put=(s,v)=>{const e=document.querySelector(s);e.value=v;for(const t of ['input','change'])e.dispatchEvent(new Event(t,{bubbles:true}))};0`)
  return { js, until, shot, close, errors }
}
const LOOK = `JSON.stringify({ from: document.querySelector('#from').value, to: document.querySelector('#to').value, line: document.querySelector('#lines li textarea').value, no: document.querySelector('#no').value, total: document.querySelector('#o-total').textContent, book: [...document.querySelectorAll('.stub')].map((s) => s.textContent) })`
try {
  install(was); let a = await open()
  await a.js(`put('#from','Pine Row Gardens\\n12 Pine Row, Willow Bay');put('#to','Café Żółć');put('#lines li textarea','Hedge trimming');put('#lines li .qty','3');put('#lines li .price','45');0`); await sleep(2500)
  const before = await a.js(LOOK); await a.shot('before'); say(/135/.test(before) && JSON.parse(before).book.length === 1, 'an invoice is written in the old version', before); say(!a.errors.length, 'no errors', a.errors.join(' ')); await a.close()
  install(now); a = await open(); await a.until(`document.querySelectorAll('.stub').length===1`, 'the invoice in the book')
  const after = await a.js(LOOK); await a.shot('after'); say(after === before, 'after the update it is all there', after)
  await a.js(`put('#lines li .qty','4');0`); await sleep(2500); await a.close(); a = await open(); await a.until(`/180/.test(document.querySelector('#o-total').textContent)`, 'the change'); say(true, 'a change in the new version is kept too')
  if (await a.js(`!!document.querySelector('#language')`)) { await a.js(`put('#language','es');0`); await a.until(`/Factura/.test(document.querySelector('#pad h2').textContent)`, 'the Spanish paper'); await a.shot('spanish'); say(true, 'the old invoice can be printed in Spanish') }
  say(!a.errors.length, 'no errors', a.errors.join(' ')); await a.close()
  // The other way: the setup window offers to take the old version off first.
  const gone = exe(); spawnSync(path.join(home, 'uninstall.exe'), ['/S']); for (let i = 0; i < 200 && fs.existsSync(gone); i++) await sleep(100); say(!fs.existsSync(gone), 'taken off'); await sleep(1500)
  install(now); a = await open(); await a.until(`document.querySelectorAll('.stub').length===1&&/180/.test(document.querySelector('#o-total').textContent)`, 'the invoice after taking the app off first'); say(true, 'taken off and installed again, the invoice is there'); await a.close()
} catch (e) { say(false, e.message) }
process.exit()
