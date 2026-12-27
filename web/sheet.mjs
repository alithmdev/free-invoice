// Sets an invoice on real pages. The screen, the printer and the PDF all draw this one list.
// Sizes are points (72 to the inch), measured from the top left corner.
import { setter } from './lines.mjs'
import { count, show, coins } from './money.mjs'
import { state } from './book.mjs'
import { paper as words } from './words.mjs'

export const PAPER = { letter: [612, 792], a4: [595.28, 841.89] }
export const FACES = { text: ['sans', 'viet', 'more'], bold: ['sans-b', 'viet-b', 'more-b'] }
const INK = '#1c2030', SOFT = '#5c6274', LINE = '#d9dce6', M = 50
const tidy = (s) => String(s ?? '').normalize('NFC').replace(/\t/g, '  ').replace(/[^\S\n ]/g, ' ').replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, '')
const light = (h) => [1, 3, 5].reduce((s, i, k) => { const v = parseInt(h.slice(i, i + 2), 16) / 255; return s + [.2126, .7152, .0722][k] * (v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4) }, 0)
/** A color somebody picked is darkened until white letters on it can be read. */
export function readable(h) { while (1.05 / (light(h) + .05) < 4.5) h = '#' + [1, 3, 5].map((i) => Math.floor(parseInt(h.slice(i, i + 2), 16) * .94).toString(16).padStart(2, '0')).join(''); return h }
export const longDate = (iso, lang) => { if (!iso) return ''; const [y, m, d] = iso.split('-').map(Number); return new Intl.DateTimeFormat(lang, { dateStyle: 'long' }).format(new Date(y, m - 1, d)) }

export function setPages(doc, fonts, { lang = 'en-US', logo = null } = {}) {
  const [w, h] = PAPER[doc.paper] ?? PAPER.letter, set = setter(fonts, FACES), W = words[doc.kind], c = count(doc), color = readable(doc.color), money = (v) => show(v, doc.currency, lang)
  const pages = [[]], tree = [], end = h - M - 16; let y = M
  const node = (tag = 'P') => tree.push({ tag }) - 1
  const lines = (text, width, size, face = 'text', ink = INK) => tidy(text).split('\n').flatMap((t) => (t.trim() ? set.lines([{ text: t, face, size, color: ink }], width, 'ltr') : [{ w: 0, runs: [], size }]))
  const put = (id, line, x, at, right = null) => { for (const r of line.runs) pages.at(-1).push({ ...r, id, x: (right === null ? x : right - line.w) + r.dx, y: at }) }
  const box = (x, at, bw, bh, ink) => pages.at(-1).push({ box: true, x, y: at, w: bw, h: bh, color: ink })
  const next = () => { pages.push([]); y = M }
  /** Lines of text one below the other. Goes on to the next page when it has to. */
  const flow = (text, x, width, size, { face, ink, lead = 1.42, tag } = {}) => { const id = node(tag); for (const l of lines(text, width, size, face, ink)) { if (y + size * lead > end) next(); y += size * lead; put(id, l, x, y - size * .38) } }

  // Who it is from, and what it is.
  let left = y
  if (logo) { const k = Math.min(170 / logo.w, 58 / logo.h), lw = logo.w * k, lh = logo.h * k; pages[0].push({ img: logo, x: M, y, w: lw, h: lh }); left += lh + 12 }
  const top = y; y = left
  const [name = '', ...rest] = tidy(doc.from).trim().split('\n')
  if (name) flow(name, M, w * .5, logo ? 11 : 16, { face: 'bold' })
  if (rest.length) { y += 2; flow(rest.join('\n'), M, w * .5, 9.5, { ink: SOFT }) }
  left = y; y = top
  { const id = node('H1'), [t] = lines(W.title, 220, 25, 'bold', color); put(id, t, 0, y + 20, w - M); y += 28; const n = node(); for (const l of lines(doc.no, 220, 10.5, 'text', INK)) { y += 15; put(n, l, 0, y, w - M) } }
  y = Math.max(left, y) + 26

  // Who it is for, and the dates.
  const from = y; { const id = node('H2'); put(id, lines(W.to, 200, 9, 'text', SOFT)[0], M, y + 8); y += 13 }
  const [who = '', ...where] = tidy(doc.to).trim().split('\n'); if (who) flow(who, M, w * .5, 11, { face: 'bold' }); if (where.length) flow(where.join('\n'), M, w * .5, 9.5)
  const down = y; y = from
  const facts = [[W.date, longDate(doc.date, lang)], doc.kind !== 'receipt' && [W.due, longDate(doc.due, lang)]].filter((f) => f && f[1])
  for (const [a, b] of facts) { const id = node(); put(id, lines(a, 90, 9.5, 'text', SOFT)[0], w - M - 200, y + 8); put(id, lines(b, 130, 9.5)[0], 0, y + 8, w - M); y += 16 }
  y = Math.max(down, y) + 24

  // The table. Its head comes again on every page.
  const col = { amount: w - M, price: w - M - 92, qty: w - M - 178 }, wide = col.qty - 52 - M
  const head = () => { const id = node(); put(id, lines(words.item, 200, 9, 'bold', color)[0], M, y + 9); put(id, lines(words.qty, 60, 9, 'bold', color)[0], 0, y + 9, col.qty); put(id, lines(words.price, 80, 9, 'bold', color)[0], 0, y + 9, col.price); put(id, lines(words.amount, 80, 9, 'bold', color)[0], 0, y + 9, col.amount); y += 16; box(M, y, w - 2 * M, 1.2, color); y += 1 }
  head()
  doc.items.forEach((it, k) => {
    if (!it.text.trim() && !it.price.trim()) return
    const text = lines(it.text.trim() || ' ', wide, 10), tall = text.length * 14 + 11; if (y + Math.min(tall, 200) > end) { next(); head() }
    const id = node(), at = y + 16; let row = at
    text.forEach((l, i) => { if (row > end) { next(); head(); row = y + 16 } put(id, l, M, row); if (!i) { const q = it.qty.trim() || '1', p = c.rows[k]; put(id, lines(q, 70, 10)[0] ?? { runs: [] }, 0, row, col.qty); put(id, lines(p.price === null ? '' : money(p.price), 100, 10)[0], 0, row, col.price); put(id, lines(money(p.sum), 100, 10)[0], 0, row, col.amount) } row += 14 })
    y = row - 14 + 9; box(M, y, w - 2 * M, .6, LINE)
  })
  y += 12

  // What it adds up to. Stays together on one page.
  const percent = (s) => s.trim().replace(/\s*%$/, '') + '%'
  const sums = []; const plain = c.cut || c.tax || c.extra; if (plain) sums.push([words.sub, money(c.sum)])
  if (c.cut) sums.push([/%/.test(doc.discount) ? `${words.discount} (${percent(doc.discount)})` : words.discount, '-' + money(c.cut)]); if (c.extra) sums.push([doc.extraName.trim() || words.extra, money(c.extra)]); if (c.tax) sums.push([`${doc.taxName.trim() || words.tax} (${percent(doc.taxRate)})`, money(c.tax)])
  const settled = doc.kind === 'invoice' && c.paid !== 0; if (settled) sums.push([words.total, money(c.total)], [words.paid, '-' + money(c.paid)])
  if (y + sums.length * 17 + 46 > end) next()
  const X = w - M - 232
  for (const [a, b] of sums) { const id = node(); put(id, lines(a, 130, 10, 'text', SOFT)[0], X + 12, y + 10); put(id, lines(b, 110, 10)[0], 0, y + 10, w - M - 12); y += 17 }
  y += 5; box(X, y, 232, 30, color)
  { const id = node('H2'), big = lines(money(settled ? c.due : c.total), 170, 14, 'bold', '#ffffff')[0]; put(id, lines(settled ? words.due : W.total, 110, 11, 'bold', '#ffffff')[0], X + 12, y + 19.5); put(id, big, 0, y + 20.2, w - M - 12) }
  y += 30
  if (state(doc) === 'paid') { // the stamp
    const t = lines(doc.paidOn ? `${words.stamp} ${longDate(doc.paidOn, lang)}` : words.stamp, 220, 12, 'bold', '#b3261e')[0], bw = t.w + 22; for (const [a, b, e, f] of [[0, 0, bw, 1.6], [0, 24.4, bw, 1.6], [0, 0, 1.6, 26], [bw - 1.6, 0, 1.6, 26]]) box(M + a, y - 28 + b, e, f, '#b3261e'); put(node(), t, M + 11, y - 10.6)
  }
  y += 22
  for (const [title, text] of [[words.pay, doc.kind === 'invoice' && !(settled && c.due <= 0) ? doc.pay : ''], [words.note, doc.note]]) if (text && text.trim()) { if (y + 44 > end) next(); flow(title, M, w - 2 * M, 9, { ink: SOFT, tag: 'H2' }); y += 1; flow(text.trim(), M, w - 2 * M, 10); y += 12 }

  if (pages.length > 1) { const last = pages.length; pages.forEach((p, i) => { const id = node(), l = lines(words.page(doc.no, i + 1, last), w - 2 * M, 8.5, 'text', SOFT)[0]; for (const r of l.runs) p.push({ ...r, id, x: M + r.dx, y: h - 32 }) }) }
  return { pages, w, h, tree, want: [...set.want], lost: [...set.lost] }
}

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]), n = (v) => +v.toFixed(2)
export function svg(p, i, label) {
  return `<svg viewBox="0 0 ${p.w} ${p.h}" role="img" aria-label="${esc(label)}">` + p.pages[i].map((t) => t.img ? `<image x="${n(t.x)}" y="${n(t.y)}" width="${n(t.w)}" height="${n(t.h)}" href="${esc(t.img.url)}"/>` : t.box ? `<rect x="${n(t.x)}" y="${n(t.y)}" width="${n(t.w)}" height="${n(t.h)}" fill="${t.color}"/>` : `<text x="${n(t.x)}" y="${n(t.y)}" font-family="r-${t.font}" font-size="${n(t.size)}" fill="${t.color}" xml:space="preserve"${t.rtl ? ' direction="rtl" text-anchor="end" unicode-bidi="bidi-override"' : ''}>${esc(t.text)}</text>`).join('') + '</svg>'
}
/** "INV-0001 Willow Cafe", safe as a file name on every computer. */
export const fileName = (doc) => `${doc.no} ${doc.to.trim().split('\n')[0]}`.replace(/[\\/:*?"<>|\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 90).replace(/[. ]+$/, '') || doc.kind
