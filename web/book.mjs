// The book: all invoices, estimates and receipts, and what can be done with them.
import { count } from './money.mjs'
let last = 0
export const newId = () => Date.now().toString(36) + (++last).toString(36)
export const KINDS = ['invoice', 'estimate', 'receipt'], STATES = ['draft', 'sent', 'paid']
export const line = () => ({ text: '', qty: '1', price: '', tax: true })
const day = (d) => { const p = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}` }
export const today = () => day(new Date())
export const later = (iso, days) => { const [y, m, d] = iso.split('-').map(Number); return day(new Date(y, m - 1, d + days)) }

/** The number after the newest one of its kind: INV-0009 becomes INV-0010. */
export function nextNo(docs, kind) {
  const start = { invoice: 'INV-0001', estimate: 'EST-0001', receipt: 'REC-0001' }[kind], taken = new Set(docs.map((d) => d.no)), newest = docs.filter((d) => d.kind === kind && /\d/.test(d.no)).sort((a, b) => b.made - a.made)[0]
  if (!newest) return start
  let no = newest.no
  do no = no.replace(/(\d+)(?!.*\d)/, (n) => String(BigInt(n) + 1n).padStart(n.length, '0')); while (taken.has(no))
  return no
}
/** A new sheet. Your own details, tax and payment lines come from the newest one. */
export function fresh(docs, kind, set = {}, date = today()) {
  const old = [...docs].sort((a, b) => b.made - a.made)[0], keep = old ? { from: old.from, taxName: old.taxName, taxRate: old.taxRate, currency: old.currency, pay: old.pay, note: old.note, color: old.color, logo: old.logo, paper: old.paper } : {}
  return { id: newId(), made: Date.now() + last / 1000, edited: 0, kind, no: nextNo(docs, kind), date, due: later(date, 30), from: '', to: '', items: [line()], discount: '', taxName: 'Tax', taxRate: '', extraName: 'Shipping', extra: '', paid: '', status: 'draft', paidOn: '', note: '', pay: '', paper: 'letter', currency: 'USD', color: '#27318b', logo: null, ...keep, ...set }
}
export const again = (docs, doc, kind = doc.kind) => ({ ...structuredClone(doc), id: newId(), made: Date.now() + last / 1000, kind, no: nextNo(docs, kind), date: today(), due: later(today(), 30), status: 'draft', paid: '', paidOn: '' })
export const state = (doc, now = today()) => (doc.status === 'paid' || doc.kind === 'receipt' ? 'paid' : doc.kind === 'estimate' ? doc.status : doc.status === 'sent' && doc.due && doc.due < now ? 'late' : doc.status)

/** What people still owe, for every currency: { USD: 12000 }. Drafts and estimates don't count. */
export function owed(docs, sign) { const o = {}; for (const d of docs) if (d.kind === 'invoice' && d.status === 'sent') { const n = count(d, sign).due; if (n) o[d.currency] = (o[d.currency] ?? 0) + n } return o }
/** Everybody written to before, newest first. */
export const people = (docs) => [...new Set([...docs].sort((a, b) => b.made - a.made).map((d) => d.to.trim()).filter(Boolean))]
export function things(docs) { const m = new Map(); for (const d of [...docs].sort((a, b) => b.made - a.made)) for (const i of d.items) if (i.text.trim() && !m.has(i.text.trim())) m.set(i.text.trim(), i.price); return m }

const text = (v, n = 4000) => (typeof v === 'string' ? v.slice(0, n) : ''), iso = (v) => (/^\d{4}-\d\d-\d\d$/.test(v) ? v : '')
/** Takes in only what an invoice can have. Used for everything that comes from a file. */
export function clean(d) {
  if (!d || typeof d !== 'object') return null
  const f = fresh([], KINDS.includes(d.kind) ? d.kind : 'invoice', {}, '2000-01-01')
  for (const k of ['no', 'from', 'to', 'discount', 'taxName', 'taxRate', 'extraName', 'extra', 'paid', 'note', 'pay']) f[k] = text(d[k])
  Object.assign(f, { id: /^[a-z0-9]{4,40}$/.test(d.id) ? d.id : f.id, made: Number.isFinite(d.made) ? d.made : 0, edited: Number.isFinite(d.edited) ? d.edited : 0, date: iso(d.date), due: iso(d.due), paidOn: iso(d.paidOn), paper: d.paper === 'a4' ? 'a4' : 'letter', status: STATES.includes(d.status) ? d.status : 'draft', currency: /^[A-Z]{3}$/.test(d.currency) ? d.currency : 'USD', color: /^#[0-9a-f]{6}$/i.test(d.color) ? d.color : f.color, logo: typeof d.logo === 'string' && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(d.logo) && d.logo.length < 700000 ? d.logo : null })
  f.items = (Array.isArray(d.items) ? d.items : []).slice(0, 500).filter((i) => i && typeof i === 'object').map((i) => ({ text: text(i.text), qty: text(i.qty, 40), price: text(i.price, 40), tax: i.tax !== false })); if (!f.items.length) f.items = [line()]
  return f
}
/** Puts a saved book into this one. When a sheet is in both, the one that was written on last stays. */
export function merge(docs, more) {
  const all = new Map(docs.map((d) => [d.id, d])), taken = new Map()
  for (const m of more.map(clean).filter(Boolean)) { const have = all.get(m.id); if (have && have.edited >= m.edited) continue; all.set(m.id, m); taken.set(m.id, m) }
  return { docs: [...all.values()], taken: [...taken.values()] }
}

const cell = (v) => { let s = String(v); if (/^[=+\-@\t\r]/.test(s) && !/^-?[\d.]+$/.test(s)) s = "'" + s; return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s } // a name that starts with = must not run in a spreadsheet
export function csv(docs, sign, places) {
  const n = (v, c) => (v / 10 ** places(c)).toFixed(places(c)), rows = [['Kind', 'Number', 'Date', 'Due', 'Customer', 'State', 'Paid on', 'Currency', 'Before tax', 'Tax', 'Total', 'Still open']]
  for (const d of [...docs].sort((a, b) => a.date.localeCompare(b.date) || a.made - b.made)) { const c = count(d, sign); rows.push([d.kind, d.no, d.date, d.kind === 'invoice' ? d.due : '', d.to.split('\n')[0], state(d), d.paidOn, d.currency, n(c.total - c.tax, d.currency), n(c.tax, d.currency), n(c.total, d.currency), n(d.kind === 'invoice' ? c.due : 0, d.currency)]) }
  return '\ufeff' + rows.map((r) => r.map(cell).join(',')).join('\r\n') + '\r\n'
}
