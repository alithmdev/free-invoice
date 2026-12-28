// Every word the app says, in English, and the words printed on the paper in every language it can be printed in.
const s = (n, one, many = one + 's') => n + ' ' + (n === 1 ? one : many)
/** Words that are printed on the paper, one entry for each language of the paper. `locale` writes its dates, numbers and money; English takes the browser's. */
export const paper = {
  en: {
    name: 'English',
    invoice: { title: 'Invoice', to: 'Bill to', date: 'Date', due: 'Due', total: 'Total' }, estimate: { title: 'Estimate', to: 'Prepared for', date: 'Date', due: 'Valid until', total: 'Total' }, receipt: { title: 'Receipt', to: 'Received from', date: 'Date', due: '', total: 'Total paid' },
    item: 'What', qty: 'Quantity', price: 'Price', amount: 'Amount', sub: 'Subtotal', discount: 'Discount', extra: 'Shipping', tax: 'Tax', total: 'Total', paid: 'Already paid', due: 'Still to pay', stamp: 'Paid', pay: 'How to pay', note: 'Notes',
    page: (no, i, all) => `${no}, page ${i} of ${all}`,
    mail: {
      subject: { invoice: 'Invoice {no}', estimate: 'Estimate {no}', receipt: 'Receipt {no}' }, from: 'from {me}', hello: 'Hello {name},', alone: 'Hello,', thanks: 'Thank you,',
      invoice: 'Attached is invoice {no} for {total}.', by: 'Please pay by {date}.', paid: 'Attached is invoice {no}. It is paid in full, so there is nothing left to do.',
      estimate: 'Attached is estimate {no} for {total}. If it looks right, just answer this email.', receipt: 'Attached is receipt {no} for {total}.',
    },
  },
  es: {
    name: 'Español', locale: 'es-US',
    invoice: { title: 'Factura', to: 'Facturar a', date: 'Fecha', due: 'Vence', total: 'Total' }, estimate: { title: 'Presupuesto', to: 'Preparado para', date: 'Fecha', due: 'Válido hasta', total: 'Total' }, receipt: { title: 'Recibo', to: 'Recibido de', date: 'Fecha', due: '', total: 'Total pagado', stamp: 'Pagado' },
    item: 'Descripción', qty: 'Cantidad', price: 'Precio', amount: 'Importe', sub: 'Subtotal', discount: 'Descuento', extra: 'Envío', tax: 'Impuesto', total: 'Total', paid: 'Ya pagado', due: 'Saldo pendiente', stamp: 'Pagada', pay: 'Cómo pagar', note: 'Notas',
    page: (no, i, all) => `${no}, página ${i} de ${all}`,
    mail: {
      subject: { invoice: 'Factura {no}', estimate: 'Presupuesto {no}', receipt: 'Recibo {no}' }, from: 'de {me}', hello: 'Hola, {name}:', alone: 'Hola:', thanks: 'Gracias,',
      invoice: 'Adjunto la factura {no} por {total}.', by: 'Por favor, pague antes del {date} o ese mismo día.', paid: 'Adjunto la factura {no}. Está pagada por completo, así que no queda nada pendiente.',
      estimate: 'Adjunto el presupuesto {no} por {total}. Si le parece bien, responda a este correo.', receipt: 'Adjunto el recibo {no} por {total}.',
    },
  },
  fr: {
    name: 'Français', locale: 'fr-FR',
    invoice: { title: 'Facture', to: 'Facturé à', date: 'Date', due: 'Échéance', total: 'Total' }, estimate: { title: 'Devis', to: 'Préparé pour', date: 'Date', due: 'Valable jusqu’au', total: 'Total' }, receipt: { title: 'Reçu', to: 'Reçu de', date: 'Date', due: '', total: 'Total payé', stamp: 'Payé' },
    item: 'Description', qty: 'Quantité', price: 'Prix', amount: 'Montant', sub: 'Sous-total', discount: 'Remise', extra: 'Livraison', tax: 'Taxe', total: 'Total', paid: 'Déjà payé', due: 'Reste à payer', stamp: 'Payée', pay: 'Comment payer', note: 'Notes',
    page: (no, i, all) => `${no}, page ${i} sur ${all}`,
    mail: {
      subject: { invoice: 'Facture {no}', estimate: 'Devis {no}', receipt: 'Reçu {no}' }, from: 'de {me}', hello: 'Bonjour {name},', alone: 'Bonjour,', thanks: 'Merci,',
      invoice: 'Vous trouverez ci-joint la facture {no} d’un montant de {total}.', by: 'Merci de la régler au plus tard le {date}.', paid: 'Vous trouverez ci-joint la facture {no}. Elle est entièrement réglée, il n’y a plus rien à faire.',
      estimate: 'Vous trouverez ci-joint le devis {no} d’un montant de {total}. S’il vous convient, il suffit de répondre à ce message.', receipt: 'Vous trouverez ci-joint le reçu {no} d’un montant de {total}.',
    },
  },
  de: {
    name: 'Deutsch', locale: 'de-DE',
    invoice: { title: 'Rechnung', to: 'Rechnung an', date: 'Datum', due: 'Fällig am', total: 'Gesamt' }, estimate: { title: 'Angebot', to: 'Angebot für', date: 'Datum', due: 'Gültig bis', total: 'Gesamt' }, receipt: { title: 'Quittung', to: 'Erhalten von', date: 'Datum', due: '', total: 'Bezahlt' },
    item: 'Beschreibung', qty: 'Menge', price: 'Preis', amount: 'Betrag', sub: 'Zwischensumme', discount: 'Rabatt', extra: 'Versand', tax: 'Steuer', total: 'Gesamt', paid: 'Bereits bezahlt', due: 'Noch offen', stamp: 'Bezahlt', pay: 'Zahlung', note: 'Hinweise',
    page: (no, i, all) => `${no}, Seite ${i} von ${all}`,
    mail: {
      subject: { invoice: 'Rechnung {no}', estimate: 'Angebot {no}', receipt: 'Quittung {no}' }, from: 'von {me}', hello: 'Guten Tag {name},', alone: 'Guten Tag,', thanks: 'Vielen Dank',
      invoice: 'anbei die Rechnung {no} über {total}.', by: 'Bitte zahlen Sie bis zum {date}.', paid: 'anbei die Rechnung {no}. Sie ist vollständig bezahlt, es ist nichts mehr offen.',
      estimate: 'anbei das Angebot {no} über {total}. Wenn es für Sie passt, antworten Sie einfach auf diese E-Mail.', receipt: 'anbei die Quittung {no} über {total}.',
    },
  },
}
export default {
  kinds: { invoice: 'Invoice', estimate: 'Estimate', receipt: 'Receipt' }, states: { draft: 'Draft', sent: 'Sent', paid: 'Paid', late: 'Late' },
  make: { invoice: 'New invoice', estimate: 'New estimate', receipt: 'New receipt' }, book: 'Your book', back: 'Back to the sheet', find: 'Find a name or number', nothing: 'Nothing found', empty: 'Every invoice you write is kept here, on this device.', noName: 'No name yet',
  totals: {
    title: 'Totals', year: 'Year', month: 'Month', currency: 'Currency', whole: 'Whole year', billed: 'Billed', tax: 'Tax', total: 'Total', paid: 'Paid', owed: 'Still owed', noDate: 'No date', receipts: 'Receipts',
    counts: 'Counts sent and paid invoices in the month of their date, not drafts or estimates. Paid is what has arrived for them, at any time.',
    apart: 'Receipts are not added to the year. Some may repeat money from an invoice.', over: 'A credit or money paid over comes off what the same customer still owes.',
    none: 'Nothing to add up yet. Sent and paid invoices show here.', print: 'Print', csv: 'Save for a spreadsheet', name: (y) => `Totals ${y || 'without date'}`,
  },
  up: 'Move this line up', down: 'Move this line down',
  owed: (list) => `You are owed ${list.join(' and ')}`, even: 'Nobody owes you anything', lateBy: (n) => `${s(n, 'day')} late`, dueIn: (n) => (n === 0 ? 'Due today' : `Due in ${s(n, 'day')}`),
  from: 'Your name, address, phone, email', to: 'Customer name and address', no: 'Number', known: 'Customers you know', logo: 'Add your logo', noLogo: 'Remove logo', badLogo: 'This picture can\'t be opened. Use a PNG or JPG.',
  text: 'What did you do or sell?', qty: 'Quantity', price: 'Price', amount: 'Amount', taxed: 'Taxed', drop: 'Remove this line', add: 'Add a line', again: 'Add again', bad: 'This isn\'t a number',
  discountHint: '10% or 25', tax: 'Name of the tax', rate: 'Tax rate in percent', rateHint: '0%', extra: 'Name of this cost', extraSum: 'Extra cost', zero: '0', pay: 'How to pay: bank, card link, check', note: 'Notes, terms, or a thank you',
  color: 'Color', currency: 'Currency', language: 'Language of the paper', paper: 'Paper', letter: 'US Letter', a4: 'A4', see: 'See the PDF', save: 'Save PDF', share: 'Share', print: 'Print', close: 'Close', sent: 'Mark as sent', marked: 'Marked as sent', copy: 'Copy this', turn: 'Make it an invoice', receipt: 'Write a receipt', remove: 'Delete', removed: (no) => `${no} was deleted.`, undo: 'Undo',
  taken: (no) => `${no} is already used on another sheet.`, saved: (name) => `${name} is saved.`, lost: (l) => `The PDF can't show ${l.join(' ')} yet. Everything else is fine.`, failed: 'The PDF could not be made. Your invoice is still here. Try again.', page: (no, i, all) => `${no}, page ${i} of ${all}`,
  get: 'Get it for your computer',
  mail: { write: 'Write the email', how: 'Your mail program opens with this text. Save the PDF first and add it to the email yourself.', subject: 'Subject', text: 'Text', open: 'Open my mail', copy: 'Copy the text', copied: 'Copied', long: 'This text is too long for the link. Copy it and paste it into the email.' },
  keep: { title: 'Keep your book safe', why: 'Your invoices are only on this device. If the browser data is deleted, they are gone. Save a copy now and then.', never: 'No copy saved yet.', last: (d) => `Last copy: ${d}.`, save: 'Save a copy', open: 'Open a copy', csv: 'List for a spreadsheet', opened: (n) => (n ? `${s(n, 'sheet')} added or brought up to date.` : 'Your book already has everything in this copy.'), bad: 'This file isn\'t a copy of a Free Invoice book.', odd: 'This copy has a value that can\'t be read, so nothing was changed.', failed: 'The book could not be read just now. Try again.' },
  full: 'This device has no room left. Save a copy of your book now.', noStore: 'This browser doesn\'t keep data here, maybe because of a private window. Save the PDF before you close it.', install: 'Install the app', other: 'This sheet was changed in another window.',
  kept: 'Another window changed this sheet too, so your version is kept as a draft next to it.', revived: 'Another window deleted this sheet, so your version is kept as a new draft.', gone: 'This sheet was deleted in another window.',
  renumbered: (was, now) => `Another window took ${was}, so this one is ${now}.`, notRemoved: (no) => `${no} was changed in another window, so it was not deleted.`, nothingDue: 'Nothing to pay', notSaved: (list) => `Not saved yet: ${list}.`, notDeleted: (no) => `${no} was not deleted. The browser could not remove it.`, manyLines: 'This sheet is full. Start another one for the rest.',
}
