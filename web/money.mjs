// Money is counted in whole cents (or the smallest coin a currency has), never in broken numbers.
export const coins = (currency) => { try { return new Intl.NumberFormat('en', { style: 'currency', currency }).resolvedOptions().maximumFractionDigits } catch { return 2 } }
export const decimalSign = (lang) => new Intl.NumberFormat(lang).formatToParts(1.5).find((p) => p.type === 'decimal')?.value ?? '.'

/** Reads "1,234.50", "1.234,50", "$ 45" as a whole number of 1/10^places. Null when it isn't a number. */
export function read(text, places, sign = '.') {
  const raw = String(text ?? '')
  if (/\d\s*[\/⁄]\s*\d|[¼-¾⅐-⅞]/.test(raw)) return null // 1/2 would be read as 12
  let s = raw.replace(/[^\d.,\-−]/g, '').replace('−', '-')
  if (!/\d/.test(s)) return null
  const minus = s.startsWith('-') || /^[^\d()]*\([^()]*\d[^()]*\)[^\d()]*$/.test(raw); s = s.replace(/-/g, '') // (25.00) is how a credit is written
  const dot = s.lastIndexOf('.'), comma = s.lastIndexOf(','), many = (c) => s.split(c).length > 2
  let at = Math.max(dot, comma)
  if (dot < 0 || comma < 0) { const c = dot >= 0 ? '.' : ','; if (at >= 0 && (many(c) || ((c !== sign || !places) && /^\d{1,3}[.,]\d{3}$/.test(s)))) at = -1 } // 1,234 is a thousand where the comma groups
  const whole = (at < 0 ? s : s.slice(0, at)).replace(/[.,]/g, '') || '0', rest = at < 0 ? '' : s.slice(at + 1)
  const more = (rest + '0'.repeat(places + 1)).slice(0, places + 1), n = BigInt(whole + more), v = Number((n + 5n) / 10n)
  return Number.isSafeInteger(v) ? (minus ? -v : v) : null
}
/** a × b / c, rounded to the nearest, halves away from zero, without losing a cent on large numbers. */
export function part(a, b, c) { const n = BigInt(a) * BigInt(b), d = BigInt(c), m = n < 0n ? -n : n, q = (m * 2n + d) / (d * 2n); return Number(n < 0n ? -q : q) }

/** A whole number of 1/10^places as it is typed: 1234.50. */
export const plain = (v, places) => { const s = String(Math.abs(v)).padStart(places + 1, '0'); return (v < 0 ? '-' : '') + (places ? s.slice(0, -places) + '.' + s.slice(-places) : s) }

// The fonts have no sign for the shekel, so it is written as ILS. German writes the baht with a sign they don't have either.
export function show(v, currency, lang) { const d = coins(currency); return new Intl.NumberFormat(lang, { style: 'currency', currency, currencyDisplay: currency === 'ILS' || (currency === 'THB' && String(lang).startsWith('de')) ? 'code' : 'symbol', minimumFractionDigits: d, maximumFractionDigits: d }).format(v / 10 ** d).replace(/[\u00a0\u202f]/g, ' ') }

/** Everything that is counted on an invoice. */
export function count(doc, sign = '.') {
  const c = coins(doc.currency), rows = doc.items.map((i) => { const q = i.qty.trim() === '' ? 1000 : read(i.qty, 3, sign), p = read(i.price, c, sign); return { sum: q === null || p === null ? 0 : part(q, p, 1000), price: p, bad: (i.qty.trim() !== '' && q === null) || (i.price.trim() !== '' && p === null) } })
  const sum = rows.reduce((n, r) => n + r.sum, 0), taxed = rows.reduce((n, r, k) => n + (doc.items[k].tax ? r.sum : 0), 0)
  const percent = /%/.test(doc.discount), off = read(doc.discount, percent ? 3 : c, sign) ?? 0, cut = Math.max(0, Math.min(Math.max(sum, 0), percent ? part(sum, off, 100000) : off))
  const rate = read(doc.taxRate, 3, sign) ?? 0, base = sum > 0 ? taxed - part(cut, taxed, sum) : taxed, tax = part(base, rate, 100000)
  const extra = read(doc.extra, c, sign) ?? 0, total = sum - cut + tax + extra
  // A receipt is paid in full. A paid invoice keeps what had arrived when it was marked paid (got); an older one without that is paid at its total.
  const paid = doc.kind === 'receipt' ? total : doc.status === 'paid' ? (doc.got ? read(doc.got, c) ?? 0 : total) : read(doc.paid, c, sign) ?? 0
  const odd = ['discount', 'taxRate', 'extra', 'paid'].filter((k) => { const t = String((k === 'paid' && doc.status === 'paid' ? doc.got : doc[k]) ?? ''); return t.trim() !== '' && read(t, k === 'discount' || k === 'taxRate' ? 3 : c, sign) === null })
  return { rows, sum, cut, tax, extra, total, paid, due: total - paid, odd }
}
