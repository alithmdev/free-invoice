// Sets an invoice on real pages. The screen, the printer and the PDF all draw this one list.
// Sizes are points (72 to the inch), measured from the top left corner.
import { setter } from './lines.mjs'
import { count, read, show, coins } from './money.mjs'
import { state, isDate, langOf, named } from './book.mjs'
import { paper } from './words.mjs'

export const PAPER = { letter: [612, 792], a4: [595.28, 841.89] }
export const FACES = { text: ['sans', 'viet', 'more'], bold: ['sans-b', 'viet-b', 'more-b'] }
const INK = '#1c2030', SOFT = '#5c6274', LINE = '#d9dce6', M = 50
const tidy = (s) => String(s ?? '').normalize('NFC').replace(/\t/g, '  ').replace(/[^\S\n ]/g, ' ').replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, '')
const light = (h) => [1, 3, 5].reduce((s, i, k) => { const v = parseInt(h.slice(i, i + 2), 16) / 255; return s + [.2126, .7152, .0722][k] * (v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4) }, 0)
/** A color somebody picked is darkened until white letters on it can be read. */
export function readable(h) { if (typeof h !== 'string' || !/^#[0-9a-f]{6}$/i.test(h)) return INK; while (1.05 / (light(h) + .05) < 4.5) h = '#' + [1, 3, 5].map((i) => Math.floor(parseInt(h.slice(i, i + 2), 16) * .94).toString(16).padStart(2, '0')).join(''); return h }
export const longDate = (iso, lang) => { if (!isDate(iso)) return ''; const [y, m, d] = iso.split('-').map(Number); return new Intl.DateTimeFormat(lang, { dateStyle: 'long' }).format(new Date(y, m - 1, d)) }

const spaced = (s) => s.replace(/[\u00a0\u202f]/g, ' ')
/** A typed number written the way of a language: 1.5 is 1,5 in German. Anything else stays as typed. */
const written = (text, lang) => { const v = /^-?[\d.,]+$/.test(text) ? read(text, 3) : null; return v === null ? text : spaced(new Intl.NumberFormat(lang, { maximumFractionDigits: 3 }).format(v / 1000)) }
/** How dates, numbers and money are written on this sheet. An English one is written the browser's way. */
export const localeOf = (doc, english = 'en-US') => paper[langOf(doc)].locale ?? english

export function setPages(doc, fonts, { lang = 'en-US', logo = null } = {}) {
  const words = paper[langOf(doc)], other = !!words.locale
  lang = localeOf(doc, lang)
  const [w, h] = PAPER[doc.paper] ?? PAPER.letter, set = setter(fonts, FACES), W = words[doc.kind], c = count(doc), color = readable(doc.color), money = (v) => show(v, doc.currency, lang)
  const pages = [[]], tree = [], end = h - M - 16; let y = M, page = 0
  const node = (tag = 'P') => tree.push({ tag }) - 1
  const lines = (text, width, size, face = 'text', ink = INK) => tidy(text).split('\n').flatMap((t) => (t.trim() ? set.lines([{ text: t, face, size, color: ink }], width, 'ltr') : [{ w: 0, runs: [], size }]))
  const put = (id, line, x, at, right = null) => { for (const r of line.runs) pages[page].push({ ...r, id, x: (right === null ? x : right - line.w) + r.dx, y: at }) }
  const box = (x, at, bw, bh, ink) => pages[page].push({ box: true, x, y: at, w: bw, h: bh, color: ink })
  const next = () => { if (!pages[++page]) pages.push([]); y = M }
  // Two columns side by side: go back to where the first one started, then on from the one that ends lower.
  const here = () => ({ page, y }), go = (p) => { page = p.page; y = p.y }, lower = (a, b) => (a.page > b.page || (a.page === b.page && a.y > b.y) ? a : b)
  /** All of it on one line, in smaller letters when it is long. Only what is still too wide at 6 points takes more lines. */
  const fit = (text, width, size, face, ink) => { const t = tidy(text).replace(/\n/g, ' '), one = lines(t, 1e9, size, face, ink); return one[0].w <= width ? one : lines(t, width, Math.max(6, size * width / one[0].w), face, ink) }
  /** Lines of text one below the other. Goes on to the next page when it has to. */
  const flow = (text, x, width, size, { face, ink, lead = 1.42, tag } = {}) => { const id = node(tag); for (const l of lines(text, width, size, face, ink)) { if (y + size * lead > end) next(); y += size * lead; put(id, l, x, y - size * .38) } }

  // Who it is from, and what it is.
  const half = Math.min(w * .5, w - 2 * M - 208), side = w - 2 * M - half - 12 // the left column stops before the dates, the number before the left column
  const top = here()
  if (logo) { const k = Math.min(170 / logo.w, 58 / logo.h), lw = logo.w * k, lh = logo.h * k; pages[0].push({ img: logo, x: M, y, w: lw, h: lh }); y += lh + 12 }
  const [name = '', ...rest] = tidy(doc.from).trim().split('\n')
  if (name) flow(name, M, half, logo ? 11 : 16, { face: 'bold' })
  if (rest.length) { y += 2; flow(rest.join('\n'), M, half, 9.5, { ink: SOFT }) }
  const left = here(); go(top)
  { const id = node('H1'), [t] = lines(W.title, side, 25, 'bold', color); put(id, t, 0, y + 20, w - M); y += 28; const n = node(); for (const l of lines(doc.no, side, 10.5, 'text', INK)) { if (y + 15 > end) next(); y += 15; put(n, l, 0, y, w - M) } }
  go(lower(left, here())); y += 26

  // Who it is for, and the dates.
  if (y + 40 > end) next()
  const from = here(); { const id = node('H2'); put(id, lines(W.to, 200, 9, 'text', SOFT)[0], M, y + 8); y += 13 }
  const [who = '', ...where] = tidy(doc.to).trim().split('\n'); if (who) flow(who, M, half, 11, { face: 'bold' }); if (where.length) flow(where.join('\n'), M, half, 9.5)
  const down = here(); go(from)
  const facts = [[W.date, longDate(doc.date, lang)], doc.kind !== 'receipt' && [W.due, longDate(doc.due, lang)]].filter((f) => f && f[1])
  for (const [a, b] of facts) { const id = node(); put(id, lines(a, 90, 9.5, 'text', SOFT)[0], w - M - 200, y + 8); put(id, lines(b, 130, 9.5)[0], 0, y + 8, w - M); y += 16 }
  go(lower(down, here())); y += 24
  if (y + 42 > end) next() // the head of the table never stands without its first line

  // The table. Its head comes again on every page.
  const col = { amount: w - M, price: w - M - 92, qty: w - M - 178 }, wide = col.qty - 52 - M
  const head = () => { const id = node(); put(id, lines(words.item, 200, 9, 'bold', color)[0], M, y + 9); put(id, lines(words.qty, 60, 9, 'bold', color)[0], 0, y + 9, col.qty); put(id, lines(words.price, 80, 9, 'bold', color)[0], 0, y + 9, col.price); put(id, lines(words.amount, 80, 9, 'bold', color)[0], 0, y + 9, col.amount); y += 16; box(M, y, w - 2 * M, 1.2, color); y += 1 }
  head()
  doc.items.forEach((it, k) => {
    if (!it.text.trim() && !it.price.trim()) return
    const p = c.rows[k], cells = [[lines(it.text.trim() || ' ', wide, 10), M, null], [fit(other ? written(it.qty.trim() || '1', lang) : it.qty.trim() || '1', 44, 10), 0, col.qty], [fit(p.price === null ? '' : money(p.price), 78, 10), 0, col.price], [fit(money(p.sum), 84, 10), 0, col.amount]]
    const many = Math.max(...cells.map(([l]) => l.length)); if (y + Math.min(many * 14 + 11, 200) > end) { next(); head() }
    const id = node(); let row = y + 16
    for (let i = 0; i < many; i++, row += 14) { if (row > end) { next(); head(); row = y + 16 } for (const [l, x, right] of cells) if (l[i]) put(id, l[i], x, row, right) }
    y = row - 14 + 9; box(M, y, w - 2 * M, .6, LINE)
  })
  y += 12

  // What it adds up to. Stays together on one page.
  const percent = (s) => { const t = s.trim().replace(/\s*%$/, ''), v = other ? read(t, 3) : null; return v === null ? t + '%' : spaced(new Intl.NumberFormat(lang, { style: 'percent', maximumFractionDigits: 3 }).format(v / 100000)) }
  const sums = []; const plain = c.cut || c.tax || c.extra; if (plain) sums.push([words.sub, money(c.sum)])
  if (c.cut) sums.push([/%/.test(doc.discount) ? `${words.discount} (${percent(doc.discount)})` : words.discount, '-' + money(c.cut)]); if (c.extra) sums.push([named(doc, 'extraName').trim() || words.extra, money(c.extra)]); if (c.tax) sums.push([`${named(doc, 'taxName').trim() || words.tax} (${percent(doc.taxRate)})`, money(c.tax)])
  const settled = doc.kind === 'invoice' && c.paid !== 0; if (settled) sums.push([words.total, money(c.total)], [words.paid, '-' + money(c.paid)])
  // A long name of a tax or a cost goes on to more lines beside its amount.
  const rows = sums.map(([a, b]) => { const value = fit(b, 130, 10); return [lines(a, 196 - value[0].w, 10, 'text', SOFT), value] })
  if (y + rows.reduce((n, [label]) => n + 4 + label.length * 13, 0) + 46 > end) next()
  const X = w - M - 232
  for (const [label, value] of rows) { const id = node(), k = label.length; for (let i = 0; i < k; i++) { if (y + 17 > end) next(); if (label[i]) put(id, label[i], X + 12, y + 10); if (!i) put(id, value[0], 0, y + 10, w - M - 12); y += i === k - 1 ? 17 : 13 } }
  if (y + 35 > end) next()
  y += 5; box(X, y, 232, 30, color)
  { const id = node('H2'), [label] = fit(settled ? words.due : W.total, 90, 11, 'bold', '#ffffff'), [big] = fit(money(settled ? c.due : c.total), 198 - label.w, 14, 'bold', '#ffffff'); put(id, label, X + 12, y + 19.5); put(id, big, 0, y + 20.2, w - M - 12) }
  y += 30
  if (state(doc) === 'paid') { // the stamp
    const stamp = words[doc.kind].stamp ?? words.stamp, t = fit(doc.paidOn ? `${stamp} ${longDate(doc.paidOn, lang)}` : stamp, 220, 12, 'bold', '#b3261e')[0], bw = t.w + 22; for (const [a, b, e, f] of [[0, 0, bw, 1.6], [0, 24.4, bw, 1.6], [0, 0, 1.6, 26], [bw - 1.6, 0, 1.6, 26]]) box(M + a, y - 28 + b, e, f, '#b3261e'); put(node(), t, M + 11, y - 10.6)
  }
  y += 22
  for (const [title, text] of [[words.pay, doc.kind === 'invoice' && !(settled && c.due <= 0) ? doc.pay : ''], [words.note, doc.note]]) if (text && text.trim()) { if (y + 44 > end) next(); flow(title, M, w - 2 * M, 9, { ink: SOFT, tag: 'H2' }); y += 1; flow(text.trim(), M, w - 2 * M, 10); y += 12 }

  if (pages.length > 1) { const last = pages.length; pages.forEach((p, i) => { const id = node(), l = fit(words.page(doc.no.length > 60 ? doc.no.slice(0, 60) + '…' : doc.no, i + 1, last), w - 2 * M, 8.5, 'text', SOFT)[0]; for (const r of l.runs) p.push({ ...r, id, x: M + r.dx, y: h - 32 }) }) }
  return { pages, w, h, tree, want: [...set.want], lost: [...set.lost] }
}

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]), n = (v) => +v.toFixed(2)
export function svg(p, i, label) {
  return `<svg viewBox="0 0 ${p.w} ${p.h}" role="img" aria-label="${esc(label)}">` + p.pages[i].map((t) => t.img ? `<image x="${n(t.x)}" y="${n(t.y)}" width="${n(t.w)}" height="${n(t.h)}" href="${esc(t.img.url)}"/>` : t.box ? `<rect x="${n(t.x)}" y="${n(t.y)}" width="${n(t.w)}" height="${n(t.h)}" fill="${esc(t.color)}"/>` : `<text x="${n(t.x)}" y="${n(t.y)}" font-family="r-${esc(t.font)}" font-size="${n(t.size)}" fill="${esc(t.color)}" xml:space="preserve"${t.rtl ? ' direction="rtl" text-anchor="end" unicode-bidi="bidi-override"' : ''}>${esc(t.text)}</text>`).join('') + '</svg>'
}
/** "INV-0001 Willow Cafe", safe as a file name on every computer. */
export const fileName = (doc) => `${doc.no} ${doc.to.trim().split('\n')[0]}`.replace(/[\\/:*?"<>|\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 90).replace(/[. ]+$/, '') || (paper[langOf(doc)].locale ? paper[langOf(doc)][doc.kind].title : doc.kind)
/** What the PDF says about itself. */
export const pdfInfo = (doc) => ({ title: `${paper[langOf(doc)][doc.kind].title} ${doc.no}`, author: doc.from.trim().split('\n')[0], lang: langOf(doc) })
