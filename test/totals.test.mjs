import test from 'node:test'
import assert from 'node:assert/strict'
import { count, show, coins } from '../web/money.mjs'
import * as B from '../web/book.mjs'

const it = (qty, price, tax = true) => ({ text: 'x', qty, price, tax })
let n = 0
const doc = (o = {}) => ({ ...B.fresh([], 'invoice', {}, '2026-03-10'), id: 'doc' + ++n, made: n, status: 'sent', to: 'Ada', items: [it('1', '100')], ...o })
const sums = (billed, tax, total, paid, owed) => ({ billed, tax, total, paid, owed })
const of = (docs, year, currency = 'USD') => B.totals(docs).find((y) => y.year === year).books.find((b) => b.currency === currency)
const COLUMNS = ['billed', 'tax', 'total', 'paid', 'owed']

test('totals: sent and paid invoices by their date, without drafts and estimates', () => {
  const docs = [
    doc({ date: '2026-01-31', taxRate: '10' }), doc({ date: '2026-03-01', status: 'paid', got: '100.00' }), doc({ date: '2026-03-31', paid: '40' }),
    doc({ status: 'draft' }), doc({ kind: 'estimate' }), doc({ date: '2025-12-31' }), doc({ date: '' }),
  ]
  assert.deepEqual(B.totals(docs).map((y) => y.year), ['2026', '2025', ''])
  const y = of(docs, '2026')
  assert.deepEqual(y.all, sums(30000, 1000, 31000, 14000, 17000))
  assert.deepEqual(y.months, [['01', sums(10000, 1000, 11000, 0, 11000)], ['03', sums(20000, 0, 20000, 14000, 6000)]])
  assert.equal(y.receipts, null)
  assert.deepEqual([of(docs, '').all, of(docs, '').months], [sums(10000, 0, 10000, 0, 10000), []])
  assert.deepEqual(B.totals([doc({ status: 'draft' }), doc({ kind: 'estimate' })]), [])
})

test('totals: currencies are never added', () => {
  const docs = [doc(), doc({ currency: 'EUR' }), doc({ currency: 'JPY', items: [it('2', '1500')] })]
  assert.deepEqual(B.totals(docs)[0].books.map((b) => [b.currency, b.all.total]), [['EUR', 10000], ['JPY', 3000], ['USD', 10000]])
})

test('totals: what one customer paid too much comes off that customer only', () => {
  const docs = [doc({ date: '2025-11-01' }), doc({ date: '2026-02-01', paid: '130' }), doc({ to: 'Bob', date: '2026-02-02' }), doc({ to: 'Cy', date: '2026-04-01', items: [it('1', '(25)')] })]
  assert.equal(of(docs, '2025').all.owed, 7000) // Ada paid 30 too much on the later one
  assert.deepEqual(of(docs, '2026').all, sums(17500, 0, 17500, 13000, 10000))
  assert.deepEqual(B.owed(docs), { USD: 17000 })
})

test('totals: a receipt made from an invoice is not counted twice', () => {
  const paid = doc({ status: 'paid', got: '100.00' })
  const receipt = { ...B.again([paid], paid, 'receipt'), status: 'paid', date: '2026-04-01' }
  assert.equal(receipt.of, paid.id)
  assert.equal(of([paid, receipt], '2026').receipts, null)
  assert.deepEqual(of([paid, receipt], '2026').all, sums(10000, 0, 10000, 10000, 0))
  // its copy is for other money, and so is a receipt written by itself: their own line, never in the sums
  const second = { ...B.again([paid, receipt], receipt), status: 'paid', date: '2026-04-02', taxRate: '10' }
  assert.equal(second.of, undefined)
  const y = of([paid, receipt, second], '2026')
  assert.deepEqual([y.all, y.receipts], [sums(10000, 0, 10000, 10000, 0), sums(10000, 1000, 11000, 11000, 0)])
  assert.deepEqual(y.months.map(([m]) => m), ['03'])
  // when its invoice is gone or a draft again, the receipt is the only trace of the money
  for (const docs of [[receipt], [{ ...paid, status: 'draft' }, receipt]]) assert.equal(of(docs, '2026').receipts.total, 10000)
  assert.equal(B.again([], doc({ kind: 'estimate' }), 'receipt').of, undefined)
  assert.equal(B.again([], receipt, 'invoice').of, undefined)
})

test('totals: the link of a receipt comes through a copy of the book, and only as an id', () => {
  const file = (o) => ({ id: 'abcd', kind: 'receipt', items: [], ...o })
  assert.equal(B.clean(file({ of: 'mine1234' })).of, 'mine1234')
  for (const bad of [{ of: '<img src=x>' }, { of: ['mine1234'] }, { of: 5 }, { of: 'x'.repeat(41) }, {}]) assert.equal(B.clean(file(bad)).of, undefined, JSON.stringify(bad))
  assert.equal(B.clean(file({ kind: 'invoice', of: 'mine1234' })).of, undefined)
})

test('totals: 300 invoices in three currencies, the rows add up to the year exactly', () => {
  let seed = 7
  const rnd = (to) => (seed = (seed * 48271) % 2147483647) % to, money = (currency) => (currency === 'JPY' ? String(rnd(90000)) : `${rnd(5000)}.${String(rnd(100)).padStart(2, '0')}`)
  const docs = Array.from({ length: 300 }, (_, i) => {
    const currency = ['USD', 'EUR', 'JPY'][i % 3], credit = rnd(12) === 0
    const d = doc({ currency, to: 'Customer ' + rnd(9), date: rnd(40) === 0 ? '' : `${2024 + rnd(3)}-${String(1 + rnd(12)).padStart(2, '0')}-${String(1 + rnd(28)).padStart(2, '0')}`, items: [it(String(1 + rnd(9)), (credit ? '-' : '') + money(currency)), it(`${rnd(5)}.${rnd(1000)}`, money(currency), rnd(3) > 0)], discount: rnd(4) ? '' : '7.5%', taxRate: rnd(3) ? '8.875%' : '', extra: rnd(5) ? '' : money(currency) })
    const how = rnd(6), total = count(d).total, as = (v) => (v / 10 ** coins(currency)).toFixed(coins(currency))
    if (how === 0) d.status = 'draft'
    if (how === 1) B.mark(d, 'paid')
    if (how === 2) d.paid = as(Math.trunc(total / 3)) // part of it
    if (how === 3) d.paid = as(total + 1 + rnd(5000)) // more than owed
    return d
  })
  const years = B.totals(docs), counted = docs.filter((d) => d.status !== 'draft'), net = {}
  assert.deepEqual(years.map((y) => y.year), ['2026', '2025', '2024', ''])
  for (const { year, books } of years) for (const b of books) {
    const own = counted.filter((d) => d.currency === b.currency && d.date.slice(0, 4) === year), c = own.map((d) => count(d))
    const add = (f) => c.reduce((s, x) => s + f(x), 0)
    assert.deepEqual([b.all.billed, b.all.tax, b.all.total, b.all.paid], [add((x) => x.total - x.tax), add((x) => x.tax), add((x) => x.total), add((x) => x.paid)], year + b.currency)
    for (const k of COLUMNS) {
      assert.ok(Number.isSafeInteger(b.all[k]), k)
      if (year) assert.equal(b.months.reduce((s, [, m]) => s + m[k], 0), b.all[k], `${year} ${b.currency} ${k}`)
    }
    assert.ok(b.all.owed >= 0 && b.months.every(([, m]) => m.owed >= 0))
    net[b.currency] = (net[b.currency] ?? 0) + b.all.owed
  }
  assert.deepEqual(net, B.owed(docs)) // all the years together say what the book says
  assert.ok(counted.some((d) => count(d).total < 0) && counted.some((d) => count(d).due < 0 && count(d).total > 0) && counted.some((d) => count(d).paid > 0 && count(d).due > 0), 'the made-up book has credits, too much and part payments')
  assert.doesNotMatch(show(years[0].books.find((b) => b.currency === 'JPY').all.total, 'JPY', 'en-US'), /\./)
})

test('totals: the file for a spreadsheet', () => {
  const docs = [doc({ date: '2026-01-05', taxRate: '10', paid: '130' }), doc({ to: 'Bob', date: '2026-02-05', items: [it('1', '(20)')] }), doc({ currency: 'JPY', items: [it('1', '500')] }), doc({ kind: 'receipt', status: 'paid', date: '2026-05-01' })]
  const [head, ...rows] = B.totalsCsv(B.totals(docs)[0], coins).split('\r\n')
  assert.equal(head, '\ufeffCurrency,Year,Month,Billed,Tax,Total,Paid,Still owed')
  assert.deepEqual(rows, [
    'JPY,2026,Whole year,500,0,500,0,500', 'JPY,2026,March,500,0,500,0,500',
    'USD,2026,Whole year,80.00,10.00,90.00,130.00,0.00', 'USD,2026,January,100.00,10.00,110.00,130.00,0.00', 'USD,2026,February,-20.00,0.00,-20.00,0.00,0.00', 'USD,2026,Receipts,100.00,0.00,100.00,100.00,', '',
  ])
  assert.equal(B.totalsCsv(B.totals([doc({ date: '' })])[0], coins).split('\r\n')[1], 'USD,,No date,100.00,0.00,100.00,0.00,100.00')
  // a currency code from storage can't start a formula
  assert.match(B.totalsCsv({ year: '2026', books: [{ currency: '=1+1', all: sums(0, 0, 0, 0, 0), months: [], receipts: null }] }, () => 2), /\r\n'=1\+1,2026/)
})
