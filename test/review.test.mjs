import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { read, count, coins } from '../web/money.mjs'
import * as B from '../web/book.mjs'
import { openFont } from '../web/sfnt.mjs'
import { setPages, svg, longDate, readable } from '../web/sheet.mjs'
import { toPdf } from '../web/pdf.mjs'

const doc = (o = {}) => ({ ...B.fresh([], 'invoice', {}, '2026-12-28'), ...o }), it = (qty, price, tax = true, text = 'x') => ({ text, qty, price, tax })
const sent = (o) => doc({ status: 'sent', due: '2026-12-01', items: [it('1', '100')], to: 'Ada', ...o })

test('an invoice with nothing left to pay is never late', () => {
  for (const d of [sent({ paid: '100' }), sent({ paid: '150' }), sent({ items: [it('1', '0')] })]) {
    assert.equal(B.state(d, '2026-12-28'), 'sent')
    assert.ok(!B.csv([d], '.', coins).includes(',late,'))
  }
  assert.equal(B.state(sent({ paid: '99.99' }), '2026-12-28'), 'late')
})

test('a paid invoice that then costs more: the money received stays, the rest is owed', () => {
  const d = sent(); B.mark(d, 'paid'); assert.equal(count(d).due, 0); assert.equal(B.state(d, '2026-12-28'), 'paid')
  d.items[0].price = '150'
  assert.deepEqual([count(d).paid, count(d).due], [10000, 5000]); assert.equal(B.state(d, '2026-12-28'), 'late'); assert.deepEqual(B.owed([d]), { USD: 5000 })
  assert.ok(B.csv([d], '.', coins).includes(',late,,USD,150.00,0.00,150.00,50.00'))
  d.items[0].price = '100'; assert.equal(B.state(d, '2026-12-28'), 'paid')
})

test('marking it sent again does not keep a payment nobody typed', () => {
  const d = sent({ paid: '30' }); B.mark(d, 'paid'); assert.equal(count(d).paid, 10000); B.mark(d, 'sent'); assert.deepEqual([d.paid, count(d).paid], ['30', 3000])
  const e = sent(); B.mark(e, 'paid'); B.mark(e, 'sent'); assert.equal(count(e).paid, 0)
  // changed after it was paid: what had arrived by then did arrive
  const f = sent(); B.mark(f, 'paid'); f.items[0].price = '150'; B.mark(f, 'draft'); assert.equal(count(f).paid, 10000); B.mark(f, 'paid'); assert.equal(count(f).paid, 15000)
})

test('a paid invoice from an older book is paid at the total it has when opened', () => {
  const { got, ...old } = sent({ status: 'paid', paidOn: '2026-12-02' })
  assert.equal(B.clean(old).got, '100.00')
  const d = B.settled(old); d.items[0].price = '150'
  assert.deepEqual([count(d).paid, count(d).due], [10000, 5000])
})

test('half an hour is not twelve hours', () => {
  for (const t of ['1/2', '1 1/2', '3⁄4', '½', '1½']) assert.equal(read(t, 3), null, t)
  assert.equal(count(doc({ items: [it('1/2', '40')] })).rows[0].bad, true)
  assert.equal(read('$45/hr', 2), 4500)
  assert.deepEqual(count(doc({ items: [it('1', '40')], taxRate: '1/2', discount: '1/4', extra: '1/2', paid: '1/2' })).odd, ['discount', 'taxRate', 'extra', 'paid'])
})

test('one customer paying too much does not lower what another owes, and currencies stay apart', () => {
  const alice = sent({ to: 'Alice', paid: '150' }), bob = sent({ to: 'Bob', items: [it('1', '50')] })
  assert.deepEqual(B.owed([alice, bob]), { USD: 5000 })
  assert.deepEqual(B.owed([alice, bob, sent({ to: 'Carol', currency: 'EUR' })]), { USD: 5000, EUR: 10000 })
  assert.deepEqual(B.owed([alice, sent({ to: 'Alice' })]), { USD: 5000 }) // her own credit still counts for her
})

test('a receipt is paid in full everywhere', () => {
  const r = B.again([], sent(), 'receipt')
  assert.deepEqual([count(r).paid, count(r).due], [10000, 0])
})

test('an amount in brackets is a credit', () => {
  for (const t of ['($25.00)', '$(25.00)', '(25)', ' (25.00) EUR']) assert.equal(read(t, 2), -2500, t)
  assert.equal(read('45 (2 hours)', 2) < 0, false)
  assert.equal(count(doc({ items: [it('1', '$100.00'), it('1', '($25.00)')] })).total, 7500)
})

const file = (o) => ({ id: 'abcd', currency: 'USD', items: [{ text: 'Repair', qty: '2', price: '75', tax: false }], ...o })
test('a copy with more than 500 lines keeps them all, a copy that is too big is refused', () => {
  const items = Array.from({ length: 501 }, () => it('1', '10', false))
  assert.equal(count(B.merge([], [file({ items })]).docs[0]).total, 501000)
  assert.throws(() => B.merge([], [file({ items: Array.from({ length: 2001 }, () => it('1', '10')) })]), RangeError)
  assert.throws(() => B.clean(file({ note: 'x'.repeat(100001) })), RangeError)
})

test('amounts in a copy are never dropped without a word', () => {
  const d = B.clean(file({ items: [{ text: 'Repair', qty: 2, price: 75, tax: false }], extra: 5 }))
  assert.equal(count(d).total, 15500)
  assert.equal(count(B.clean(file({ currency: 'JPY', items: [{ qty: 1, price: 1.234 }] }))).total, 1)
  for (const bad of [{ items: [{ qty: '1', price: { v: 1 } }] }, { items: [{ qty: '1', price: ['5'] }] }, { items: [{ qty: true }] }, { items: [{ price: 1e30 }] }, { items: { 0: {} } }, { items: ['x'] }, { items: [{ tax: 'no' }] }, { paid: {} }, { currency: 'euro' }, { price: 1, discount: [] }]) assert.throws(() => B.clean(file(bad)), RangeError, JSON.stringify(bad))
})

test('dates in a copy are real dates and real text', () => {
  const d = B.clean(file({ date: ['2026-12-28'], due: '2026-02-31', paidOn: '2028-02-29' }))
  assert.deepEqual([d.date, d.due, d.paidOn], ['', '', '2028-02-29'])
  assert.doesNotThrow(() => B.csv([d, B.clean(file({ id: 'efgh', date: ['2026-12-27'] }))], '.', coins))
  assert.doesNotThrow(() => B.csv([doc({ date: ['2026-12-28'] }), doc({ date: ['2026-12-27'] })], '.', coins)) // one that 0.2.0 let in
})

test('a copy can bring in only a plain color, a PNG or JPEG picture, and text ids', () => {
  const d = B.clean(file({ id: ['abcd'], color: ['#112233'], logo: 'data:image/svg+xml;base64,AAAA' }))
  assert.deepEqual([typeof d.id, d.color, d.logo], ['string', '#27318b', null])
  assert.equal(B.clean(file({ logo: 'data:image/png;base64,AAAA' })).logo, 'data:image/png;base64,AAAA')
})

const fonts = Object.fromEntries(['sans', 'sans-b', 'viet', 'viet-b', 'more', 'more-b'].map((n) => [n, openFont(new Uint8Array(fs.readFileSync(new URL(`../web/fonts/${n}.ttf`, import.meta.url))), n)]))
const texts = (s) => s.pages.flat().filter((i) => i.text).map((i) => i.text).join(' ')
/** Nothing off the page, and no two pieces of text on top of each other. */
function clear(s) {
  for (const [n, p] of s.pages.entries()) {
    const t = p.filter((i) => i.text && i.text.trim())
    for (const a of t) assert.ok(a.x >= 40 && a.x + a.w <= s.w - 40 && a.y - a.size * .75 >= 25 && a.y <= s.h - 25, `off page ${n + 1}: ${a.text} at ${a.x.toFixed(1)}, ${a.y.toFixed(1)}`)
    for (let i = 0; i < t.length; i++) for (let k = i + 1; k < t.length; k++) { const a = t[i], b = t[k]; assert.ok(a.x + a.w <= b.x + .5 || b.x + b.w <= a.x + .5 || a.y + a.size * .2 <= b.y - b.size * .72 + .5 || b.y + b.size * .2 <= a.y - a.size * .72 + .5, `page ${n + 1}: "${a.text}" is over "${b.text}" (${a.x.toFixed(0)},${a.y.toFixed(0)} and ${b.x.toFixed(0)},${b.y.toFixed(0)})`) }
  }
}
const page = (o) => doc({ from: 'Pine Row Gardens\n12 Pine Row', to: 'Willow Cafe\n4 Mill Lane', items: [it('3', '45', true, 'Hedge trimming')], ...o })
const both = (f) => { for (const paper of ['letter', 'a4']) f(paper) }

test('a long name of a tax or a cost is printed whole', () => both((paper) => {
  const s = setPages(page({ paper, taxRate: '8.25', taxName: 'State sales tax\nCounty sales tax', extra: '5', extraName: 'Delivery to the far end of the county with two people and a trailer' }), fonts), t = texts(s)
  for (const w of ['State', 'County', '(8.25%)', 'trailer']) assert.ok(t.includes(w), w)
  clear(s)
}))
test('a date that is not one prints nothing and does not stop the page', () => {
  for (const d of ['2026-02-29', '2026-12-28T00:00:00Z', ['2026-12-28'], 'soon']) assert.equal(longDate(d, 'en-US'), '', String(d))
  assert.equal(longDate('2028-02-29', 'en-US'), 'February 29, 2028')
})
test('huge amounts and quantities keep every digit and stay in their columns', () => both((paper) => {
  const s = setPages(page({ paper, items: [it('1', '1234567890123.45', true, 'A very large thing with a description that runs the whole width of its column'), it('123456789012', '12345.67', true, 'Many')], paid: '1' }), fonts), t = texts(s)
  for (const w of ['$1,234,567,890,123.45', '123456789012', '$1.00']) assert.ok(t.includes(w), w + ' in ' + t)
  assert.equal(t.split('$1,234,567,890,123.45').length, 3) // price and amount of the first line
  clear(s)
}))
test('the balance does not cover its label', () => both((paper) => {
  const s = setPages(page({ paper, items: [it('1', '12345678901234.56')], paid: '1' }), fonts)
  assert.ok(texts(s).includes('$12,345,678,901,233.56')); clear(s)
}))
test('an opened book cannot put anything into the page on screen', () => {
  assert.equal(readable('#112233" data-probe="yes'), '#1c2030'); assert.equal(readable(undefined), '#1c2030')
  const s = setPages(page({ color: '#112233" data-probe="yes', from: '"><script>x</script>' }), fonts)
  assert.doesNotMatch(svg(s, 0, '"><b'), /data-probe="|<script|<b/)
  s.pages[0][0].color = '"><b'; assert.doesNotMatch(svg(s, 0, 'x'), /<b/)
})
test('long addresses: nothing over the footer, over other text or off the page', () => both((paper) => {
  for (const rows of [30, 36, 38, 40, 42, 44, 46, 60, 120]) {
    const logo = { w: 170, h: 27, url: '', bytes: new Uint8Array(1) }, s = setPages(page({ paper, from: 'A', to: 'B' + '\nX'.repeat(rows) }), fonts, { logo })
    clear(s)
    s.pages.forEach((p, i) => { const head = p.find((r) => r.text === 'What'); if (head) assert.ok(p.some((r) => r.text?.startsWith('Hedge')), `${rows} lines: the head of the table is alone on page ${i + 1}`) })
    const long = setPages(page({ paper, from: 'Me\n' + 'Street with a rather long name in it that runs on and on and on\n'.repeat(rows), to: 'B' }), fonts)
    clear(long)
  }
}))
test('a very long invoice number stays on the pages', () => both((paper) => {
  for (const no of [Array.from({ length: 48 }, (_, i) => i + 1).join('\n'), 'INV-' + '1234567890'.repeat(40)]) {
    const s = setPages(page({ paper, no, from: 'A long name of a company that does many things for many people in many places', items: Array.from({ length: 40 }, () => it('1', '1')) }), fonts); clear(s)
  }
}))
test('the title and the author of the PDF are written as they are', async () => {
  const s = setPages(page(), fonts), b = Buffer.from(await toPdf(s, fonts, { title: 'Invoice @0@', author: 'Garage @123@' })).toString('latin1')
  assert.ok(b.includes('/Title (Invoice @0@)') && b.includes('/Author (Garage @123@)'))
  // and links still get their numbers
  s.pages[0].find((r) => r.text).href = 'https://example.com/@7@'
  assert.match(Buffer.from(await toPdf(s, fonts)).toString('latin1'), /\/URI\(https:\/\/example\.com\/@7@\)>>\/StructParent 1>>/)
})

test('two windows: each automatic number is given once', () => {
  const first = doc({ no: 'INV-0009', made: 1 }), a = { ...B.fresh([first], 'invoice'), edited: 5 }, b = { ...B.fresh([first], 'invoice'), edited: 6 }
  assert.equal(a.no, b.no)
  const one = B.place([first], a, undefined, true), two = B.place([first, one.doc], b, undefined, true)
  assert.deepEqual([one.doc.no, two.doc.no, two.why], ['INV-0010', 'INV-0011', null])
  assert.equal(B.place([first, one.doc], { ...b, no: 'INV-0009' }, undefined, false).doc.no, 'INV-0009') // typed by hand: allowed
  assert.equal(B.nextNo([doc({ kind: 'estimate', no: 'INV-0001' })], 'invoice'), 'INV-0002')
})
test('two windows: the later change of one invoice is kept beside the first', () => {
  const was = sent({ edited: 10 }), theirs = { ...was, to: 'Theirs', edited: 20 }, mine = { ...was, to: 'Mine', edited: 30 }
  assert.deepEqual(B.place([was], mine, 10, false), { doc: mine, why: null })
  const kept = B.place([theirs], mine, 10, false)
  assert.equal(kept.why, 'kept'); assert.notEqual(kept.doc.id, was.id); assert.deepEqual([kept.doc.to, kept.doc.status, kept.doc.no], ['Mine', 'draft', was.no]); assert.deepEqual(B.owed([theirs, kept.doc]), B.owed([theirs]))
  const gone = B.place([], mine, 10, false); assert.equal(gone.why, 'revived'); assert.notEqual(gone.doc.id, was.id)
  const paid = { ...mine }; B.mark(paid, 'paid'); assert.equal(B.place([theirs], paid, 10, false).doc.paid, '100.00') // money marked received stays written down
})

// A book as 0.2.0 saved it, made up. The numbers are what 0.2.0 showed.
const v020 = (id, o) => ({ id, made: 1, edited: 1, kind: 'invoice', no: id, date: '2026-12-01', due: '2026-12-15', from: 'Me', to: id, items: [{ text: 'Work', qty: '2', price: '150.50', tax: true }], discount: '', taxName: 'Tax', taxRate: '', extraName: 'Shipping', extra: '', paid: '', status: 'sent', paidOn: '', note: '', pay: '', paper: 'letter', currency: 'USD', color: '#27318b', logo: null, ...o })
const OLD = [
  v020('aaaa', { taxRate: '8.25%', discount: '10%', extra: '5', paid: '100' }), v020('bbbb', { status: 'draft' }), v020('cccc', { status: 'paid', paidOn: '2026-12-10', paid: '50', taxRate: '7' }),
  v020('dddd', { currency: 'JPY', items: [{ text: 'a', qty: '3', price: '1.500', tax: true }] }), v020('eeee', { kind: 'estimate' }), v020('ffff', { kind: 'receipt', status: 'paid', paidOn: '2026-12-02' }),
  v020('gggg', { currency: 'EUR', due: '2027-01-30', items: [{ text: 'a', qty: '', price: '1,234.56', tax: false }], discount: '34.56' }),
]
test('a 0.2.0 book opens with the same totals', () => {
  const { docs } = B.merge([], structuredClone(OLD))
  for (const list of [docs, OLD.map((d) => B.settled(d))]) {
    assert.deepEqual(list.map((d) => count(d).total), [29825, 30100, 32207, 4500, 30100, 30100, 120000])
    assert.deepEqual(list.map((d) => count(d).due), [19825, 30100, 0, 4500, 30100, 0, 120000])
    assert.deepEqual(list.map((d) => B.state(d, '2026-12-28')), ['late', 'draft', 'paid', 'late', 'sent', 'paid', 'sent'])
    assert.deepEqual(B.owed(list), { USD: 19825, JPY: 4500, EUR: 120000 })
  }
  assert.deepEqual(docs.map((d) => d.items), OLD.map((d) => d.items))
})

test('a change that another window has saved already is not saved a second time', () => {
  const d = { ...B.fresh([], 'invoice'), edited: 1000.25 }, mine = { ...d, note: 'last words', edited: 2000.75 }
  // the closing window left `mine` behind, another window stored it, and then the closing window's own save arrives
  const r = B.place([mine], mine, d.edited, false)
  assert.equal(r.why, null); assert.equal(r.doc.id, d.id); assert.equal(r.doc.note, 'last words')
  // the same when it was kept beside a newer version, with an id of its own
  const beside = { ...mine, id: 'beside1' }; assert.equal(B.place([{ ...d, edited: 3000.5 }, beside], mine, d.edited, false).doc.id, 'beside1')
})
