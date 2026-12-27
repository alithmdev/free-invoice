import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { openFont } from '../web/sfnt.mjs'
import { setPages, readable, fileName, longDate } from '../web/sheet.mjs'
import { toPdf } from '../web/pdf.mjs'
import { fresh, line } from '../web/book.mjs'
const fonts = Object.fromEntries(['sans', 'sans-b', 'viet', 'viet-b', 'more', 'more-b'].map((n) => [n, openFont(new Uint8Array(fs.readFileSync(new URL(`../web/fonts/${n}.ttf`, import.meta.url))), n)]))
const it = (text, qty, price) => ({ ...line(), text, qty, price }), doc = (o) => ({ ...fresh([], 'invoice', {}, '2026-12-28'), from: 'Pine Row Gardens\n12 Pine Row', to: 'Willow Cafe\n4 Mill Lane', items: [it('Hedge trimming', '3', '45')], ...o })
const texts = (s) => s.pages.flat().filter((i) => i.text).map((i) => i.text).join(' ')
const inside = (s) => { for (const p of s.pages) for (const i of p) assert.ok(i.x >= 0 && i.x + (i.w || 0) <= s.w - 40 && i.y >= 0 && i.y + (i.box ? i.h : 0) <= s.h - 25, JSON.stringify([i.text, i.x, i.w, i.y])) }
test('one page with everything on it', () => { const s = setPages(doc({ taxRate: '8.25', discount: '10 %', extra: '5', paid: '20', pay: 'Bank', note: 'Thank you' }), fonts), t = texts(s); assert.equal(s.pages.length, 1); inside(s); for (const w of ['Invoice', 'INV-0001', 'Willow', 'Hedge', '$45.00', '$135.00', '(10%)', '-$13.50', '(8.25%)', 'Still to pay', 'Bank']) assert.ok(t.includes(w), w + ' in ' + t); assert.deepEqual([s.want, s.lost], [[], []]) })
test('a hundred lines, very long words and long notes stay on the pages', () => {
  const s = setPages(doc({ items: Array.from({ length: 100 }, (_, i) => it('Work on day ' + i + ' in the garden behind the house '.repeat(1 + i % 5), '1', '1234567.89')), note: 'A long note. '.repeat(900), to: 'W'.repeat(300) }), fonts); assert.ok(s.pages.length > 4); inside(s); assert.ok(texts(s).includes('page 2 of'))
  inside(setPages(doc({ paper: 'a4', items: [it('x'.repeat(9000), '1', '1')] }), fonts))
})
test('names with letters of other languages', () => assert.deepEqual(setPages(doc({ to: 'Łukasz Żółć\nNguyễn Thị Hồng\nГалина Іванова\nΑθήνα' }), fonts).lost, []))
test('says which letters it cannot write', () => assert.deepEqual(setPages(doc({ to: '山' }), fonts).lost, ['山']))
test('a picked color stays readable under white letters', () => { assert.equal(readable('#27318b'), '#27318b'); assert.notEqual(readable('#ffee00'), '#ffee00') })
test('file names and dates', () => { assert.equal(fileName(doc({ no: 'A/7', to: 'Bar: "No?"\nx' })), 'A 7 Bar No'); assert.equal(longDate('2026-12-28', 'en-US'), 'December 28, 2026'); assert.equal(longDate('', 'en-US'), '') })
test('the PDF is a PDF with a logo and real text', async () => {
  const logo = { w: 2, h: 1, bytes: new Uint8Array([255, 216, 255, 217]), url: '' }, s = setPages(doc({ status: 'paid', paidOn: '2026-12-28' }), fonts, { logo }), b = Buffer.from(await toPdf(s, fonts, { title: 'INV-0001' })), t = b.toString('latin1')
  assert.ok(t.startsWith('%PDF-1.7') && t.trimEnd().endsWith('%%EOF') && t.includes('/Subtype/Image') && t.includes('/XObject<</I') && t.includes('/ToUnicode')); assert.equal(+/startxref\n(\d+)/.exec(t)[1], t.lastIndexOf('xref\n0 '))
  if (process.env.OUT) fs.writeFileSync(process.env.OUT, b)
})
test('every currency can be written', () => { for (const currency of Intl.supportedValuesOf('currency')) assert.deepEqual(setPages(doc({ currency }), fonts).lost, [], currency) })
