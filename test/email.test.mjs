import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { email, mailto } from '../web/email.mjs'
import { openFont } from '../web/sfnt.mjs'
import { setPages } from '../web/sheet.mjs'
import { fresh, line } from '../web/book.mjs'
const doc = (o) => ({ ...fresh([], 'invoice', {}, '2026-12-28'), from: 'Pine Row Gardens\n12 Pine Row', to: 'Willow Cafe\n4 Mill Lane\nhello@willow.example', items: [{ ...line(), text: 'Work', qty: '1', price: '1,200' }], ...o })
const kind = (kind, o) => doc({ kind, no: { invoice: 'INV-0007', estimate: 'EST-0007', receipt: 'REC-0007' }[kind], ...o })
const lines = (...l) => l.join('\n'), end = '\n\nThank you,\nPine Row Gardens'
const part = (href, key) => { const m = new RegExp(`[?&]${key}=([^&]*)`).exec(href); return m ? decodeURIComponent(m[1]) : null }

const WANT = {
  en: {
    invoice: ['Invoice INV-0007 from Pine Row Gardens', lines('Hello Willow Cafe,', '', 'Attached is invoice INV-0007 for $1,200.00. Please pay by January 27, 2027.', '', 'Thank you,', 'Pine Row Gardens')],
    estimate: ['Estimate EST-0007 from Pine Row Gardens', lines('Hello Willow Cafe,', '', 'Attached is estimate EST-0007 for $1,200.00. If it looks right, just answer this email.', '', 'Thank you,', 'Pine Row Gardens')],
    receipt: ['Receipt REC-0007 from Pine Row Gardens', lines('Hello Willow Cafe,', '', 'Attached is receipt REC-0007 for $1,200.00.', '', 'Thank you,', 'Pine Row Gardens')],
    paid: 'Attached is invoice INV-0007. It is paid in full, so there is nothing left to do.', alone: 'Hello,',
  },
  es: {
    invoice: ['Factura INV-0007 de Pine Row Gardens', lines('Hola, Willow Cafe:', '', 'Adjunto la factura INV-0007 por $1,200.00. Por favor, pague antes del 27 de enero de 2027 o ese mismo día.', '', 'Gracias,', 'Pine Row Gardens')],
    estimate: ['Presupuesto EST-0007 de Pine Row Gardens', lines('Hola, Willow Cafe:', '', 'Adjunto el presupuesto EST-0007 por $1,200.00. Si le parece bien, responda a este correo.', '', 'Gracias,', 'Pine Row Gardens')],
    receipt: ['Recibo REC-0007 de Pine Row Gardens', lines('Hola, Willow Cafe:', '', 'Adjunto el recibo REC-0007 por $1,200.00.', '', 'Gracias,', 'Pine Row Gardens')],
    paid: 'Adjunto la factura INV-0007. Está pagada por completo, así que no queda nada pendiente.', alone: 'Hola:',
  },
  fr: {
    invoice: ['Facture INV-0007 de Pine Row Gardens', lines('Bonjour Willow Cafe,', '', "Vous trouverez ci-joint la facture INV-0007 d’un montant de 1 200,00 $US. Merci de la régler au plus tard le 27 janvier 2027.", '', 'Merci,', 'Pine Row Gardens')],
    estimate: ['Devis EST-0007 de Pine Row Gardens', lines('Bonjour Willow Cafe,', '', "Vous trouverez ci-joint le devis EST-0007 d’un montant de 1 200,00 $US. S’il vous convient, il suffit de répondre à ce message.", '', 'Merci,', 'Pine Row Gardens')],
    receipt: ['Reçu REC-0007 de Pine Row Gardens', lines('Bonjour Willow Cafe,', '', "Vous trouverez ci-joint le reçu REC-0007 d’un montant de 1 200,00 $US.", '', 'Merci,', 'Pine Row Gardens')],
    paid: 'Vous trouverez ci-joint la facture INV-0007. Elle est entièrement réglée, il n’y a plus rien à faire.', alone: 'Bonjour,',
  },
  de: {
    invoice: ['Rechnung INV-0007 von Pine Row Gardens', lines('Guten Tag Willow Cafe,', '', 'anbei die Rechnung INV-0007 über 1.200,00 $. Bitte zahlen Sie bis zum 27. Januar 2027.', '', 'Vielen Dank', 'Pine Row Gardens')],
    estimate: ['Angebot EST-0007 von Pine Row Gardens', lines('Guten Tag Willow Cafe,', '', 'anbei das Angebot EST-0007 über 1.200,00 $. Wenn es für Sie passt, antworten Sie einfach auf diese E-Mail.', '', 'Vielen Dank', 'Pine Row Gardens')],
    receipt: ['Quittung REC-0007 von Pine Row Gardens', lines('Guten Tag Willow Cafe,', '', 'anbei die Quittung REC-0007 über 1.200,00 $.', '', 'Vielen Dank', 'Pine Row Gardens')],
    paid: 'anbei die Rechnung INV-0007. Sie ist vollständig bezahlt, es ist nichts mehr offen.', alone: 'Guten Tag,',
  },
}
for (const [language, want] of Object.entries(WANT)) test(`the email in ${language}`, () => {
  for (const k of ['invoice', 'estimate', 'receipt']) {
    const m = email(kind(k, { language }))
    assert.deepEqual([m.to, m.subject, m.text], ['hello@willow.example', ...want[k]], k)
  }
  assert.equal(email(kind('invoice', { language, status: 'paid', got: '1200' })).text.split('\n')[2], want.paid)
  assert.equal(email(kind('invoice', { language, to: '' })).text.split('\n')[0], want.alone)
})

const fonts = Object.fromEntries(['sans', 'sans-b', 'viet', 'viet-b', 'more', 'more-b'].map((n) => [n, openFont(new Uint8Array(fs.readFileSync(new URL(`../web/fonts/${n}.ttf`, import.meta.url))), n)]))
test('part paid: the amount still owed, written as the paper writes it', () => {
  for (const [language, total] of [['en', '€1,000.00'], ['es', 'EUR 1,000.00'], ['fr', '1 000,00 €'], ['de', '1.000,00 €']]) {
    const d = doc({ language, currency: 'EUR', paid: '200' }), m = email(d), paper = setPages(d, fonts).pages.flat().map((i) => i.text).join(' | ')
    assert.ok(m.text.includes(total), m.text); assert.ok(paper.includes(total), paper)
  }
  assert.match(email(doc({ language: 'en' }), 'en-GB').text, /US\$1,200\.00\. Please pay by 27 January 2027\./) // English is written the browser's way
})
test('fully paid, by what was typed or by the mark; nothing to pay on an empty sheet is not paid', () => {
  for (const o of [{ paid: '1200' }, { status: 'paid', got: '1200' }, { paid: '1300' }]) assert.match(email(doc(o)).text, /paid in full/)
  assert.match(email(doc({ items: [line()] })).text, /for \$0\.00/)
  assert.match(email(doc({ status: 'paid', got: '100' })).text, /for \$1,100\.00/) // it grew after it was paid
  assert.match(email(kind('receipt', { status: 'paid' })).text, /Attached is receipt REC-0007 for \$1,200\.00\./)
})
test('no due date leaves that sentence out', () => {
  for (const language of ['en', 'es', 'fr', 'de']) assert.ok(!/pay by|pague|régler|zahlen/.test(email(doc({ language, due: '' })).text))
  assert.equal(email(doc({ due: '' })).text, lines('Hello Willow Cafe,', '', 'Attached is invoice INV-0001 for $1,200.00.') + end)
})
test('no customer, no business name, no number', () => {
  const none = email(doc({ to: ' \n ' })); assert.deepEqual([none.to, none.text.split('\n')[0]], ['', 'Hello,'])
  for (const [language, subject, last] of [['en', 'Invoice INV-0001', 'Thank you,'], ['es', 'Factura INV-0001', 'Gracias,'], ['fr', 'Facture INV-0001', 'Merci,'], ['de', 'Rechnung INV-0001', 'Vielen Dank']]) {
    const m = email(doc({ language, from: '' })); assert.equal(m.subject, subject); assert.ok(m.text.endsWith('\n\n' + last), m.text)
  }
  assert.equal(email(doc({ no: ' ' })).subject, 'Invoice from Pine Row Gardens')
  assert.equal(email(doc({ from: '\n\n  Ada Fern  \nElm Road' })).subject, 'Invoice INV-0001 from Ada Fern')
})
test('what a person typed is put in as it is, once', () => {
  const m = email(doc({ to: '{total} $& Co', from: 'A {no}' }))
  assert.equal(m.text.split('\n')[0], 'Hello {total} $& Co,'); assert.equal(m.subject, 'Invoice INV-0001 from A {no}')
})
test('an email address in the customer field', () => {
  const of = (to) => email(doc({ to }))
  assert.equal(of('bob@x.example\nBob Street 4').to, 'bob@x.example')
  assert.equal(of('bob@x.example\nBob').text.split('\n')[0], 'Hello,') // the first line is an address, not a name
  assert.equal(of('<bob@x.example>').text.split('\n')[0], 'Hello,')
  assert.equal(of('Bob\nWrite to Bob <bob.o\'neil+inv@mail.x.example>.').to, 'bob.o\'neil+inv@mail.x.example')
  assert.equal(of('Bob\nmailto:bob@x.example').to, 'bob@x.example')
  assert.equal(of('Jörg\njörg@müller.example').to, 'jörg@müller.example')
  assert.equal(of('Bob\n4 Mill Lane @ the corner').to, '')
})
test('nothing in the customer field adds another recipient or a header', () => {
  for (const [to, want] of [['Bob\nbob@x.com?cc=evil@x.com', 'bob@x.com'], ['Bob\nbob@x.com&bcc=evil@x.com', 'bob@x.com'], ['Bob\nbob@x.com,evil@x.com; c@x.com', 'bob@x.com'], ['Bob\nbob@x.com\nann@x.com', 'bob@x.com'], ['Bob\nbob@x.com%0Abcc:evil@x.com', 'bob@x.com'], ['Bob\njohn&jane@x.com', ''], ['Bob\nwhat?bob@x.com', ''], ['Bob\na=b@x.com', ''], ['Bob\na@b@x.com', '']]) {
    const m = email(doc({ to })), { href } = mailto(m.to, m.subject, m.text)
    assert.equal(m.to, want, to)
    assert.ok(href.startsWith(`mailto:${want}?subject=`), href); assert.ok(!/evil|[\r\n ,]/.test(href), href); assert.equal(href.split('?').length, 2); assert.equal(href.split('&').length, 2)
  }
})
test('subject and text cannot add a header either', () => {
  const { href } = mailto('a@x.com', 'Hi&cc=evil@x.com\r\nBcc: evil@x.com', 'One\nTwo\r\nThree\rFour ?&bcc=evil@x.com #5')
  assert.equal(href.split('?').length, 2); assert.equal(href.split('&').length, 2); assert.ok(!/[\r\n #,]/.test(href), href)
  assert.equal(part(href, 'subject'), 'Hi&cc=evil@x.com Bcc: evil@x.com')
  assert.ok(href.includes('One%0D%0ATwo%0D%0AThree%0D%0AFour'), href)
})
test('umlauts and Japanese come through', () => {
  const m = email(doc({ to: '山田太郎 様\ntaro@x.example', from: 'Müller & Söhne' })), { href, long } = mailto(m.to, m.subject, m.text)
  assert.equal(long, false); assert.ok(/^[\x21-\x7e]+$/.test(href), href)
  assert.equal(part(href, 'subject'), 'Invoice INV-0001 from Müller & Söhne')
  assert.equal(part(href, 'body'), m.text.replace(/\n/g, '\r\n')); assert.match(m.text, /Hello 山田太郎 様,/)
  assert.doesNotThrow(() => mailto('', 'half \ud800', 'half \udc00'))
})
test('a link that is too long goes without the text', () => {
  const short = mailto('a@x.com', 'S', ''), room = 1900 - short.href.length
  assert.deepEqual([mailto('a@x.com', 'S', 'x'.repeat(room)).long, mailto('a@x.com', 'S', 'x'.repeat(room)).href.length], [false, 1900])
  assert.deepEqual(mailto('a@x.com', 'S', 'x'.repeat(room + 1)), { href: 'mailto:a@x.com?subject=S', long: true })
  assert.deepEqual(mailto('a@x.com', 'ü'.repeat(900), 'x'), { href: 'mailto:a@x.com', long: true }) // a subject that is too long by itself
  assert.deepEqual(mailto('', 'S', 'x'.repeat(3000)), { href: 'mailto:?subject=S', long: true })
})

test('a customer written as name and address is greeted by the name', () => {
  for (const to of ['Bob <bob@x.example>', 'Bob (bob@x.example)', '  Bob   <bob@x.example>']) { const m = email(doc({ to })); assert.equal(m.to, 'bob@x.example', to); assert.match(m.text, /^Hello Bob,\n/, to) }
  assert.match(email(doc({ to: 'Willow (North) Cafe' })).text, /^Hello Willow \(North\) Cafe,\n/)
  assert.match(email(doc({ to: '<bob@x.example>' })).text, /^Hello,\n/)
})
test('a credit asks nobody to pay', () => {
  const m = email(doc({ items: [{ ...line(), text: 'Returned', qty: '1', price: '-50' }] })); assert.doesNotMatch(m.text, /Please pay/); assert.match(m.text, /Attached is invoice INV-0001 for -?\W*50\.00\./)
})
