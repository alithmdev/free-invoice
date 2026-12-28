// The English paper is the same, byte for byte, as before there were other languages.
// The sums below were taken from the code of that time. A wanted change of the English paper takes new ones: SUMS=1 node --test test/english.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'; import { createHash } from 'node:crypto'
import { openFont } from '../web/sfnt.mjs'
import { setPages, svg, fileName } from '../web/sheet.mjs'
import { toPdf } from '../web/pdf.mjs'
import { line } from '../web/book.mjs'
globalThis.CompressionStream = undefined // packed bytes differ from one Node to the next
const fonts = Object.fromEntries(['sans', 'sans-b', 'viet', 'viet-b', 'more', 'more-b'].map((n) => [n, openFont(new Uint8Array(fs.readFileSync(new URL(`../web/fonts/${n}.ttf`, import.meta.url))), n)]))
const it = (text, qty, price) => ({ ...line(), text, qty, price })
const doc = (o) => ({ id: 'aaaa', made: 1, edited: 1, kind: 'invoice', no: 'INV-0001', date: '2026-12-28', due: '2027-01-27', from: 'Pine Row Gardens\n12 Pine Row', to: 'Willow Cafe\n4 Mill Lane', items: [it('Hedge trimming', '3', '45'), it('Plants', '1.5', '1,200')], discount: '', taxName: 'Tax', taxRate: '', extraName: 'Shipping', extra: '', paid: '', got: '', status: 'draft', paidOn: '', note: '', pay: '', paper: 'letter', currency: 'USD', color: '#27318b', logo: null, ...o })
const all = { taxRate: '8.25%', discount: '10 %', extra: '5', paid: '20', pay: 'Bank transfer', note: 'Thank you' }
export const SHEETS = {
  full: [doc(all), 'en-US'], british: [doc({ ...all, currency: 'GBP', paper: 'a4' }), 'en-GB'],
  paid: [doc({ ...all, status: 'paid', paidOn: '2026-12-28', got: '100' }), 'en-US'],
  estimate: [doc({ kind: 'estimate', no: 'EST-0001', discount: '25' }), 'en-US'], receipt: [doc({ kind: 'receipt', no: 'REC-0001', status: 'paid', paidOn: '2026-12-28' }), 'en-US'],
  long: [doc({ items: Array.from({ length: 70 }, (_, i) => it('Work on day ' + i, '123456', '12345.67')), ...all }), 'en-US'],
  unnamed: [doc({ no: '', to: '', from: '' }), 'en-US'],
}
async function sum([d, lang]) {
  const s = setPages(d, fonts, { lang }), title = `${d.kind[0].toUpperCase() + d.kind.slice(1)} ${d.no}`, bytes = await toPdf(s, fonts, { title, author: d.from.split('\n')[0], lang: 'en', now: new Date(0) })
  return createHash('sha256').update(JSON.stringify([s.pages, s.w, s.h, s.tree, s.want, s.lost, s.pages.map((_, i) => svg(s, i, 'x')), fileName(d)])).update(bytes).digest('hex').slice(0, 20)
}
const WERE = { full: 'ec1beb7f410b9602b832', british: 'b17eabca79217dcf16a2', paid: 'cc908d2077c34f361bc2', estimate: '5f88168b2b2995b09f7e', receipt: 'e55dbf805805180ea9fb', long: '59335cee5e9d5fb6abc8', unnamed: '6c0275df90630b0e204f' }
for (const [name, sheet] of Object.entries(SHEETS)) test(`English paper is unchanged: ${name}`, async () => {
  if (process.env.SUMS) return console.log(`SUM ${name}: '${await sum(sheet)}',`)
  assert.equal(await sum(sheet), WERE[name])
  assert.equal(await sum([{ ...sheet[0], language: 'en' }, sheet[1]]), WERE[name], 'a sheet that says it is English')
})
