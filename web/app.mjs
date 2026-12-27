import W, { paper as P } from './words.mjs'
import * as B from './book.mjs'
import * as db from './db.mjs'
import { count, show, coins } from './money.mjs'
import { setPages, svg, fileName, longDate } from './sheet.mjs'
import { toPdf } from './pdf.mjs'
import { openFont } from './sfnt.mjs'
import { give, forComputer } from './give.mjs'

const $ = (id) => document.getElementById(id), LANG = navigator.language?.startsWith('en') ? navigator.language : 'en-US', LETTER = /-(US|CA|MX|PH|CO|CL)$/.test(navigator.language ?? '')
function el(tag, set = {}, ...kids) { const e = document.createElement(tag); for (const [k, v] of Object.entries(set)) if (v === undefined || v === null || v === false) continue; else if (k in e && k !== 'list') e[k] = v; else e.setAttribute(k, v === true ? '' : v); e.append(...kids.filter((k) => k || k === 0)); return e }
const button = (text, onclick, set = {}) => el('button', { type: 'button', textContent: text, onclick, ...set })
const CURRENCIES = [...new Set(['USD', 'EUR', 'GBP', 'CAD', 'AUD', 'MXN', 'BRL', 'INR', ...(Intl.supportedValuesOf?.('currency') ?? [])])], nameOf = new Intl.DisplayNames([LANG], { type: 'currency' })
const COLORS = ['#27318b', '#1c2030', '#a3242e', '#0f6b4f', '#8a4b08', '#6a2c86', '#0b6a8f']
let docs = [], doc = null, find = '', stored = true, timer = 0, dirty = false, hush = 0, install = null
const tell = 'BroadcastChannel' in window ? new BroadcastChannel('free-invoice') : null

function say(text, { bad = false, act = null } = {}) { const s = $('said'); s.replaceChildren(...[text && el('span', { textContent: text }), act && button(act[0], () => { say(''); act[1]() })].filter(Boolean)); s.className = text ? (bad ? 'on bad' : 'on') : ''; clearTimeout(hush); if (text) hush = setTimeout(() => say(''), bad || act ? 12000 : 5000) }
const money = (v, d = doc) => show(v, d.currency, LANG), days = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5)

// ---- keeping
const isNew = (d) => !docs.some((x) => x.id === d.id)
function changed(now = false) { if (isNew(doc)) docs.push(doc); doc.edited = Date.now(); dirty = true; clearTimeout(timer); if (now) keep(); else timer = setTimeout(keep, 300); drawBook(); drawActs() }
async function keep() {
  clearTimeout(timer); if (!dirty || !doc) return; dirty = false; const d = doc
  try { await db.put(d); tell?.postMessage(d.id); if (stored === true) { stored = 'asked'; navigator.storage?.persist?.().catch(() => {}) } } catch (e) { dirty = true; say(e?.name === 'QuotaExceededError' ? W.full : W.noStore, { bad: true }) }
}
addEventListener('pagehide', keep); document.addEventListener('visibilitychange', () => { if (document.hidden) keep() })
tell?.addEventListener('message', async (e) => { if (dirty) return; docs = await db.all(); const at = docs.findIndex((d) => d.id === doc?.id); if (at >= 0 && docs[at].edited > doc.edited) { doc = docs[at]; drawPad(); say(W.other) } else if (at >= 0) docs[at] = doc; drawBook() })

// ---- the book on the left
function drawBook() {
  const now = B.today(), q = find.trim().toLowerCase(), sorted = [...docs].sort((a, b) => b.made - a.made), hits = sorted.filter((d) => !q || (d.no + ' ' + d.to + ' ' + d.items.map((i) => i.text).join(' ')).toLowerCase().includes(q)), owe = Object.entries(B.owed(docs)).map(([c, v]) => show(v, c, LANG))
  $('show').textContent = document.body.classList.contains('open') ? W.back : W.book
  if (!$('stubs')) $('book').append(
    el('p', { id: 'owed' }), el('div', { className: 'new' }, button(W.make.invoice, () => start('invoice'), { className: 'main' }), button(W.kinds.estimate, () => start('estimate'), { ariaLabel: W.make.estimate }), button(W.kinds.receipt, () => start('receipt'), { ariaLabel: W.make.receipt })),
    el('input', { id: 'find', type: 'search', placeholder: W.find, ariaLabel: W.find, oninput: (e) => { find = e.target.value; drawBook() } }), el('ol', { id: 'stubs' }), button(W.keep.title, openKeep, { id: 'safe', className: 'link' }), forComputer ? el('a', { id: 'get', className: 'link', href: 'https://alithm.dev/apps/#invoice', textContent: W.get }) : '')
  $('owed').textContent = docs.length ? (owe.length ? W.owed(owe) : W.even) : W.empty; $('find').hidden = docs.length < 6 && !find; $('safe').hidden = !docs.length
  $('stubs').replaceChildren(...hits.map((d) => {
    const st = B.state(d, now), c = count(d), left = d.kind === 'invoice' && d.status === 'sent' ? c.due : c.total, note = st === 'late' ? W.lateBy(days(d.due, now)) : st === 'sent' && d.kind === 'invoice' && d.due ? W.dueIn(days(now, d.due)) : d.kind === 'receipt' ? W.kinds.receipt : st === 'paid' ? W.states.paid : (d.kind === 'estimate' ? W.kinds.estimate + ', ' : '') + (st === 'sent' && d.kind === 'estimate' ? W.states.sent.toLowerCase() : d.kind === 'estimate' ? W.states.draft.toLowerCase() : W.states[st])
    return el('li', {}, el('button', { type: 'button', className: 'stub ' + st, 'aria-current': d.id === doc?.id ? 'true' : null, onclick: () => { document.body.classList.remove('open'); openDoc(d) } }, el('b', { textContent: d.to.trim().split('\n')[0] || W.noName }), el('span', { className: 'much', textContent: show(left, d.currency, LANG) }), el('span', { className: 'no', textContent: d.no }), el('span', { className: 'when', textContent: note })))
  }), ...(q && !hits.length ? [el('li', { className: 'none', textContent: W.nothing })] : []))
  $('show').setAttribute('aria-expanded', document.body.classList.contains('open'))
}
$('show').onclick = () => { document.body.classList.toggle('open'); drawBook(); scrollTo(0, 0) }

function openDoc(d) { keep(); doc = d; dirty = false; drawPad(); drawActs(); drawBook(); scrollTo(0, 0) }
function start(kind) { const d = B.fresh(docs, kind, docs.length ? {} : { paper: LETTER ? 'letter' : 'a4', currency: guess() }); if (kind === 'receipt') Object.assign(d, { status: 'paid', paidOn: d.date }); document.body.classList.remove('open'); openDoc(d); $('pad').querySelector(d.from ? '#to' : '#from')?.focus({ preventScroll: true }) }
function guess() { const r = (navigator.language ?? '').split('-').at(-1); return { US: 'USD', GB: 'GBP', CA: 'CAD', AU: 'AUD', NZ: 'NZD', IN: 'INR', MX: 'MXN', BR: 'BRL', DE: 'EUR', FR: 'EUR', ES: 'EUR', IT: 'EUR', NL: 'EUR', IE: 'EUR', AT: 'EUR', BE: 'EUR', PT: 'EUR', ZA: 'ZAR', PH: 'PHP', SG: 'SGD', CH: 'CHF', PL: 'PLN', SE: 'SEK' }[r] ?? 'USD' }

// ---- the row above the sheet
function drawActs() {
  const st = doc.status, isIn = !isNew(doc)
  const choose = doc.kind === 'receipt' ? null : el('div', { className: 'steps', role: 'group', ariaLabel: W.states[st] }, ...(doc.kind === 'invoice' ? B.STATES : ['draft', 'sent']).map((s) => button(W.states[s], () => turn(s), { className: s, ariaPressed: String(s === st) })))
  $('acts').replaceChildren(...[choose, button(W.see, openView, { className: 'main', id: 'see' })].filter(Boolean))
  const more = $('more'); if (more) more.replaceChildren(...[doc.kind === 'estimate' && button(W.turn, () => copy('invoice')), doc.kind === 'invoice' && doc.status === 'paid' && button(W.receipt, () => copy('receipt')), isIn && button(W.copy, () => copy(doc.kind)), isIn && button(W.remove, removeDoc)].filter(Boolean))
}
/** Tears the top sheet off: the next copy of the pad lies under it. */
function turn(s) {
  if (s === doc.status) return; const forward = B.STATES.indexOf(s) > B.STATES.indexOf(doc.status), old = $('pad').querySelector('.paper')?.cloneNode(true)
  doc.status = s; doc.paidOn = s === 'paid' ? B.today() : ''; changed(true); dress(); sums()
  if (old && forward && !matchMedia('(prefers-reduced-motion: reduce)').matches) { old.inert = true; old.classList.add('gone'); old.querySelectorAll('textarea,input').forEach((e, i) => { e.value = $('pad').querySelectorAll('.paper textarea,.paper input')[i]?.value ?? '' }); $('pad').querySelector('.stack').append(old); const end = () => old.remove(); old.addEventListener('animationend', end); setTimeout(end, 900) }
}
function copy(kind) { const d = B.again(docs, doc, kind); if (kind === 'receipt') Object.assign(d, { status: 'paid', paidOn: doc.paidOn || d.date }); keep(); doc = d; changed(true); openDoc(d) }
function removeDoc() { const d = doc; clearTimeout(timer); dirty = false; docs = docs.filter((x) => x.id !== d.id); db.drop(d.id).then(() => tell?.postMessage(d.id)).catch(() => {}); const next = [...docs].sort((a, b) => b.made - a.made)[0]; if (next) openDoc(next); else start('invoice'); say(W.removed(d.no), { act: [W.undo, () => { keep(); docs.push(d); doc = d; dirty = true; openDoc(d); dirty = true; keep() }] }) }

// ---- the sheet
const area = (key, label, set = {}) => el('textarea', { id: key, value: doc[key], placeholder: label, ariaLabel: label, rows: 1, oninput: (e) => { doc[key] = e.target.value; grow(e.target); changed() }, ...set })
const field = (key, label, set = {}) => el('input', { id: key, value: doc[key], ariaLabel: label, placeholder: label, autocomplete: 'off', oninput: (e) => { doc[key] = e.target.value; sums(); changed() }, ...set })
const grow = (t) => { if (CSS.supports('field-sizing', 'content')) return; t.style.height = 'auto'; t.style.height = t.scrollHeight + 'px' }
const number = { inputMode: 'decimal' }
function drawPad() {
  const known = B.people(docs).filter((p) => p !== doc.to.trim()).slice(0, 60), W2 = P[doc.kind]
  const paper = el('section', { className: 'paper', ariaLabel: W.kinds[doc.kind] },
    el('div', { className: 'top' },
      el('div', { className: 'mine' }, el('div', { className: 'logo' }, doc.logo ? el('img', { src: doc.logo, alt: '' }) : null, button(doc.logo ? W.noLogo : W.logo, () => (doc.logo ? (doc.logo = null, changed(), drawPad()) : pick('image/*', takeLogo)), { className: 'link' })), area('from', W.from)),
      el('div', { className: 'what' }, el('h2', { textContent: W2.title }), field('no', W.no, { className: 'serial', oninput: (e) => { doc.no = e.target.value; twice(); changed() } }), el('p', { id: 'twice', className: 'oops', role: 'alert' }))),
    el('div', { className: 'who' },
      el('div', {}, el('label', { htmlFor: 'to', textContent: W2.to }), known.length ? el('select', { id: 'known', ariaLabel: W.known, onchange: (e) => { if (!e.target.value) return; doc.to = known[+e.target.value]; $('to').value = doc.to; grow($('to')); e.target.value = ''; changed() } }, el('option', { value: '', textContent: W.known }), ...known.map((p, i) => el('option', { value: i, textContent: p.split('\n')[0] }))) : null, area('to', W.to)),
      el('div', { className: 'dates' }, el('label', { htmlFor: 'date', textContent: W2.date }), field('date', W.date, { type: 'date' }), ...(W2.due ? [el('label', { htmlFor: 'due', textContent: W2.due }), field('due', W2.due, { type: 'date' })] : []))),
    el('div', { className: 'head', ariaHidden: 'true' }, el('span', { textContent: P.item }), el('span', { textContent: P.qty }), el('span', { textContent: P.price }), el('span', { textContent: P.amount })),
    el('ol', { id: 'lines' }), el('div', { className: 'under' }, button(W.add, () => { doc.items.push(B.line()); lines(); $('lines').lastChild.querySelector('textarea').focus(); changed() }, { id: 'add' }), el('div', { id: 'again' })),
    el('div', { className: 'settle' }, el('span', { className: 'stamp', ariaHidden: 'true' }), el('div', { className: 'sums' },
      row(el('span', { textContent: W.sub }), el('output', { id: 'o-sum' })),
      row(el('label', { htmlFor: 'discount', textContent: W.discount }), field('discount', W.discountHint, { ariaLabel: W.discount }), el('output', { id: 'o-cut' })),
      row(field('extraName', W.extra), field('extra', W.zero, { ariaLabel: W.extraSum, ...number }), el('output', { id: 'o-extra' })),
      row(field('taxName', W.tax), field('taxRate', W.rateHint, { ariaLabel: W.rate, ...number, onchange: (e) => { if (/\d\s*$/.test(doc.taxRate)) { doc.taxRate = e.target.value = doc.taxRate.trim() + '%'; changed() } } }), el('output', { id: 'o-tax' })),
      row(el('b', { textContent: W2.total }), el('output', { id: 'o-total' })),
      ...(doc.kind === 'invoice' ? [row(el('label', { htmlFor: 'paid', textContent: W.paid }), field('paid', W.zero, { ariaLabel: W.paid, ...number }), el('output', { id: 'o-paid' })), row(el('b', { textContent: W.left }), el('output', { id: 'o-due' }))] : []))),
    el('div', { className: 'foot' }, doc.kind === 'invoice' ? area('pay', W.pay) : null, area('note', W.note)))
  const looks = el('div', { className: 'looks' },
    el('fieldset', {}, el('legend', { textContent: W.color }), ...COLORS.map((c) => { const i = el('input', { type: 'radio', name: 'color', value: c, checked: c === doc.color, ariaLabel: c, onchange: () => { doc.color = c; dress(); changed() } }); i.style.setProperty('--c', c); return i }), el('input', { type: 'color', value: doc.color, ariaLabel: W.color, oninput: (e) => { doc.color = e.target.value; dress(); changed() } })),
    el('label', {}, W.currency, el('select', { id: 'currency', onchange: (e) => { doc.currency = e.target.value; sums(); changed() } }, ...CURRENCIES.map((c) => el('option', { value: c, textContent: `${c}, ${nameOf.of(c)}`, selected: c === doc.currency })))),
    el('label', {}, W.paper, el('select', { id: 'paper', onchange: (e) => { doc.paper = e.target.value; changed() } }, ...['letter', 'a4'].map((p) => el('option', { value: p, textContent: W[p], selected: p === doc.paper })))), el('div', { id: 'more' }))
  $('pad').replaceChildren(el('div', { className: 'stack' }, el('i', { className: 'under-2' }), el('i', { className: 'under-1' }), paper), looks); lines(); dress(); twice(); drawActs(); $('pad').querySelectorAll('textarea').forEach(grow)
}
const row = (...k) => el('div', { className: 'sum' }, ...k)
const twice = () => { $('twice').textContent = doc.no.trim() && docs.some((d) => d.id !== doc.id && d.kind === doc.kind && d.no.trim() === doc.no.trim()) ? W.taken(doc.no.trim()) : '' }
function dress() { const p = $('pad'); p.className = B.state(doc) === 'late' ? 'sent' : B.state(doc); p.style.setProperty('--ink', doc.color); const s = p.querySelector('.paper:not(.gone) .stamp'); s.replaceChildren(P.stamp, doc.paidOn ? el('small', { textContent: longDate(doc.paidOn, LANG) }) : '') }
function lines(at) {
  $('lines').replaceChildren(...doc.items.map((it, k) => el('li', {},
    el('textarea', { value: it.text, rows: 1, placeholder: W.text, ariaLabel: `${W.text} ${k + 1}`, oninput: (e) => { it.text = e.target.value; grow(e.target); changed() } }),
    el('input', { className: 'qty', value: it.qty, ariaLabel: `${W.qty} ${k + 1}`, placeholder: '1', ...number, oninput: (e) => { it.qty = e.target.value; sums(); changed() } }),
    el('input', { className: 'price', value: it.price, ariaLabel: `${W.price} ${k + 1}`, placeholder: '0.00', ...number, oninput: (e) => { it.price = e.target.value; sums(); changed() }, onkeydown: (e) => { if (e.key === 'Enter') { e.preventDefault(); if (k === doc.items.length - 1) $('add').click(); else $('lines').children[k + 1].querySelector('textarea').focus() } } }),
    el('output', { ariaLabel: `${W.amount} ${k + 1}` }), el('label', { className: 'tax' }, el('input', { type: 'checkbox', checked: it.tax, onchange: (e) => { it.tax = e.target.checked; sums(); changed() } }), W.taxed),
    button('', () => { doc.items.splice(k, 1); if (!doc.items.length) doc.items.push(B.line()); lines(); $('lines').children[Math.min(k, doc.items.length - 1)].querySelector('textarea').focus(); changed() }, { className: 'x', ariaLabel: `${W.drop} ${k + 1}`, title: W.drop }))))
  const used = new Set(doc.items.map((i) => i.text.trim())), again = [...B.things(docs)].filter(([t]) => !used.has(t)).slice(0, 5)
  $('again').replaceChildren(...(again.length ? [el('span', { textContent: W.again }), ...again.map(([t, price]) => button(t.split('\n')[0].slice(0, 40), () => { const last = doc.items.at(-1), it = { ...B.line(), text: t, price }; if (!last.text.trim() && !last.price.trim()) doc.items[doc.items.length - 1] = it; else doc.items.push(it); lines(); changed() }))] : []))
  $('lines').querySelectorAll('textarea').forEach(grow); sums()
}
function sums() {
  const c = count(doc), put = (id, v, on = true) => { const o = $(id); if (o) o.textContent = on ? money(v) : '' }
  ;[...$('lines').children].forEach((li, k) => { const r = c.rows[k]; li.querySelector('output').textContent = r.bad ? W.bad : money(r.sum); li.classList.toggle('wrong', r.bad) })
  put('o-sum', c.sum); put('o-cut', -c.cut, c.cut); put('o-extra', c.extra, c.extra); put('o-tax', c.tax, c.tax); put('o-total', c.total); put('o-paid', -c.paid, c.paid); put('o-due', c.due); $('pad').querySelector('.paper').classList.toggle('taxes', !!c.tax || doc.items.some((i) => !i.tax))
}
function pick(accept, then, many = false) { const f = $('file'); f.accept = accept; f.multiple = many; f.value = ''; f.onchange = () => f.files[0] && then(f.files[0]); f.click() }
async function takeLogo(file) {
  try { const b = await createImageBitmap(file), k = Math.min(1, 900 / Math.max(b.width, b.height)), c = el('canvas', { width: Math.max(1, Math.round(b.width * k)), height: Math.max(1, Math.round(b.height * k)) }), x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.imageSmoothingQuality = 'high'; x.drawImage(b, 0, 0, c.width, c.height); doc.logo = c.toDataURL('image/jpeg', .9); changed(); drawPad() } catch { say(W.badLogo, { bad: true }) }
}

// ---- the PDF
const fonts = {}, font = (n) => fetch(`fonts/${n}.ttf`).then((r) => { if (!r.ok) throw Error(n); return r.arrayBuffer() }).then((b) => { fonts[n] = openFont(new Uint8Array(b), n) })
async function make() {
  await Promise.all(['sans', 'sans-b'].filter((n) => !fonts[n]).map(font)); let logo = null
  if (doc.logo) { const i = new Image(); i.src = doc.logo; await i.decode(); logo = { w: i.naturalWidth, h: i.naturalHeight, url: doc.logo, bytes: Uint8Array.from(atob(doc.logo.split(',')[1]), (c) => c.charCodeAt(0)) } }
  let s = setPages(doc, fonts, { lang: LANG, logo }); for (let i = 0; s.want.length && i < 4; i++) { await Promise.all(s.want.map(font)); s = setPages(doc, fonts, { lang: LANG, logo }) }
  return { s, bytes: await toPdf(s, fonts, { title: `${W.kinds[doc.kind]} ${doc.no}`, author: doc.from.trim().split('\n')[0] }) }
}
async function openView() {
  await keep(); let r; try { r = await make() } catch (e) { console.error(e); return say(W.failed, { bad: true }) }
  const name = fileName(doc) + '.pdf', file = new File([r.bytes], name, { type: 'application/pdf' }), v = $('view'), can = navigator.canShare?.({ files: [file] }), drawn = () => r.s.pages.map((_, i) => el('div', { className: 'page', innerHTML: svg(r.s, i, W.page(doc.no, i + 1, r.s.pages.length)) }))
  const mark = doc.kind !== 'receipt' && doc.status === 'draft' ? button(W.sent, (e) => { turn('sent'); e.target.replaceWith(el('span', { className: 'ok', textContent: W.marked })) }) : null
  v.replaceChildren(el('div', { className: 'row' }, button(W.save, async () => { try { const got = await give(file, name); if (got) say(W.saved(got)) } catch (e) { console.error(e); say(W.failed, { bad: true }) } }, { className: 'main', id: 'save' }), can && button(W.share, () => navigator.share({ files: [file], title: name }).catch(() => {})), button(W.print, () => { $('print').replaceChildren(...drawn()); $('print').className = doc.paper; print() }), mark, button(W.close, () => v.close(), { className: 'end' })), r.s.lost.length ? el('p', { className: 'oops', role: 'alert', textContent: W.lost(r.s.lost.slice(0, 12)) }) : '', el('div', { className: 'pages', tabIndex: 0 }, ...drawn()))
  v.showModal(); $('save').focus()
}

// ---- copies of the book
async function openKeep() {
  const last = await db.get('copy').catch(() => null), v = $('keep')
  v.replaceChildren(el('h2', { textContent: W.keep.title }), el('p', { textContent: W.keep.why }), el('p', { className: 'last', textContent: last ? W.keep.last(longDate(last, LANG)) : W.keep.never }),
    el('div', { className: 'row' }, button(W.keep.save, async () => { await keep(); const got = await give(new Blob([JSON.stringify({ app: 'free-invoice', made: B.today(), docs })], { type: 'application/json' }), `Free Invoice book ${B.today()}.json`); if (!got) return; await db.set('copy', B.today()).catch(() => {}); v.close() }, { className: 'main' }), button(W.keep.open, () => pick('.json,application/json', takeBook)), button(W.keep.csv, async () => { const got = await give(new Blob([B.csv(docs, '.', coins)], { type: 'text/csv' }), `Invoices ${B.today()}.csv`); if (got) v.close() }), button(W.close, () => v.close(), { className: 'end' })))
  v.showModal()
}
async function takeBook(file) {
  try { const j = JSON.parse(await file.text()); if (j?.app !== 'free-invoice' || !Array.isArray(j.docs)) throw 0; await keep(); const all = B.merge(docs, j.docs); if (all.taken.length) await db.put(...all.taken); docs = all.docs; $('keep').close(); tell?.postMessage(''); drawBook(); const open = docs.find((d) => d.id === doc.id) ?? [...docs].sort((a, b) => b.made - a.made)[0]; if (open && open !== doc) openDoc(open); say(W.keep.opened(all.taken.length)) } catch (e) { if ($('keep').open) $('keep').close(); say(e?.name === 'QuotaExceededError' ? W.full : W.keep.bad, { bad: true }) }
}
for (const d of document.querySelectorAll('dialog')) d.addEventListener('click', (e) => { if (e.target === d) d.close() })
addEventListener('keydown', (e) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); if (!document.querySelector('dialog[open]')) openView() } })

try { docs = await db.all() } catch { stored = false; say(W.noStore, { bad: true }) }
{ const newest = [...docs].sort((a, b) => b.made - a.made)[0]; if (newest) openDoc(newest); else start('invoice') }
document.body.classList.add('ready')
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {})
