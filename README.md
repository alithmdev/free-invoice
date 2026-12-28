# Free Invoice

Write an invoice, save it as a PDF, and see at a glance who still owes you. Estimates and receipts too.

**[Open the app](https://alithm.dev/invoice/)** in the browser, on a computer or a phone, or **[download it](https://github.com/alithmdev/free-invoice/releases/latest)** for Windows, Mac or Linux. No account, no watermark, no limit on invoices or customers. Your book stays on your device.

![An invoice on yellow paper. The book next to it shows drafts in white, sent invoices in yellow and paid ones in pink](docs/book.png)

## What it does

- **You write on the invoice itself.** Lines, discount, tax, shipping and money already paid are added up while you type.
- **It works like a carbon copy book.** White is a draft, the yellow copy is sent, the pink copy is paid. Late ones say how many days.
- **Remembers for you**: your details, your customers, the lines you used before, and the next number.
- **Estimates become invoices**, and paid invoices become receipts, with one click.
- **A clean PDF** with your logo and color, on US Letter or A4, with text that can be copied and searched. Or print it, or share it from your phone.
- **The email, written for you**: subject and text in the language of the invoice, with the number, the amount and the date to pay by. You can change it, then open it in your mail program or copy it.
- The paper itself can be in English, Spanish, French or German. The app stays in English.
- Every currency. Names with Polish, Vietnamese, Greek or Cyrillic letters.
- **A list for a spreadsheet** (CSV) with dates, tax and what is still open.
- Works without internet after the first visit, and can be installed: in Chrome or Edge use the install button in the address bar, on an iPhone use Share, then Add to Home Screen.

![The finished PDF](docs/pdf.png)

## Good to know

- The installers aren't signed, so Windows and Mac warn you before the first start. [The release page](https://github.com/alithmdev/free-invoice/releases/latest) says what that means and how to check a file.
- Your invoices are only in this browser on this device. If you delete the browser data, they are gone. Use "Keep your book safe" to save a copy, and open that copy on another device.
- It writes the email but doesn't send it, and it can't attach the PDF: save the PDF and add it yourself. It doesn't take payments either, so write how you want to be paid on the invoice.
- One tax rate for each invoice. You can leave single lines out of it.
- It doesn't know the tax rules where you live. Check what an invoice needs there.
- What you type is printed as you typed it, not translated. Arabic, Hebrew, Hindi, Thai, Chinese, Japanese and Korean letters can't be put in the PDF yet, and the app tells you so.

Something wrong or missing? [Tell us](https://github.com/alithmdev/free-invoice/issues).

## Run it yourself

There is nothing to build. With [Node.js](https://nodejs.org) 22 or newer:

```
git clone https://github.com/alithmdev/free-invoice
cd free-invoice
node serve.mjs
```

Tests: `node --test`. The folder `web` is the whole app and can be put on any web host. It uses no libraries. The PDF writer in `web/pdf.mjs` is the one from [Free Resume](https://github.com/alithmdev/free-resume).

The fonts are Instrument Sans, Work Sans and Liberation Sans. Their licenses are in [web/fonts/licenses](web/fonts/licenses). Free Invoice itself is under the [MIT license](LICENSE).

Free Invoice is one of the free apps from [Alithm](https://alithm.dev).
