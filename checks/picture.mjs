// Makes the pictures for the README, with a made-up business: EDGE=<edge.mjs> node checks/picture.mjs
import { pathToFileURL } from 'node:url'
import { serve } from '../serve.mjs'
import { fresh, later, today, line } from '../web/book.mjs'
const { edge, sleep } = await import(pathToFileURL(process.env.EDGE)), server = await serve(0), at = 'http://localhost:' + server.address().port + '/', b = await edge([]), T = today()
const mine = { from: 'Pine Row Gardens\n12 Pine Row, Willow Bay\nhello@example.com', taxName: 'Sales tax', taxRate: '8.25%', color: '#0f6b4f', pay: 'Check to Pine Row Gardens, or by bank transfer.', note: 'Thank you for letting us work in your garden.' }
const L = (text, qty, price, tax = true) => ({ ...line(), text, qty, price, tax }), docs = []
const add = (kind, to, ago, items, set = {}) => { const d = fresh(docs, kind, { ...mine, to, items, ...set }, later(T, -ago)); d.made = Date.now() - ago * 864e5; docs.push(d) }
add('invoice', 'Harbor Books\n9 Quay Street', 44, [L('Window boxes, planted', '6', '58')], { status: 'sent' }); add('invoice', 'Mira Cloudfern', 31, [L('Lawn care, November', '4', '65')], { status: 'paid', paidOn: later(T, -12) })
add('invoice', 'Lakeside School\n200 Shore Road', 20, [L('Planting trees', '9', '140')], { status: 'paid', paidOn: later(T, -3) }); add('estimate', 'Owen Birch', 9, [L('New garden path, 40 feet', '1', '2,350')], { status: 'sent' })
add('invoice', 'Willow Cafe\n4 Mill Lane\nWillow Bay', 3, [L('Hedge trimming, front and back', '3', '45', false), L('Plants for the terrace', '12', '8.50'), L('Terracotta pots', '4', '32')], { status: 'sent', discount: '10%' })
try {
  const p = await b.page(1360, 780, { awake: true }); await p.open(at); await p.until(`document.body.classList.contains('ready')`); await p.js(`import('./db.mjs').then(db=>db.put(...${JSON.stringify(docs)}))`); await p.open(at); await p.until(`document.querySelectorAll('.stub').length===5`); await sleep(500)
  await p.js(`document.activeElement.blur()`); await p.shot('docs/book.png'); await p.js(`document.querySelector('#see').click()`); await p.until(`document.querySelector('#view[open] svg')`); await sleep(300); await p.shot('docs/pdf.png'); console.log(b.errors)
} finally { b.close(); server.close(); server.closeAllConnections() }
