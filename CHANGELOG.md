# Changelog

## 0.6.0 (2026-12-28)

- "Write the email" next to the PDF buttons writes the email for an invoice, estimate or receipt in the language of the paper. Open it in your mail program or copy the text, and add the PDF yourself.

## 0.5.0 (2026-12-28)

- The invoice, estimate or receipt itself can be printed in Spanish, French or German. Choose "Language of the paper" below the sheet. The app stays in English.
- The language is saved with each sheet, and a new sheet takes the one you used last. Dates, numbers and money are written the way of that language, in the currency you chose.
- "Tax" and "Shipping" follow the language until you type your own word.
- On a phone the page is no longer wider than the screen, not even while a sheet is torn off.

## 0.4.0 (2026-12-28)

- Totals: a button by your book shows what you billed, the tax, what has been paid and what is still owed, for each year and month, with every currency on its own. It can be printed and saved as a spreadsheet file.
- A receipt you write from an invoice now remembers that invoice, so its money is not counted twice. Receipts written before this, or written by themselves, are shown apart and not added in.
- Lines of an invoice can be moved up and down. The PDF follows.
- When a sheet could not be saved, you are asked before the app or the page closes.

## 0.3.0 (2026-12-28)

- Fits the smallest phones, 320 pixels wide.
- The web version has a link to the app for your computer.

Money that was wrong before and is right now:

- An invoice with nothing left to pay is never late.
- A paid invoice that you change so it costs more keeps the money you got, and the rest is owed again. "Mark as sent" after "Paid" no longer keeps a payment you never typed.
- What one customer paid too much no longer lowers what another customer owes.
- A receipt counts as paid in full.
- "1/2" was read as 12. Now the app says it isn't a number. An amount in brackets, like (25.00), is a credit and is taken off.

Nothing gets lost with two windows, or when saving goes wrong:

- Two windows can't give two new invoices the same number. A number you type yourself is still allowed, and you are told when it is used.
- Closing a window right after typing no longer loses the last words, or saves them twice.
- If two windows change one invoice, the second version is kept as a draft next to the first. A sheet deleted in one window leaves the other, and Undo never writes over a newer version.
- An invoice that can't be saved is named, kept and tried again. A deletion that fails says so. A copy of your book is made from what is stored.
- The PDF and the logo go to the invoice you picked them for, also if you open another one meanwhile.
- "Days late" moves on at midnight, a receipt is paid on its own date, and using a line again keeps the quantity and the tax box.

Opening a copy of a book:

- Long invoices are no longer cut at 500 lines, and prices written as plain numbers are no longer dropped. A copy with a value that can't be read is refused and nothing changes.
- Dates, colors and pictures are checked. PNG logos work.

The PDF:

- Long names of a tax or a cost are printed whole. Huge amounts, long addresses and long invoice numbers stay on the page.
- A title or a name with @ in it is written as it is.

## 0.2.0 (2026-12-28)

- An installed app for Windows, Mac and Linux, next to the one in the browser. It works without internet from the first start.
- In the installed app the computer asks where the PDF or a copy of your book should go.
- What you write is kept on the computer, like before.

## 0.1.1 (2026-12-28)

- Opening an older copy of your book no longer adds changed invoices a second time. The version you wrote on last stays.
- A price like 1.500 in a currency without cents, such as yen, is read as fifteen hundred.
- With the app open in two windows, the list always shows your last change.

## 0.1.0 (2026-12-28)

First release.

- Invoices, estimates and receipts, added up while you type.
- Draft, sent and paid, who owes you, and what is late.
- Your details, customers, lines and the next number are remembered.
- PDF with your logo and color, US Letter or A4, print and share.
- A copy of the whole book as a file, and a list for a spreadsheet.
- Works offline and can be installed.
