import test from 'node:test'
import assert from 'node:assert/strict'
import { read, part, show, count, coins } from '../web/money.mjs'
import * as B from '../web/book.mjs'
const doc = (o = {}) => ({ ...B.fresh([], 'invoice', {}, '2026-12-28'), ...o }), it = (qty, price, tax = true) => ({ text: 'x', qty, price, tax })
test('reads numbers the way people write them', () => {
  for (const [t, v] of [['1,234.50', 123450], ['1.234,50', 123450], ['$ 45', 4500], ['1,234', 123400], ['1,234,567', 123456700], ['0.005', 1], ['.5', 50], ['1.999', 200], ['-3.2', -320], ['12 €', 1200], ['1,5', 150], ['99999999', 9999999900]]) assert.equal(read(t, 2), v, t)
  assert.equal(read('1.234', 2, ','), 123400); assert.equal(read('1,234', 3, ','), 1234); assert.equal(read('1.234', 3), 1234); assert.equal(read('1.500', 0), 1500); assert.equal(read('1,500', 0), 1500); assert.equal(read('12.5', 0), 13)
  for (const t of ['', 'abc', '-', '99999999999999999']) assert.equal(read(t, 2), null, t)
})
test('rounds halves away from zero and keeps large numbers exact', () => { assert.equal(part(5, 1, 2), 3); assert.equal(part(-5, 1, 2), -3); assert.equal(part(4, 1, 3), 1); assert.equal(part(900719925474, 100000, 100000), 900719925474) })
test('adds up an invoice', () => {
  const c = count(doc({ items: [it('3', '19.99'), it('1.5', '80'), it('', '10', false)], discount: '10%', taxRate: '8.25', extra: '5' }))
  assert.deepEqual([c.rows.map((r) => r.sum), c.sum, c.cut], [[5997, 12000, 1000], 18997, 1900]); assert.equal(c.tax, part(17997 - part(1900, 17997, 18997), 8250, 100000)); assert.equal(c.total, 18997 - 1900 + c.tax + 500)
  assert.equal(count(doc({ items: [it('1', '100')], discount: '250' })).total, 0); assert.equal(count(doc({ items: [it('1', '100')], paid: '30' })).due, 7000); assert.equal(count(doc({ items: [it('1', '100')], status: 'paid' })).due, 0)
  assert.equal(count(doc({ items: [it('x', '100')] })).rows[0].bad, true); assert.equal(count(doc({ currency: 'JPY', items: [it('2', '1500')] })).total, 3000); assert.equal(coins('KWD'), 3)
})
test('0.1 + 0.2 is 0.30', () => assert.equal(show(count(doc({ items: [it('1', '0.1'), it('1', '0.2')] })).total, 'USD', 'en-US'), '$0.30'))
test('numbers go on', () => {
  const d = (no, made, kind = 'invoice') => ({ no, made, kind }); assert.equal(B.nextNo([], 'invoice'), 'INV-0001'); assert.equal(B.nextNo([d('INV-0009', 1)], 'invoice'), 'INV-0010'); assert.equal(B.nextNo([d('2026/99', 2), d('5', 1)], 'invoice'), '2026/100'); assert.equal(B.nextNo([d('A-1', 2), d('A-2', 1)], 'invoice'), 'A-3'); assert.equal(B.nextNo([d('INV-0009', 1)], 'estimate'), 'EST-0001')
})
test('dates over the end of a month and a leap day', () => { assert.equal(B.later('2026-12-28', 30), '2027-01-27'); assert.equal(B.later('2028-02-28', 1), '2028-02-29') })
test('late, owed, and what a copy keeps', () => {
  const a = doc({ status: 'sent', due: '2026-12-01', items: [it('1', '50')], from: 'Me' }), b = doc({ items: [it('1', '70')] }), e = doc({ kind: 'estimate', status: 'sent', items: [it('1', '9')] })
  assert.equal(B.state(a, '2026-12-28'), 'late'); assert.equal(B.state(a, '2026-12-01'), 'sent'); assert.deepEqual(B.owed([a, b, e]), { USD: 5000 })
  const i = B.again([e], e, 'invoice'); assert.equal(i.kind, 'invoice'); assert.equal(i.status, 'draft'); assert.notEqual(i.id, e.id); i.items[0].text = 'changed'; assert.equal(e.items[0].text, 'x'); assert.equal(B.fresh([a], 'invoice').from, 'Me')
})
test('a file can bring in only what an invoice has', () => {
  const c = B.clean({ id: '<img>', kind: 'x', items: [{ text: 5, qty: '2', price: '3', evil: 1 }, null], logo: 'https://bad', color: 'red;', status: 'gone', extra2: 1, due: 'now' })
  assert.equal(c.kind, 'invoice'); assert.equal(c.logo, null); assert.equal(c.color, '#27318b'); assert.equal(c.status, 'draft'); assert.equal(c.due, ''); assert.ok(!('extra2' in c) && !('evil' in c.items[0]) && !/</.test(c.id)); assert.equal(B.clean(7), null)
})
test('a copy of the book: the newest version of a sheet wins, nothing is there twice', () => {
  const a = B.clean({ ...doc(), edited: 5 }), old = { ...a, to: 'before', edited: 4 }, late = { ...a, to: 'after', edited: 6 }, other = B.clean(doc())
  assert.deepEqual(B.merge([], [a]), { docs: [a], taken: [a] }); assert.deepEqual(B.merge([a], [a]).taken, []); assert.deepEqual(B.merge([a], [old]), { docs: [a], taken: [] }); assert.deepEqual(B.merge([a], [late]).docs, [late]); assert.equal(B.merge([a], [other, old]).docs.length, 2); assert.deepEqual(B.merge([a], [null, 5]).taken, [])
})
test('the list for a spreadsheet', () => { const t = B.csv([doc({ to: '=1+1, "Ada"\nstreet', items: [it('1', '100')], taxRate: '10' })], '.', coins); assert.ok(t.includes('"\'=1+1, ""Ada"""')); assert.ok(t.includes(',100.00,10.00,110.00,110.00\r\n')) })
