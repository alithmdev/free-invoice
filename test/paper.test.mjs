import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { openFont } from '../web/sfnt.mjs'
import { setPages, fileName, pdfInfo } from '../web/sheet.mjs'
import { toPdf } from '../web/pdf.mjs'
import { fresh, again, clean, merge, line, named, langOf } from '../web/book.mjs'
import { paper } from '../web/words.mjs'
const fonts = Object.fromEntries(['sans', 'sans-b', 'viet', 'viet-b', 'more', 'more-b'].map((n) => [n, openFont(new Uint8Array(fs.readFileSync(new URL(`../web/fonts/${n}.ttf`, import.meta.url))), n)]))
const it = (text, qty, price) => ({ ...line(), text, qty, price })
const doc = (o) => ({ ...fresh([], 'invoice', {}, '2026-12-28'), from: 'Pine Row Gardens', to: 'Willow Cafe', items: [it('Hedge trimming', '1.5', '1,200')], taxRate: '8.25%', discount: '10%', extra: '5', paid: '20', pay: 'Bank', note: 'Thanks', ...o })
const texts = (s) => s.pages.flat().filter((i) => i.text).map((i) => i.text)
const has = (s, ...want) => { const t = texts(s).join(' | '); for (const w of want) assert.ok(t.includes(w), `${w} in ${t}`) }

const WANT = {
  es: ['Factura', 'Facturar a', 'Fecha', 'Vence', 'Descripción', 'Cantidad', 'Precio', 'Importe', 'Subtotal', 'Descuento (10%)', 'Envío', 'Impuesto (8.25%)', 'Total', 'Ya pagado', 'Saldo pendiente', 'Cómo pagar', 'Notas', '28 de diciembre de 2026', '27 de enero de 2027', '1.5', '$1,200.00', '-$180.00'],
  fr: ['Facture', 'Facturé à', 'Date', 'Échéance', 'Description', 'Quantité', 'Prix', 'Montant', 'Sous-total', 'Remise (10 %)', 'Livraison', 'Taxe (8,25 %)', 'Total', 'Déjà payé', 'Reste à payer', 'Comment payer', 'Notes', '28 décembre 2026', '27 janvier 2027', '1,5', '1 200,00 $US', '-180,00 $US'],
  de: ['Rechnung', 'Rechnung an', 'Datum', 'Fällig am', 'Beschreibung', 'Menge', 'Preis', 'Betrag', 'Zwischensumme', 'Rabatt (10 %)', 'Versand', 'Steuer (8,25 %)', 'Gesamt', 'Bereits bezahlt', 'Noch offen', 'Zahlung', 'Hinweise', '28. Dezember 2026', '27. Januar 2027', '1,5', '1.200,00 $', '-180,00 $'],
}
for (const [language, want] of Object.entries(WANT)) test(`the paper in ${language}`, () => {
  const s = setPages(doc({ language }), fonts, { lang: 'en-US' })
  has(s, ...want)
  for (const no of ['Invoice', 'Bill to', 'Still to pay', 'December', 'Quantity', 'How to pay']) assert.ok(!texts(s).join(' | ').includes(no), no)
  assert.deepEqual([s.want, s.lost], [[], []])
})
test('estimates, receipts, the stamp and the page line', () => {
  const of = (language, o) => setPages(doc({ language, ...o }), fonts)
  has(of('es', { kind: 'estimate' }), 'Presupuesto', 'Preparado para', 'Válido hasta'); has(of('fr', { kind: 'estimate' }), 'Devis', 'Préparé pour', 'Valable jusqu’au'); has(of('de', { kind: 'estimate' }), 'Angebot', 'Angebot für', 'Gültig bis')
  has(of('es', { kind: 'receipt' }), 'Recibo', 'Recibido de', 'Total pagado'); has(of('fr', { kind: 'receipt' }), 'Reçu', 'Reçu de', 'Total payé'); has(of('de', { kind: 'receipt' }), 'Quittung', 'Erhalten von', 'Bezahlt')
  const paid = { status: 'paid', paidOn: '2026-09-30' }; has(of('es', paid), 'Pagada 30 de septiembre de 2026'); has(of('fr', paid), 'Payée 30 septembre 2026'); has(of('de', paid), 'Bezahlt 30. September 2026')
  const got = { ...paid, kind: 'receipt' }; has(of('es', got), 'Pagado 30 de septiembre de 2026'); has(of('fr', got), 'Payé 30 septembre 2026'); has(of('de', got), 'Bezahlt 30. September 2026')
  const long = { items: Array.from({ length: 90 }, () => it('x', '1', '1')) }
  has(of('es', long), 'INV-0001, página 2 de'); has(of('fr', long), 'INV-0001, page 2 sur'); has(of('de', long), 'INV-0001, Seite 2 von')
})
test('a quantity that is not a plain number stays as typed', () => has(setPages(doc({ language: 'de', items: [it('a', '2 h', '10'), it('b', '1000', '1')] }), fonts), '2 h', '1.000'))
test('the currency stays what the person chose', () => { has(setPages(doc({ language: 'de', currency: 'GBP' }), fonts), '1.200,00 £'); has(setPages(doc({ language: 'es', currency: 'EUR' }), fonts), 'EUR 1,200.00') })
test('every currency can be written in every language', () => {
  for (const language of Object.keys(paper)) for (const currency of Intl.supportedValuesOf('currency')) assert.deepEqual(setPages(doc({ language, currency }), fonts).lost, [], language + ' ' + currency)
})
test('Tax and Shipping that nobody typed are in the language of the paper, typed words stay', () => {
  const d = doc({ language: 'de' })
  assert.deepEqual([d.taxName, d.extraName, named(d, 'taxName'), named(d, 'extraName')], ['Tax', 'Shipping', 'Steuer', 'Versand'])
  d.language = 'fr'; assert.deepEqual([named(d, 'taxName'), named(d, 'extraName')], ['Taxe', 'Livraison'])
  const own = { ...d, taxName: 'VAT', extraName: 'Travel' }; for (const language of Object.keys(paper)) has(setPages({ ...own, language }, fonts), 'VAT (', 'Travel')
  const typed = { ...d, taxName: 'Tax', ownTax: true, extraName: 'Shipping', ownExtra: true }; has(setPages(typed, fonts), 'Tax (', 'Shipping') // typed on purpose
  assert.equal(clean(typed).ownTax, true); assert.equal(clean(typed).ownExtra, true); assert.equal(named(clean(typed), 'taxName'), 'Tax')
  has(setPages({ ...d, taxName: '', extraName: ' ' }, fonts), 'Taxe (', 'Livraison')
})
test('a new sheet takes the language of the sheet written last', () => {
  const old = doc({ language: 'es', made: 1 }), newer = doc({ language: 'de', made: 2, taxName: 'Tax', ownTax: true })
  const next = fresh([newer, old], 'estimate'); assert.deepEqual([next.language, next.ownTax], ['de', true])
  assert.equal(fresh([], 'invoice').language, 'en')
  const before = doc({ made: 3 }); delete before.language; assert.equal(fresh([newer, before], 'invoice').language, 'en')
})
test('an estimate turned into an invoice, a receipt and a copy keep the language', () => {
  const d = doc({ language: 'fr', kind: 'estimate' })
  for (const kind of ['invoice', 'receipt', 'estimate']) assert.equal(again([d], d, kind).language, 'fr')
})
test('old copies are English, an unknown language reads as English and loses nothing', () => {
  const old = doc({}); delete old.language; assert.equal(clean(old).language, 'en')
  const d = doc({ language: 'it', taxName: 'IVA', note: 'Grazie' }), c = clean(d)
  assert.equal(langOf(c), 'en'); assert.deepEqual([c.language, c.taxName, c.note, c.items, c.to, c.no], ['it', 'IVA', 'Grazie', d.items, d.to, d.no])
  has(setPages(c, fonts), 'Invoice', 'December 28, 2026', 'IVA (8.25%)')
  for (const language of [7, {}, 'constructor', 'x'.repeat(50)]) assert.equal(clean(doc({ language })).language, 'en')
  assert.equal(langOf({ language: 'constructor' }), 'en')
  for (const language of ['es', 'fr', 'de']) assert.equal(merge([], [doc({ language })]).docs[0].language, language)
})
test('the PDF says its language, its title has the printed word', async () => {
  for (const [language, title] of [['en', 'Invoice INV-0001'], ['es', 'Factura INV-0001'], ['fr', 'Facture INV-0001'], ['de', 'Rechnung INV-0001']]) {
    const d = doc({ language }), info = pdfInfo(d); assert.deepEqual(info, { title, author: 'Pine Row Gardens', lang: language })
    const t = Buffer.from(await toPdf(setPages(d, fonts), fonts, info)).toString('latin1'); assert.ok(t.includes(`/Lang(${language})`)); assert.ok(t.includes(`/Title (${title})`))
  }
})
test('a file name without number and customer uses the printed word', () => {
  const bare = (language, kind = 'invoice') => fileName(doc({ language, kind, no: '', to: '' }))
  assert.deepEqual([bare('en'), bare('es'), bare('fr', 'estimate'), bare('de', 'receipt'), bare('it')], ['invoice', 'Factura', 'Devis', 'Quittung', 'invoice'])
  assert.equal(fileName(doc({ language: 'de' })), 'INV-0001 Willow Cafe')
})
/** Nothing leaves the page, nothing lies on top of something else, and no word or date is cut off. */
function fits(s) {
  for (const page of s.pages) {
    const t = page.filter((i) => i.text)
    for (const i of t) assert.ok(i.x >= 49 && i.x + i.w <= s.w - 49, JSON.stringify([i.text, i.x, i.w]))
    for (const a of t) for (const b of t) if (a !== b && Math.abs(a.y - b.y) < 3 && a.x <= b.x) assert.ok(a.x + a.w <= b.x + .5, `${a.text} runs into ${b.text}`)
  }
}
for (const language of ['es', 'fr', 'de']) for (const sheet of ['letter', 'a4']) test(`long words and sums over a million stay in their places: ${language} ${sheet}`, () => {
  for (const kind of ['invoice', 'estimate', 'receipt']) for (const currency of ['USD', 'MXN', 'CHF']) {
    const d = doc({ language, kind, currency, paper: sheet, status: kind === 'invoice' ? 'paid' : 'draft', paidOn: '2026-09-30', got: '100', date: '2026-09-30', due: '2026-11-30', items: [it('Work', '1000', '1234567.89'), it('More', '1', '9999999.99')], extra: '1234567' })
    const s = setPages(d, fonts); fits(s)
    const t = texts(s), W = paper[language], w = W[kind]
    for (const whole of [w.title, w.to, w.total, W.item, W.qty, W.price, W.amount, W.sub]) assert.ok(t.includes(whole) || (whole === w.total && t.includes(W.due)), whole)
    assert.ok(t.some((x) => x.endsWith('2026') && /\s/.test(x)), 'the whole date')
  }
})
