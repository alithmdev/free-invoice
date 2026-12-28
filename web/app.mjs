import W, { paper as P } from './words.mjs'
import * as B from './book.mjs'
import * as db from './db.mjs'
import { count, show, coins } from './money.mjs'
import { setPages, svg, fileName, longDate, localeOf, pdfInfo } from './sheet.mjs'
import { toPdf } from './pdf.mjs'
import { email, mailto } from './email.mjs'
import { openFont } from './sfnt.mjs'
import { give, forComputer, unsaved } from './give.mjs'

const $ = (id) => document.getElementById(id), LANG = navigator.language?.startsWith('en') ? navigator.language : 'en-US', LETTER = /-(US|CA|MX|PH|CO|CL)$/.test(navigator.language ?? '')
function el(tag, set = {}, ...kids) { const e = document.createElement(tag); for (const [k, v] of Object.entries(set)) if (v === undefined || v === null || v === false) continue; else if (k in e && k !== 'list') e[k] = v; else e.setAttribute(k, v === true ? '' : v); e.append(...kids.filter((k) => k || k === 0)); return e }
const button = (text, onclick, set = {}) => el('button', { type: 'button', textContent: text, onclick, ...set })
const CURRENCIES = [...new Set(['USD', 'EUR', 'GBP', 'CAD', 'AUD', 'MXN', 'BRL', 'INR', ...(Intl.supportedValuesOf?.('currency') ?? [])])], nameOf = new Intl.DisplayNames([LANG], { type: 'currency' })
const COLORS = ['#27318b', '#1c2030', '#a3242e', '#0f6b4f', '#8a4b08', '#6a2c86', '#0b6a8f']
let docs = [], doc = null, find = '', stored = true, timer = 0, again = 0, hush = 0, install = null, saving = Promise.resolve(), day = B.today()
// Sheets not stored yet, those whose last save failed, the time of the stored version each one started from, and sheets whose number nobody typed.
const pending = new Set, failed = new Set, seen = new Map, auto = new Set, flying = new Set
// What a window that closed could not store any more, one entry for each sheet and window.
const LEFT = 'free-invoice-left ', TAB = LEFT + Math.random().toString(36).slice(2) + ' '
const tell = 'BroadcastChannel' in window ? new BroadcastChannel('free-invoice') : null

function say(text, { bad = false, act = null } = {}) { const s = $('said'); s.replaceChildren(...[text && el('span', { textContent: text }), act && button(act[0], () => { say(''); act[1]() })].filter(Boolean)); s.className = text ? (bad ? 'on bad' : 'on') : ''; clearTimeout(hush); if (text) hush = setTimeout(() => say(''), bad || act ? 12000 : 5000) }
const money = (v) => show(v, doc.currency, localeOf(doc, LANG)), days = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5)

// ---- keeping
// One way in and out of the browser's storage, for one window or several. `docs` is what is stored, plus what this window has not stored yet (`pending`).
// Saving, deleting, bringing back and reading again wait their turn in one queue, and every write looks at what is stored in its own transaction.
const isNew = (d) => !docs.some((x) => x.id === d.id)
function changed(now = false, d = doc) { if (isNew(d)) docs.push(d); d.edited = Date.now() + Math.random() / 2; pending.add(d); clearTimeout(timer); if (now) keep(); else timer = setTimeout(keep, 300); drawBook(); drawActs() }
const queue = (f) => (saving = saving.then(f).catch((e) => console.error(e)))
function keep() { clearTimeout(timer); for (const d of pending) queue(() => store(d)); return saving }
async function store(d) {
  if (!pending.delete(d)) return
  const was = structuredClone(d); flying.add(d)
  let got
  try { got = await db.change((all) => { const r = B.place(all, was, seen.get(was.id), auto.has(was.id)); return { ...r, put: [r.doc] } }) } catch (e) { // it stays pending and is tried again
    flying.delete(d); pending.add(d); failed.add(d); clearTimeout(again); again = setTimeout(keep, 15000); guard()
    return say(`${W.notSaved([...failed].map((x) => x.no || W.noName).join(', '))} ${e?.name === 'QuotaExceededError' ? W.full : W.noStore}`, { bad: true })
  }
  for (const k of ['id', 'no', 'status', 'paid', 'got']) if (got.doc[k] !== was[k]) d[k] = got.doc[k]
  flying.delete(d); failed.delete(d); guard(); forget(TAB + was.id); auto.delete(was.id); seen.set(d.id, got.doc.edited); tell?.postMessage(d.id); if (stored === true) { stored = 'asked'; navigator.storage?.persist?.().catch(() => {}) }
  await reload()
  const why = got.why ? W[got.why] : got.doc.no !== was.no ? W.renumbered(was.no, got.doc.no) : ''
  if (why) { if (d === doc) freshen(); say(why, { bad: true }) }
}
/** Closing asks first only while a sheet could not be saved. The installed app is told, because it asks by itself. */
const guard = () => unsaved(failed.size > 0)
addEventListener('beforeunload', (e) => { if (failed.size) { e.preventDefault(); e.returnValue = true } })
const forget = (key) => { try { localStorage.removeItem(key) } catch {} }
/** A closing window has no time to read and then write. What is not stored yet is put down in one step here, and saved by another window or at the next start. */
function leave() {
  for (const d of new Set([...flying, ...pending])) try { localStorage.setItem(TAB + d.id, JSON.stringify([d, seen.get(d.id), auto.has(d.id)])) } catch (e) { console.warn(e) }
  keep()
}
/** Saves what was put down, the usual way: each version once, and beside a newer one instead of over it. */
const pickUp = () => queue(async () => {
  let keys; try { keys = Object.keys(localStorage).filter((k) => k.startsWith(LEFT)) } catch { return }
  for (const key of keys) {
    let d, was, own; try { [d, was, own] = JSON.parse(localStorage.getItem(key)) } catch { continue } // another window has taken it
    try { await db.change((all) => ({ put: all.some((x) => x.edited === d.edited) ? [] : [B.place(all, d, was ?? undefined, own).doc] })); forget(key); tell?.postMessage(d.id) } catch (e) { console.warn(e); if (isNew(d)) { docs.push(d); pending.add(d); failed.add(d); guard() } }
  }
  if (keys.length) await reload()
})
addEventListener('storage', (e) => { if (e.newValue && e.key?.startsWith(LEFT)) pickUp() })
/** What is stored now, together with what this window has not stored yet. */
function take(all) {
  const mine = new Map(docs.map((d) => [d.id, d]))
  docs = all.map((d) => { const m = mine.get(d.id); if (m && (pending.has(m) || m.edited === d.edited)) return m; seen.set(d.id, d.edited); return B.settled(d) })
  for (const d of pending) if (!docs.includes(d)) docs.push(d)
}
async function reload() {
  const had = !!doc && !isNew(doc), all = await db.all()
  take(all); if (!doc) return
  const now = docs.find((d) => d.id === doc.id)
  if (now && now !== doc) { doc = now; drawPad(); say(W.other) }
  else if (!now && had) { latest(); say(W.gone, { bad: true }) } // deleted in another window: it leaves this one too
  else if (!now && auto.has(doc.id) && all.some((d) => d.no.trim() === doc.no.trim())) { const was = doc.no; doc.no = B.nextNo(all, doc.kind); freshen(); say(W.renumbered(was, doc.no), { bad: true }) }
  drawBook()
}
/** The whole book for a copy or a list: what is stored now, with what this window could not store yet on top. Never only what it remembers. */
async function whole() {
  await keep()
  let all = stored === false ? [] : (await db.all()).map(B.settled)
  for (const d of pending) { const w = B.place(all, d, seen.get(d.id), auto.has(d.id)).doc; all = [...all.filter((x) => x.id !== w.id), w] }
  return all
}
/** Puts a number or a state that changed by itself into the open sheet, without taking the cursor away. */
function freshen() { $('no').value = doc.no; if ($('paid')) $('paid').value = doc[paidAt()]; sums(); twice(); drawActs(); drawBook() }
/** Late and "due in" go by the date, also when the app stays open overnight. */
function newDay() { if (day !== B.today()) { day = B.today(); drawBook() } }
setInterval(newDay, 60000)
addEventListener('pagehide', leave); document.addEventListener('visibilitychange', () => { if (document.hidden) keep(); else newDay() })
tell?.addEventListener('message', () => queue(reload))

// ---- the book on the left
function drawBook() {
  const now = B.today(), q = find.trim().toLowerCase(), sorted = [...docs].sort((a, b) => b.made - a.made), hits = sorted.filter((d) => !q || (d.no + ' ' + d.to + ' ' + d.items.map((i) => i.text).join(' ')).toLowerCase().includes(q)), owe = Object.entries(B.owed(docs)).map(([c, v]) => show(v, c, LANG))
  $('show').textContent = document.body.classList.contains('open') ? W.back : W.book
  if (!$('stubs')) $('book').append(
    el('p', { id: 'owed' }), el('div', { className: 'new' }, button(W.make.invoice, () => start('invoice'), { className: 'main' }), button(W.kinds.estimate, () => start('estimate'), { ariaLabel: W.make.estimate }), button(W.kinds.receipt, () => start('receipt'), { ariaLabel: W.make.receipt })),
    el('input', { id: 'find', type: 'search', placeholder: W.find, ariaLabel: W.find, oninput: (e) => { find = e.target.value; drawBook() } }), el('ol', { id: 'stubs' }), button(W.totals.title, openTotals, { id: 'add-up', className: 'link' }), button(W.keep.title, openKeep, { id: 'safe', className: 'link' }), forComputer ? el('a', { id: 'get', className: 'link', href: 'https://alithm.dev/apps/#invoice', textContent: W.get }) : '')
  $('owed').textContent = docs.length ? (owe.length ? W.owed(owe) : W.even) : W.empty; $('find').hidden = docs.length < 6 && !find; $('safe').hidden = $('add-up').hidden = !docs.length
  $('stubs').replaceChildren(...hits.map((d) => {
    const st = B.state(d, now), c = count(d), open = d.kind === 'invoice' && (st === 'sent' || st === 'late'), left = open ? c.due : c.total, note = st === 'late' ? W.lateBy(days(d.due, now)) : open && c.due <= 0 ? W.nothingDue : open && d.due ? W.dueIn(days(now, d.due)) : d.kind === 'receipt' ? W.kinds.receipt : st === 'paid' ? W.states.paid : (d.kind === 'estimate' ? W.kinds.estimate + ', ' : '') + (st === 'sent' && d.kind === 'estimate' ? W.states.sent.toLowerCase() : d.kind === 'estimate' ? W.states.draft.toLowerCase() : W.states[st])
    return el('li', {}, el('button', { type: 'button', className: 'stub ' + st, 'aria-current': d.id === doc?.id ? 'true' : null, onclick: () => { document.body.classList.remove('open'); openDoc(d) } }, el('b', { textContent: d.to.trim().split('\n')[0] || W.noName }), el('span', { className: 'much', textContent: show(left, d.currency, LANG) }), el('span', { className: 'no', textContent: d.no }), el('span', { className: 'when', textContent: note })))
  }), ...(q && !hits.length ? [el('li', { className: 'none', textContent: W.nothing })] : []))
  $('show').setAttribute('aria-expanded', document.body.classList.contains('open'))
  if (doc && $('twice')) twice() // another window may just have taken the number
  if ($('totals').open) drawTotals()
}
$('show').onclick = () => { document.body.classList.toggle('open'); drawBook(); scrollTo(0, 0) }

function openDoc(d) { keep(); doc = d; drawPad(); drawActs(); drawBook(); scrollTo(0, 0) }
const latest = () => { const d = [...docs].sort((a, b) => b.made - a.made)[0]; if (d) openDoc(d); else start('invoice') }
function start(kind) { const d = B.fresh(docs, kind, docs.length ? {} : { paper: LETTER ? 'letter' : 'a4', currency: guess() }); auto.add(d.id); if (kind === 'receipt') Object.assign(d, { status: 'paid', paidOn: d.date }); document.body.classList.remove('open'); openDoc(d); $('pad').querySelector(d.from ? '#to' : '#from')?.focus({ preventScroll: true }) }
function guess() { const r = (navigator.language ?? '').split('-').at(-1); return { US: 'USD', GB: 'GBP', CA: 'CAD', AU: 'AUD', NZ: 'NZD', IN: 'INR', MX: 'MXN', BR: 'BRL', DE: 'EUR', FR: 'EUR', ES: 'EUR', IT: 'EUR', NL: 'EUR', IE: 'EUR', AT: 'EUR', BE: 'EUR', PT: 'EUR', ZA: 'ZAR', PH: 'PHP', SG: 'SGD', CH: 'CHF', PL: 'PLN', SE: 'SEK' }[r] ?? 'USD' }

// ---- the row above the sheet
function drawActs() {
  const st = shown(doc), isIn = !isNew(doc)
  const choose = doc.kind === 'receipt' ? null : el('div', { className: 'steps', role: 'group', ariaLabel: W.states[st] }, ...(doc.kind === 'invoice' ? B.STATES : ['draft', 'sent']).map((s) => button(W.states[s], () => turn(s), { className: s, ariaPressed: String(s === st) })))
  $('acts').replaceChildren(...[choose, button(W.see, openView, { className: 'main', id: 'see' })].filter(Boolean))
  const more = $('more'); if (more) more.replaceChildren(...[doc.kind === 'estimate' && button(W.turn, () => copy('invoice')), doc.kind === 'invoice' && st === 'paid' && button(W.receipt, () => copy('receipt')), isIn && button(W.copy, () => copy(doc.kind)), isIn && button(W.remove, removeDoc)].filter(Boolean))
}
const shown = (d) => { const s = B.state(d); return s === 'late' ? 'sent' : s } // the copy of the pad it is on
const paidAt = () => (doc.kind === 'invoice' && doc.status === 'paid' ? 'got' : 'paid') // where "Already paid" is kept
/** Tears the top sheet off: the next copy of the pad lies under it. */
function turn(s) {
  const was = shown(doc); if (s === was) return; const forward = B.STATES.indexOf(s) > B.STATES.indexOf(was), old = $('pad').querySelector('.paper')?.cloneNode(true)
  B.mark(doc, s); doc.paidOn = s === 'paid' ? B.today() : ''; if ($('paid')) $('paid').value = doc[paidAt()]; changed(true); sums()
  if (old && forward && !matchMedia('(prefers-reduced-motion: reduce)').matches) { old.inert = true; old.classList.add('gone'); old.querySelectorAll('textarea,input').forEach((e, i) => { e.value = $('pad').querySelectorAll('.paper textarea,.paper input')[i]?.value ?? '' }); $('pad').querySelector('.stack').append(old); const end = () => old.remove(); old.addEventListener('animationend', end); setTimeout(end, 900) }
}
function copy(kind) { const d = B.again(docs, doc, kind); auto.add(d.id); if (kind === 'receipt') Object.assign(d, { status: 'paid', paidOn: doc.paidOn || d.date }); keep(); doc = d; changed(true); openDoc(d) }
function removeDoc() {
  const d = doc; clearTimeout(timer)
  let typed = pending.delete(d), broke = failed.delete(d); guard(); forget(TAB + d.id); docs = docs.filter((x) => x.id !== d.id); latest()
  say(W.removed(d.no), { act: [W.undo, () => queue(() => restore(d))] })
  queue(async () => {
    typed = pending.delete(d) || typed; broke = failed.delete(d) || broke; guard() // a save that was still on its way
    let why = null
    try { if (seen.has(d.id) && !(await db.drop(d.id, seen.get(d.id)))) why = W.notRemoved } catch { why = W.notDeleted }
    if (!why) { seen.delete(d.id); auto.delete(d.id); tell?.postMessage(d.id); return reload() }
    if (isNew(d)) docs.push(d)
    if (typed) pending.add(d)
    if (broke) { failed.add(d); guard() }
    openDoc(d); if (why === W.notRemoved) await reload()
    say(why(d.no), { bad: true })
  })
}
/** Undo. If the sheet is here again already, perhaps changed since, that one stays as it is. */
function restore(d) {
  const back = docs.find((x) => x.id === d.id)
  if (back) return openDoc(back)
  changed(true, d); openDoc(d) // a new time: this is a version of its own
}

// ---- the sheet
const area = (key, label, set = {}) => el('textarea', { id: key, value: doc[key], placeholder: label, ariaLabel: label, rows: 1, maxLength: B.MOST.text, oninput: (e) => { doc[key] = e.target.value; grow(e.target); changed() }, ...set })
const field = (key, label, set = {}) => el('input', { id: key, value: doc[key], ariaLabel: label, placeholder: label, autocomplete: 'off', oninput: (e) => { if (key === 'date' && doc.kind === 'receipt' && doc.paidOn === doc.date) doc.paidOn = e.target.value; doc[key] = e.target.value; sums(); changed() }, ...set })
const grow = (t) => { if (CSS.supports('field-sizing', 'content')) return; t.style.height = 'auto'; t.style.height = t.scrollHeight + 'px' }
const number = { inputMode: 'decimal', maxLength: B.MOST.short }
const full = () => doc.items.length >= B.MOST.lines && (say(W.manyLines, { bad: true }), true)
function drawPad() {
  const known = B.people(docs).filter((p) => p !== doc.to.trim()).slice(0, 60), lang = B.langOf(doc), words = P[lang], W2 = words[doc.kind]
  // Words that are printed on the paper say their language, for a screen reader.
  const printed = (tag, text, set = {}) => el(tag, { textContent: text, lang, ...set })
  const name = (key, hint) => field(key, hint, { value: B.named(doc, key), oninput: (e) => { doc[key] = e.target.value; doc[key === 'taxName' ? 'ownTax' : 'ownExtra'] = true; sums(); changed() } })
  const paper = el('section', { className: 'paper', ariaLabel: W.kinds[doc.kind] },
    el('div', { className: 'top' },
      el('div', { className: 'mine' }, el('div', { className: 'logo' }, doc.logo ? el('img', { src: doc.logo, alt: '' }) : null, button(doc.logo ? W.noLogo : W.logo, () => { const d = doc; if (d.logo) { d.logo = null; changed(); drawPad() } else pick('image/*', (f) => takeLogo(f, d)) }, { className: 'link' })), area('from', W.from)),
      el('div', { className: 'what' }, printed('h2', W2.title), field('no', W.no, { className: 'serial', maxLength: B.MOST.short, oninput: (e) => { doc.no = e.target.value; auto.delete(doc.id); twice(); changed() } }), el('p', { id: 'twice', className: 'oops', role: 'alert' }))),
    el('div', { className: 'who' },
      el('div', {}, printed('label', W2.to, { htmlFor: 'to' }), known.length ? el('select', { id: 'known', ariaLabel: W.known, onchange: (e) => { if (!e.target.value) return; doc.to = known[+e.target.value]; $('to').value = doc.to; grow($('to')); e.target.value = ''; changed() } }, el('option', { value: '', textContent: W.known }), ...known.map((p, i) => el('option', { value: i, textContent: p.split('\n')[0] }))) : null, area('to', W.to)),
      el('div', { className: 'dates' }, printed('label', W2.date, { htmlFor: 'date' }), field('date', W2.date, { type: 'date', lang }), ...(W2.due ? [printed('label', W2.due, { htmlFor: 'due' }), field('due', W2.due, { type: 'date', lang })] : []))),
    el('div', { className: 'head', ariaHidden: 'true', lang }, ...['item', 'qty', 'price', 'amount'].map((k) => el('span', { textContent: words[k] }))),
    el('ol', { id: 'lines' }), el('div', { className: 'under' }, button(W.add, () => { if (full()) return; doc.items.push(B.line()); lines(); $('lines').lastChild.querySelector('textarea').focus(); changed() }, { id: 'add' }), el('div', { id: 'again' })),
    el('div', { className: 'settle' }, el('span', { className: 'stamp', ariaHidden: 'true', lang }), el('div', { className: 'sums' },
      row(printed('span', words.sub), el('output', { id: 'o-sum' })),
      row(printed('label', words.discount, { htmlFor: 'discount' }), field('discount', W.discountHint, { ariaLabel: words.discount, lang, maxLength: B.MOST.short }), el('output', { id: 'o-cut' })),
      row(name('extraName', W.extra), field('extra', W.zero, { ariaLabel: W.extraSum, ...number }), el('output', { id: 'o-extra' })),
      row(name('taxName', W.tax), field('taxRate', W.rateHint, { ariaLabel: W.rate, ...number, onchange: (e) => { if (/\d\s*$/.test(doc.taxRate)) { doc.taxRate = e.target.value = doc.taxRate.trim() + '%'; changed() } } }), el('output', { id: 'o-tax' })),
      row(printed('b', W2.total), el('output', { id: 'o-total' })),
      ...(doc.kind === 'invoice' ? [row(printed('label', words.paid, { htmlFor: 'paid' }), field('paid', W.zero, { ariaLabel: words.paid, lang, ...number, value: doc[paidAt()], oninput: (e) => { const k = paidAt(); doc[k] = e.target.value || (k === 'got' ? '0' : ''); sums(); changed() } }), el('output', { id: 'o-paid' })), row(printed('b', words.due), el('output', { id: 'o-due' }))] : []))),
    el('div', { className: 'foot' }, doc.kind === 'invoice' ? area('pay', W.pay) : null, area('note', W.note)))
  const looks = el('div', { className: 'looks' },
    el('fieldset', {}, el('legend', { textContent: W.color }), ...COLORS.map((c) => { const i = el('input', { type: 'radio', name: 'color', value: c, checked: c === doc.color, ariaLabel: c, onchange: () => { doc.color = c; dress(); changed() } }); i.style.setProperty('--c', c); return i }), el('input', { type: 'color', value: doc.color, ariaLabel: W.color, oninput: (e) => { doc.color = e.target.value; dress(); changed() } })),
    el('label', {}, W.currency, el('select', { id: 'currency', onchange: (e) => { doc.currency = e.target.value; sums(); changed() } }, ...CURRENCIES.map((c) => el('option', { value: c, textContent: `${c}, ${nameOf.of(c)}`, selected: c === doc.currency })))),
    el('label', {}, W.language, el('select', { id: 'language', onchange: (e) => { doc.language = e.target.value; changed(); drawPad(); $('language').focus({ preventScroll: true }) } }, ...Object.entries(P).map(([k, v]) => el('option', { value: k, lang: k, textContent: v.name, selected: k === lang })))),
    el('label', {}, W.paper, el('select', { id: 'paper', onchange: (e) => { doc.paper = e.target.value; changed() } }, ...['letter', 'a4'].map((p) => el('option', { value: p, textContent: W[p], selected: p === doc.paper })))), el('div', { id: 'more' }))
  $('pad').replaceChildren(el('div', { className: 'stack' }, el('i', { className: 'under-2' }), el('i', { className: 'under-1' }), paper), looks); lines(); dress(); twice(); drawActs(); $('pad').querySelectorAll('textarea').forEach(grow)
}
const row = (...k) => el('div', { className: 'sum' }, ...k)
const twice = () => { $('twice').textContent = doc.no.trim() && docs.some((d) => d.id !== doc.id && d.kind === doc.kind && d.no.trim() === doc.no.trim()) ? W.taken(doc.no.trim()) : '' }
function dress() { const p = $('pad'); p.className = B.state(doc) === 'late' ? 'sent' : B.state(doc); p.style.setProperty('--ink', doc.color); const s = p.querySelector('.paper:not(.gone) .stamp'); const w = P[B.langOf(doc)]; s.replaceChildren(w[doc.kind].stamp ?? w.stamp, doc.paidOn ? el('small', { textContent: longDate(doc.paidOn, localeOf(doc, LANG)) }) : '') }
/** One place up or down. The cursor stays on the button of the moved line, or on the other one at the end of the list. */
function move(k, by) {
  const [it] = doc.items.splice(k, 1); doc.items.splice(k + by, 0, it); lines(); changed()
  const [up, down] = $('lines').children[k + by].querySelectorAll('.move button'), same = by < 0 ? up : down
  ;(same.disabled ? (by < 0 ? down : up) : same).focus()
}
function lines() {
  $('lines').replaceChildren(...doc.items.map((it, k) => el('li', {},
    el('textarea', { value: it.text, rows: 1, maxLength: B.MOST.text, placeholder: W.text, ariaLabel: `${W.text} ${k + 1}`, oninput: (e) => { it.text = e.target.value; grow(e.target); changed() } }),
    el('input', { className: 'qty', value: it.qty, ariaLabel: `${W.qty} ${k + 1}`, placeholder: '1', ...number, oninput: (e) => { it.qty = e.target.value; sums(); changed() } }),
    el('input', { className: 'price', value: it.price, ariaLabel: `${W.price} ${k + 1}`, placeholder: '0.00', ...number, oninput: (e) => { it.price = e.target.value; sums(); changed() }, onkeydown: (e) => { if (e.key === 'Enter') { e.preventDefault(); if (k === doc.items.length - 1) $('add').click(); else $('lines').children[k + 1].querySelector('textarea').focus() } } }),
    el('output', { ariaLabel: `${W.amount} ${k + 1}` }), el('label', { className: 'tax' }, el('input', { type: 'checkbox', checked: it.tax, onchange: (e) => { it.tax = e.target.checked; sums(); changed() } }), W.taxed),
    button('', () => { doc.items.splice(k, 1); if (!doc.items.length) doc.items.push(B.line()); lines(); $('lines').children[Math.min(k, doc.items.length - 1)].querySelector('textarea').focus(); changed() }, { className: 'x', ariaLabel: `${W.drop} ${k + 1}`, title: W.drop }),
    doc.items.length > 1 ? el('div', { className: 'move' }, ...[[-1, W.up, 'up', !k], [1, W.down, 'down', k === doc.items.length - 1]].map(([by, label, way, disabled]) => button('', () => move(k, by), { className: way, disabled, ariaLabel: `${label} ${k + 1}`, title: label }))) : null)))
  const used = new Set(doc.items.map((i) => i.text.trim())), again = [...B.things(docs)].filter(([t]) => !used.has(t)).slice(0, 5)
  $('again').replaceChildren(...(again.length ? [el('span', { textContent: W.again }), ...again.map(([t, price]) => button(t.split('\n')[0].slice(0, 40), () => { if (full()) return; const last = doc.items.at(-1), it = { ...B.line(), text: t, price }; if (!last.text.trim() && !last.price.trim()) Object.assign(last, { text: t, price }); else doc.items.push(it); lines(); changed() }))] : []))
  $('lines').querySelectorAll('textarea').forEach(grow); sums()
}
function sums() {
  const c = count(doc), put = (id, v, on = true, typed) => { const o = $(id); if (o) o.textContent = c.odd.includes(typed) ? W.bad : on ? money(v) : '' }
  ;[...$('lines').children].forEach((li, k) => { const r = c.rows[k]; li.querySelector('output').textContent = r.bad ? W.bad : money(r.sum); li.classList.toggle('wrong', r.bad) })
  put('o-sum', c.sum); put('o-cut', -c.cut, c.cut, 'discount'); put('o-extra', c.extra, c.extra, 'extra'); put('o-tax', c.tax, c.tax, 'taxRate'); put('o-total', c.total); put('o-paid', -c.paid, c.paid, 'paid'); put('o-due', c.due); $('pad').querySelector('.paper').classList.toggle('taxes', !!c.tax || doc.items.some((i) => !i.tax)); dress()
}
function pick(accept, then, many = false) { const f = $('file'); f.accept = accept; f.multiple = many; f.value = ''; f.onchange = () => f.files[0] && then(f.files[0]); f.click() }
/** A picture on white, no more than 900 dots wide or high. The PDF can hold JPEG only. */
function onWhite(pic, w, h) { const k = Math.min(1, 900 / Math.max(w, h)), c = el('canvas', { width: Math.max(1, Math.round(w * k)), height: Math.max(1, Math.round(h * k)) }), x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.imageSmoothingQuality = 'high'; x.drawImage(pic, 0, 0, c.width, c.height); return c }
async function takeLogo(file, d) {
  try {
    const b = await createImageBitmap(file); if (d !== doc && !docs.includes(d)) return // that sheet is gone
    d.logo = onWhite(b, b.width, b.height).toDataURL('image/jpeg', .9); changed(false, d); if (d === doc) drawPad()
  } catch { say(W.badLogo, { bad: true }) }
}

// ---- the PDF
const fonts = {}, font = (n) => fetch(`fonts/${n}.ttf`).then((r) => { if (!r.ok) throw Error(n); return r.arrayBuffer() }).then((b) => { fonts[n] = openFont(new Uint8Array(b), n) })
async function make(d) {
  await Promise.all(['sans', 'sans-b'].filter((n) => !fonts[n]).map(font)); let logo = null
  if (d.logo) try { // a picture from an opened book may be a PNG, or broken
    const i = new Image(); i.src = d.logo; await i.decode(); let url = d.logo, w = i.naturalWidth, h = i.naturalHeight
    if (!url.startsWith('data:image/jpeg')) { const c = onWhite(i, w, h); url = c.toDataURL('image/jpeg', .9); w = c.width; h = c.height }
    logo = { w, h, url, bytes: Uint8Array.from(atob(url.split(',')[1]), (c) => c.charCodeAt(0)) }
  } catch (e) { console.warn(e) }
  let s = setPages(d, fonts, { lang: LANG, logo }); for (let i = 0; s.want.length && i < 4; i++) { await Promise.all(s.want.map(font)); s = setPages(d, fonts, { lang: LANG, logo }) }
  return { s, bytes: await toPdf(s, fonts, pdfInfo(d)) }
}
/** The email for the sheet, to read and change. A web page can't attach a file, so the person adds the PDF. */
function mailPart(d) {
  const M = W.mail, m = email(d, LANG), lang = B.langOf(d), link = () => { const l = mailto(m.to, subject.value, text.value); open.href = l.href; long.hidden = !l.long }
  const subject = el('input', { value: m.subject, lang, autocomplete: 'off', oninput: link }), text = el('textarea', { value: m.text, lang, rows: 8, oninput: link })
  const open = el('a', { className: 'main', textContent: M.open }), long = el('p', { className: 'oops', role: 'alert', textContent: M.long })
  const copy = button(M.copy, async () => { try { await navigator.clipboard.writeText(text.value); copy.textContent = M.copied; setTimeout(() => { copy.textContent = M.copy }, 2000) } catch { text.focus(); text.select() } })
  link()
  return el('div', { id: 'mail', hidden: true }, el('p', { textContent: M.how }), el('label', {}, M.subject, subject), el('label', {}, M.text, text), long, el('div', { className: 'row' }, open, copy))
}
async function openView() {
  const d = doc; await keep() // the number is final once it is stored
  const snap = structuredClone(d); let r; try { r = await make(snap) } catch (e) { console.error(e); return say(W.failed, { bad: true }) }
  const name = fileName(snap) + '.pdf', file = new File([r.bytes], name, { type: 'application/pdf' }), v = $('view'), can = navigator.canShare?.({ files: [file] }), drawn = () => r.s.pages.map((_, i) => el('div', { className: 'page', innerHTML: svg(r.s, i, W.page(snap.no, i + 1, r.s.pages.length)) }))
  const mark = snap.kind !== 'receipt' && snap.status === 'draft' ? button(W.sent, (e) => { if (doc !== d) { if (!docs.includes(d)) return; openDoc(d) } turn('sent'); e.target.replaceWith(el('span', { className: 'ok', textContent: W.marked })) }) : null
  const mail = mailPart(snap), write = button(W.mail.write, () => { mail.hidden = !mail.hidden; write.ariaExpanded = String(!mail.hidden) }, { ariaExpanded: 'false', 'aria-controls': 'mail' })
  v.replaceChildren(el('div', { className: 'row' }, button(W.save, async () => { try { const got = await give(file, name); if (got) say(W.saved(got)) } catch (e) { console.error(e); say(W.failed, { bad: true }) } }, { className: 'main', id: 'save' }), can && button(W.share, () => navigator.share({ files: [file], title: name }).catch(() => {})), button(W.print, () => { $('print').replaceChildren(...drawn()); $('print').className = snap.paper; print() }), write, mark, button(W.close, () => v.close(), { className: 'end' })), mail, r.s.lost.length ? el('p', { className: 'oops', role: 'alert', textContent: W.lost(r.s.lost.slice(0, 12)) }) : '', el('div', { className: 'pages', tabIndex: 0 }, ...drawn()))
  v.showModal(); $('save').focus()
}

// ---- what was billed and paid
let year = null
/** One table for each currency: the year, its months, and the receipts apart. */
function table(y, b) {
  const T = W.totals, keys = ['billed', 'tax', 'total', 'paid', 'owed']
  const tr = (name, v, className) => el('tr', { className, role: 'row' }, el('th', { scope: 'row', role: 'rowheader', textContent: name }), ...keys.map((k) => el('td', { role: 'cell', 'data-label': T[k], textContent: k === 'owed' && className === 'receipts' ? '' : show(v[k], b.currency, LANG) })))
  return el('table', { role: 'table' }, el('caption', { textContent: `${b.currency}, ${nameOf.of(b.currency)}` }),
    el('thead', { role: 'rowgroup' }, el('tr', { role: 'row' }, ...[T.month, ...keys.map((k) => T[k])].map((t) => el('th', { scope: 'col', role: 'columnheader', textContent: t })))),
    el('tbody', { role: 'rowgroup' }, tr(y.year || T.noDate, b.all, 'whole'), ...b.months.map(([m, v]) => tr(B.monthName(m, LANG), v)), b.receipts ? tr(T.receipts, b.receipts, 'receipts') : ''))
}
/** The tables and what they count, for the screen and for paper. */
function sheetOf(y) {
  const T = W.totals, apart = y.books.some((b) => b.receipts), over = y.books.some((b) => b.all.total - b.all.paid !== b.all.owed)
  return el('div', { className: 'tally' }, ...y.books.map((b) => table(y, b)), el('p', { textContent: T.counts }), apart ? el('p', { textContent: T.apart }) : '', over ? el('p', { textContent: T.over }) : '')
}
function drawTotals() {
  const T = W.totals, v = $('totals'), all = B.totals(docs), y = all.find((x) => x.year === year) ?? all[0], had = v.contains(document.activeElement)
  year = y?.year ?? null
  v.replaceChildren(el('h2', { textContent: T.title }),
    y ? el('div', { className: 'row years', role: 'group', ariaLabel: T.year }, ...all.map((x) => button(x.year || T.noDate, () => { year = x.year; drawTotals() }, { ariaPressed: String(x === y) }))) : '',
    y ? sheetOf(y) : el('p', { textContent: T.none }),
    el('div', { className: 'row' }, y && button(T.print, () => { $('print').replaceChildren(el('h2', { textContent: T.name(y.year) }), sheetOf(y)); $('print').className = 'totals'; print() }),
      y && button(T.csv, async () => { try { const name = T.name(y.year) + '.csv', got = await give(new Blob([B.totalsCsv(y, coins)], { type: 'text/csv' }), name); if (got) say(W.saved(got)) } catch (e) { console.error(e); say(W.keep.failed, { bad: true }) } }),
      button(W.close, () => v.close(), { className: 'end' })))
  if (had) (v.querySelector('[aria-pressed=true]') ?? v.querySelector('button')).focus()
}
function openTotals() { year = null; drawTotals(); $('totals').showModal(); $('totals').querySelector('button').focus() }

// ---- copies of the book
async function openKeep() {
  const last = await db.get('copy').catch(() => null), v = $('keep')
  v.replaceChildren(el('h2', { textContent: W.keep.title }), el('p', { textContent: W.keep.why }), el('p', { className: 'last', textContent: last ? W.keep.last(longDate(last, LANG)) : W.keep.never }),
    el('div', { className: 'row' }, button(W.keep.save, async () => { try { const got = await give(new Blob([JSON.stringify({ app: 'free-invoice', made: B.today(), docs: await whole() })], { type: 'application/json' }), `Free Invoice book ${B.today()}.json`); if (!got) return; await db.set('copy', B.today()).catch(() => {}); v.close() } catch (e) { console.error(e); v.close(); say(W.keep.failed, { bad: true }) } }, { className: 'main' }), button(W.keep.open, () => pick('.json,application/json', takeBook)), button(W.keep.csv, async () => { try { const got = await give(new Blob([B.csv(await whole(), '.', coins)], { type: 'text/csv' }), `Invoices ${B.today()}.csv`); if (got) v.close() } catch (e) { console.error(e); v.close(); say(W.keep.failed, { bad: true }) } }), button(W.close, () => v.close(), { className: 'end' })))
  v.showModal()
}
async function takeBook(file) {
  try {
    const j = JSON.parse(await file.text()); if (j?.app !== 'free-invoice' || !Array.isArray(j.docs)) throw 0
    const more = j.docs.map(B.clean).filter(Boolean); await keep() // everything is checked before anything is written
    const { taken } = await db.change((all) => { const { taken } = B.merge(all, more); return { put: taken, taken } })
    $('keep').close(); tell?.postMessage(''); await queue(reload)
    if (isNew(doc) && docs.length) latest()
    say(W.keep.opened(taken.length))
  } catch (e) { if ($('keep').open) $('keep').close(); say(e?.name === 'QuotaExceededError' ? W.full : e instanceof RangeError ? W.keep.odd : W.keep.bad, { bad: true }) }
}
for (const d of document.querySelectorAll('dialog')) d.addEventListener('click', (e) => { if (e.target === d) d.close() })
addEventListener('keydown', (e) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); if (!document.querySelector('dialog[open]')) openView() } })

try { take(await db.all()) } catch { stored = false; say(W.noStore, { bad: true }) }
await pickUp(); latest()
document.body.classList.add('ready')
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {})
