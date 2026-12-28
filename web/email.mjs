// The email that goes with a sheet: its words in the language of the paper, and the link that opens the mail program.
import { count, show } from './money.mjs'
import { longDate, localeOf } from './sheet.mjs'
import { langOf } from './book.mjs'
import { paper } from './words.mjs'

/** The longest link that is sure to arrive whole. Some mail programs cut one at about 2,000. */
const MOST = 1900
const RUNS = /[^\s<>()[\]{},;:"“”„«»‘、，；：（）＜＞「」]+/g
const PLAIN = /^[\p{L}\p{M}\p{N}._+'-]+@(?:[\p{L}\p{M}\p{N}-]+\.)+\p{L}[\p{L}\p{M}\p{N}-]*[\p{L}\p{M}\p{N}]/u
/** The first plain address in a text, or ''. A run that is not one from its start is passed over, so a piece of something else is never taken for it. */
function address(text) { for (const [run] of String(text).matchAll(RUNS)) { const a = PLAIN.exec(run.replace(/^['.]+/, ''))?.[0]; if (a && a.length <= 254) return a } return '' }
const one = (s) => String(s ?? '').normalize('NFC').replace(/[\s\u0000-\u001f\u007f]+/g, ' ').trim()
const first = (s) => String(s ?? '').split(/[\r\n\u2028\u2029]+/).map(one).find(Boolean) ?? ''
// One pass, so that what a person typed is never filled in again. An empty value takes the space before it along.
const fill = (words, v) => words.replace(/( ?)\{(\w+)\}/g, (_, gap, k) => (v[k] ? gap + v[k] : ''))

/** Who it goes to, the subject and the text. `english` is how the browser writes English. */
export function email(doc, english = 'en-US') {
  const lang = localeOf(doc, english), W = paper[langOf(doc)].mail, c = count(doc), name = first(doc.to), bare = name.replace(/^mailto:\s*/i, '').replace(/^<(.*)>$/, '$1')
  // The amount and the date are written as the paper writes them. On an invoice the amount is what is still owed.
  const v = { no: one(doc.no), me: first(doc.from), name: bare && address(bare) === bare ? '' : name.replace(/\s*[<(][^<>()]*@[^<>()]*[>)]/g, '').trim(), total: show(doc.kind === 'invoice' ? c.due : c.total, doc.currency, lang), date: longDate(doc.due, lang) }
  const paid = doc.kind === 'invoice' && c.due <= 0 && (c.paid !== 0 || doc.status === 'paid')
  const say = paid ? W.paid : [W[doc.kind], doc.kind === 'invoice' && c.due > 0 && v.date && W.by].filter(Boolean).join(' ')
  return {
    to: address(doc.to),
    subject: [fill(W.subject[doc.kind], v), v.me && fill(W.from, v)].filter(Boolean).join(' '),
    text: [fill(v.name ? W.hello : W.alone, v), '', fill(say, v), '', W.thanks, ...(v.me ? [v.me] : [])].join('\n'),
  }
}

const enc = (s) => encodeURIComponent(String(s).replace(/\p{Surrogate}/gu, '\ufffd'))
/** The mailto link. When it would be too long it goes without the text, and `long` says so. */
export function mailto(to, subject, text) {
  const at = 'mailto:' + enc(to).replace('%40', '@'), head = `${at}?subject=${enc(one(subject))}`, href = `${head}&body=${enc(String(text).replace(/\r\n|\r|\n/g, '\r\n'))}`
  return href.length <= MOST ? { href, long: false } : { href: head.length <= MOST ? head : at, long: true }
}
