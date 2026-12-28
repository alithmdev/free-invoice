// The book: all invoices, estimates and receipts, and what can be done with them.
import { count, read, plain, coins } from './money.mjs'
import W, { paper } from './words.mjs'
let last = 0
export const newId = () => Date.now().toString(36) + (++last).toString(36)
export const KINDS = ['invoice', 'estimate', 'receipt'], STATES = ['draft', 'sent', 'paid']
/** How large one sheet can be. The editor stops there, and a copy that holds more is refused, never cut short. */
export const MOST = { lines: 2000, text: 100000, short: 1000, logo: 4e6 }
/** The language a sheet is printed in. Without one, or with one this version doesn't have, it is English. */
export const langOf = (d) => (Object.hasOwn(paper, d.language) ? d.language : 'en')
const FIRST = { taxName: ['Tax', 'tax', 'ownTax'], extraName: ['Shipping', 'extra', 'ownExtra'] }
/** The name of the tax or the extra cost. "Tax" and "Shipping" that nobody typed are said in the language of the paper. A typed name stays. */
export function named(doc, key) { const [first, word, own] = FIRST[key]; return doc[key] === first && !doc[own] ? paper[langOf(doc)][word] : doc[key] }
export const line = () => ({ text: '', qty: '1', price: '', tax: true })
const day = (d) => { const p = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}` }
export const today = () => day(new Date())
export const later = (iso, days) => { const [y, m, d] = iso.split('-').map(Number); return day(new Date(y, m - 1, d + days)) }

/** The number after the newest one of its kind: INV-0009 becomes INV-0010. Never one that a sheet has already. */
export function nextNo(docs, kind) {
  const start = { invoice: 'INV-0001', estimate: 'EST-0001', receipt: 'REC-0001' }[kind], taken = new Set(docs.map((d) => String(d.no).trim())), newest = docs.filter((d) => d.kind === kind && /\d/.test(d.no)).sort((a, b) => b.made - a.made)[0]
  let no = newest ? String(newest.no).trim() : start
  while (taken.has(no)) no = no.replace(/(\d+)(?!.*\d)/, (n) => String(BigInt(n) + 1n).padStart(n.length, '0'))
  return no
}
/** A new sheet. Your own details, tax and payment lines come from the newest one. */
export function fresh(docs, kind, set = {}, date = today()) {
  const old = [...docs].sort((a, b) => b.made - a.made)[0], keep = old ? { from: old.from, taxName: old.taxName, taxRate: old.taxRate, currency: old.currency, pay: old.pay, note: old.note, color: old.color, logo: old.logo, paper: old.paper, language: langOf(old), ...(old.ownTax && { ownTax: true }) } : {}
  return { id: newId(), made: Date.now() + last / 1000, edited: 0, kind, no: nextNo(docs, kind), date, due: later(date, 30), from: '', to: '', items: [line()], discount: '', taxName: 'Tax', taxRate: '', extraName: 'Shipping', extra: '', paid: '', got: '', status: 'draft', paidOn: '', note: '', pay: '', paper: 'letter', language: 'en', currency: 'USD', color: '#27318b', logo: null, ...keep, ...set }
}
export function again(docs, doc, kind = doc.kind) {
  const d = { ...structuredClone(doc), id: newId(), made: Date.now() + last / 1000, kind, no: nextNo(docs, kind), date: today(), due: later(today(), 30), status: 'draft', paid: '', got: '', paidOn: '' }
  delete d.of; if (kind === 'receipt' && doc.kind === 'invoice') d.of = doc.id // the invoice it is for, so that its money is not counted twice
  return d
}
/** draft, sent, paid or late. An invoice with nothing left to pay is never late; a paid one that costs more now is owed again. */
export function state(doc, now = today(), sign = '.') {
  if (doc.kind === 'receipt') return 'paid'
  if (doc.kind !== 'invoice' || doc.status === 'draft') return doc.status
  const { due } = count(doc, sign)
  if (doc.status === 'paid' && due <= 0) return 'paid'
  return due > 0 && doc.due && doc.due < now ? 'late' : 'sent'
}
/** Draft, sent or paid. "Paid" writes down what has arrived by now, so that a later change can't make money up. */
export function mark(doc, status, sign = '.') {
  const places = coins(doc.currency), c = count(doc, sign)
  if (status !== 'paid' && doc.status === 'paid' && c.due > 0 && doc.got) doc.paid = doc.got // it grew after it was paid: that money did arrive
  doc.got = status === 'paid' && doc.kind === 'invoice' ? plain(Math.max(c.total, read(doc.paid, places, sign) ?? c.total), places) : ''
  doc.status = status
}
/** A paid invoice from an older book is paid at the total it has when it is opened. Its next change keeps that amount. */
export const settled = (doc) => (doc.kind === 'invoice' && doc.status === 'paid' && !doc.got ? { ...doc, got: plain(count(doc).total, coins(doc.currency)) } : doc)

/** One customer of one currency. A sheet without a name is a customer of its own. */
const who = (d) => d.currency + '\n' + (d.to.trim() || d.id)
/** What people still owe, for every currency: { USD: 12000 }. Drafts and estimates don't count, and what one customer paid too much doesn't lower what another owes. */
export function owed(docs, sign) {
  const by = new Map, o = {}
  for (const d of docs) if (d.kind === 'invoice' && d.status !== 'draft') { const k = who(d); by.set(k, [d.currency, (by.get(k)?.[1] ?? 0) + count(d, sign).due]) }
  for (const [currency, n] of by.values()) if (n > 0) o[currency] = (o[currency] ?? 0) + n
  return o
}
/** What was billed and paid: every year (newest first, '' for no date), its currencies apart, each with its months. Sent and paid invoices by the date of the invoice.
 * Receipts made from one of these are left out. Any other receipt is added up beside them, never into them. */
export function totals(docs, sign) {
  const sent = docs.filter((d) => d.kind === 'invoice' && d.status !== 'draft').map((d) => ({ d, c: count(d, sign) })).sort((a, b) => String(a.d.date).localeCompare(String(b.d.date)) || a.d.made - b.d.made)
  // What one customer paid too much, or a credit, comes off what the same customer owes, the oldest first, and never off what another owes. So all years together say what `owed` says.
  const over = new Map; for (const { d, c } of sent) if (c.due < 0) over.set(who(d), (over.get(who(d)) ?? 0) - c.due)
  const years = new Map, zero = () => ({ billed: 0, tax: 0, total: 0, paid: 0, owed: 0 }), add = (to, v) => { for (const k in to) to[k] += v[k] }
  const at = (d) => {
    const year = isDate(d.date) ? d.date.slice(0, 4) : '', books = years.get(year) ?? years.set(year, new Map).get(year)
    return { year, month: year && d.date.slice(5, 7), book: books.get(d.currency) ?? books.set(d.currency, { currency: d.currency, all: zero(), months: new Map, receipts: null }).get(d.currency) }
  }
  const sums = (c, owed) => ({ billed: c.total - c.tax, tax: c.tax, total: c.total, paid: c.paid, owed })
  for (const { d, c } of sent) {
    const off = Math.min(Math.max(c.due, 0), over.get(who(d)) ?? 0); if (off) over.set(who(d), over.get(who(d)) - off)
    const v = sums(c, Math.max(c.due, 0) - off), { year, month, book } = at(d)
    add(book.all, v); if (year) add(book.months.get(month) ?? book.months.set(month, zero()).get(month), v)
  }
  const counted = new Set(sent.map((s) => s.d.id))
  for (const d of docs) if (d.kind === 'receipt' && !counted.has(d.of)) { const { book } = at(d); add(book.receipts ??= zero(), sums(count(d, sign), 0)) }
  const order = (m) => [...m].sort(([a], [b]) => a.localeCompare(b))
  return order(years).reverse().map(([year, books]) => ({ year, books: order(books).map(([, b]) => ({ ...b, months: order(b.months) })) }))
}
export const monthName = (month, lang = 'en') => new Intl.DateTimeFormat(lang, { month: 'long', timeZone: 'UTC' }).format(Date.UTC(2000, month - 1, 1))

/** Everybody written to before, newest first. */
export const people = (docs) => [...new Set([...docs].sort((a, b) => b.made - a.made).map((d) => d.to.trim()).filter(Boolean))]
export function things(docs) { const m = new Map(); for (const d of [...docs].sort((a, b) => b.made - a.made)) for (const i of d.items) if (i.text.trim() && !m.has(i.text.trim())) m.set(i.text.trim(), i.price); return m }

/** A date that exists, written 2026-12-28. */
export const isDate = (v) => typeof v === 'string' && /^\d{4}-\d\d-\d\d$/.test(v) && Number.isFinite(Date.parse(v)) && new Date(v).toISOString().startsWith(v)
const odd = () => { throw new RangeError('A value in this copy can\'t be read') }
/** Text stays as it is and a plain number becomes text. Anything else, or too much of it, stops the whole copy. */
function text(v, most = MOST.text) {
  if (v === undefined || v === null) return ''
  if (typeof v === 'number') { v = String(v); if (!/^-?\d+(\.\d+)?$/.test(v)) odd(); if (/\.\d{3}$/.test(v)) v += '0' } // 1.234 must not be read as a thousand
  return typeof v === 'string' && v.length <= most ? v : odd()
}
const matches = (v, re) => typeof v === 'string' && re.test(v)
/** Takes in only what an invoice can have. Used for everything that comes from a file. */
export function clean(d) {
  if (!d || typeof d !== 'object' || Array.isArray(d)) return null
  const f = fresh([], KINDS.includes(d.kind) ? d.kind : 'invoice', {}, '2000-01-01'), iso = (v) => (isDate(v) ? v : ''), id = (v) => matches(v, /^[a-z0-9]{4,40}$/)
  for (const k of ['no', 'from', 'to', 'taxName', 'extraName', 'note', 'pay']) f[k] = text(d[k])
  for (const k of ['discount', 'taxRate', 'extra', 'paid', 'got']) f[k] = text(d[k], MOST.short)
  // The wrong currency would change what every amount means, so it is not guessed.
  const currency = d.currency === undefined ? 'USD' : matches(d.currency, /^[A-Z]{3}$/) ? d.currency : odd()
  Object.assign(f, { id: id(d.id) ? d.id : f.id, made: Number.isFinite(d.made) ? d.made : 0, edited: Number.isFinite(d.edited) ? d.edited : 0, date: iso(d.date), due: iso(d.due), paidOn: iso(d.paidOn), paper: d.paper === 'a4' ? 'a4' : 'letter', status: STATES.includes(d.status) ? d.status : 'draft', currency, color: matches(d.color, /^#[0-9a-f]{6}$/i) ? d.color : f.color, logo: matches(d.logo, /^data:image\/(png|jpeg);base64,[A-Za-z0-9+/=]+$/) && d.logo.length < MOST.logo ? d.logo : null })
  if (matches(d.language, /^[a-z]{2}$/)) f.language = d.language // one this version doesn't have is kept, and printed in English
  for (const k of ['ownTax', 'ownExtra']) if (d[k] === true) f[k] = true
  const items = d.items ?? []
  if (!Array.isArray(items) || items.length > MOST.lines) odd()
  f.items = items.filter((i) => i !== null).map((i) => (typeof i === 'object' && !Array.isArray(i) && (i.tax === undefined || typeof i.tax === 'boolean') ? { text: text(i.text), qty: text(i.qty, MOST.short), price: text(i.price, MOST.short), tax: i.tax !== false } : odd())); if (!f.items.length) f.items = [line()]
  if (f.kind === 'receipt' && id(d.of)) f.of = d.of
  return settled(f)
}
/** Puts a saved book into this one. When a sheet is in both, the one that was written on last stays. */
export function merge(docs, more) {
  const all = new Map(docs.map((d) => [d.id, d])), taken = new Map()
  for (const m of more.map(clean).filter(Boolean)) { const have = all.get(m.id); if (have && have.edited >= m.edited) continue; all.set(m.id, m); taken.set(m.id, m) }
  return { docs: [...all.values()], taken: [...taken.values()] }
}

/** What to write for one sheet, given what is stored at this moment. `seen` is the time of the stored version this window started from, `auto` says the app gave the number and nobody typed it. */
export function place(stored, doc, seen, auto) {
  const same = stored.find((x) => x.edited === doc.edited); if (same) return { doc: same, why: null } // a window that closed left it behind and another one stored it already
  const old = stored.find((x) => x.id === doc.id)
  if (old?.edited !== seen) { // another window wrote or deleted it since: what was typed here goes beside it, as a draft so that nothing is counted twice
    const draft = doc.kind === 'receipt' ? {} : { status: 'draft', paid: doc.status === 'paid' && doc.got ? doc.got : doc.paid, got: '' }
    return { doc: { ...doc, ...draft, id: newId() }, why: old ? 'kept' : 'revived' }
  }
  const taken = auto && stored.some((x) => x.id !== doc.id && x.no.trim() === doc.no.trim())
  return { doc: taken ? { ...doc, no: nextNo(stored, doc.kind) } : doc, why: null }
}

const cell = (v) => { let s = String(v); if (/^[=+\-@\t\r]/.test(s) && !/^-?[\d.]+$/.test(s)) s = "'" + s; return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s } // a name that starts with = must not run in a spreadsheet
const amount = (v, currency, places) => (v / 10 ** places(currency)).toFixed(places(currency))
const file = (rows) => '\ufeff' + rows.map((r) => r.map(cell).join(',')).join('\r\n') + '\r\n'
export function csv(docs, sign, places) {
  const n = (v, c) => amount(v, c, places), rows = [['Kind', 'Number', 'Date', 'Due', 'Customer', 'State', 'Paid on', 'Currency', 'Before tax', 'Tax', 'Total', 'Still open']]
  for (const d of [...docs].sort((a, b) => String(a.date).localeCompare(String(b.date)) || a.made - b.made)) { const c = count(d, sign), st = state(d, today(), sign); rows.push([d.kind, d.no, d.date, d.kind === 'invoice' ? d.due : '', d.to.split('\n')[0], st, st === 'paid' ? d.paidOn : '', d.currency, n(c.total - c.tax, d.currency), n(c.tax, d.currency), n(c.total, d.currency), n(d.kind === 'invoice' ? c.due : 0, d.currency)]) }
  return file(rows)
}
/** One year of `totals` as it is shown: the line of the whole year, its months, and the receipts apart. */
export function totalsCsv({ year, books }, places) {
  const T = W.totals, rows = [[T.currency, T.year, T.month, T.billed, T.tax, T.total, T.paid, T.owed]]
  for (const b of books) {
    const put = (name, v, owes = true) => rows.push([b.currency, year, name, ...[v.billed, v.tax, v.total, v.paid].map((x) => amount(x, b.currency, places)), owes ? amount(v.owed, b.currency, places) : ''])
    put(year ? T.whole : T.noDate, b.all); for (const [m, v] of b.months) put(monthName(m), v); if (b.receipts) put(T.receipts, b.receipts, false)
  }
  return file(rows)
}
