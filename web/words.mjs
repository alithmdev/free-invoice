// Every word the app says. A new language is a copy of this file.
const s = (n, one, many = one + 's') => n + ' ' + (n === 1 ? one : many)
/** Words that are printed on the paper. */
export const paper = {
  invoice: { title: 'Invoice', to: 'Bill to', date: 'Date', due: 'Due', total: 'Total' }, estimate: { title: 'Estimate', to: 'Prepared for', date: 'Date', due: 'Valid until', total: 'Total' }, receipt: { title: 'Receipt', to: 'Received from', date: 'Date', due: '', total: 'Total paid' },
  item: 'What', qty: 'Quantity', price: 'Price', amount: 'Amount', sub: 'Subtotal', discount: 'Discount', extra: 'Shipping', tax: 'Tax', total: 'Total', paid: 'Already paid', due: 'Still to pay', stamp: 'Paid', pay: 'How to pay', note: 'Notes',
  page: (no, i, all) => `${no}, page ${i} of ${all}`,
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
  from: 'Your name, address, phone, email', to: 'Customer name and address', no: 'Number', date: 'Date', due: 'Due', valid: 'Valid until', known: 'Customers you know', logo: 'Add your logo', noLogo: 'Remove logo', badLogo: 'This picture can\'t be opened. Use a PNG or JPG.',
  text: 'What did you do or sell?', qty: 'Quantity', price: 'Price', amount: 'Amount', taxed: 'Taxed', drop: 'Remove this line', add: 'Add a line', again: 'Add again', bad: 'This isn\'t a number',
  sub: 'Subtotal', discount: 'Discount', discountHint: '10% or 25', tax: 'Name of the tax', rate: 'Tax rate in percent', rateHint: '0%', extra: 'Name of this cost', extraSum: 'Extra cost', total: 'Total', paid: 'Already paid', left: 'Still to pay', pay: 'How to pay: bank, card link, check', note: 'Notes, terms, or a thank you', zero: '0',
  color: 'Color', currency: 'Currency', paper: 'Paper', letter: 'US Letter', a4: 'A4', see: 'See the PDF', save: 'Save PDF', share: 'Share', print: 'Print', close: 'Close', sent: 'Mark as sent', marked: 'Marked as sent', copy: 'Copy this', turn: 'Make it an invoice', receipt: 'Write a receipt', remove: 'Delete', removed: (no) => `${no} was deleted.`, undo: 'Undo',
  taken: (no) => `${no} is already used on another sheet.`, saved: (name) => `${name} is saved.`, lost: (l) => `The PDF can't show ${l.join(' ')} yet. Everything else is fine.`, failed: 'The PDF could not be made. Your invoice is still here. Try again.', page: (no, i, all) => `${no}, page ${i} of ${all}`,
  get: 'Get it for your computer',
  keep: { title: 'Keep your book safe', why: 'Your invoices are only on this device. If the browser data is deleted, they are gone. Save a copy now and then.', never: 'No copy saved yet.', last: (d) => `Last copy: ${d}.`, save: 'Save a copy', open: 'Open a copy', csv: 'List for a spreadsheet', opened: (n) => (n ? `${s(n, 'sheet')} added or brought up to date.` : 'Your book already has everything in this copy.'), bad: 'This file isn\'t a copy of a Free Invoice book.', odd: 'This copy has a value that can\'t be read, so nothing was changed.', failed: 'The book could not be read just now. Try again.' },
  full: 'This device has no room left. Save a copy of your book now.', noStore: 'This browser doesn\'t keep data here, maybe because of a private window. Save the PDF before you close it.', install: 'Install the app', other: 'This sheet was changed in another window.',
  kept: 'Another window changed this sheet too, so your version is kept as a draft next to it.', revived: 'Another window deleted this sheet, so your version is kept as a new draft.', gone: 'This sheet was deleted in another window.',
  renumbered: (was, now) => `Another window took ${was}, so this one is ${now}.`, notRemoved: (no) => `${no} was changed in another window, so it was not deleted.`, nothingDue: 'Nothing to pay', notSaved: (list) => `Not saved yet: ${list}.`, notDeleted: (no) => `${no} was not deleted. The browser could not remove it.`, manyLines: 'This sheet is full. Start another one for the rest.',
}
