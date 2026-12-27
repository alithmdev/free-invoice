// Breaks text into lines with the real widths of the letters. The screen and the PDF use the same lines.
import { levels, visualRuns } from './bidi.mjs'
const WIDE = /[\u1100-\u11ff\u2e80-\u9fff\uac00-\ud7ff\uf900-\ufaff\uff00-\uff60]/

/** fonts: name -> font from sfnt.mjs. Names a face asks for that are not loaded yet land in `want` (null: there is no such file), letters no font has land in `lost`. */
export function setter(fonts, faces) {
  const want = new Set, lost = new Set, memo = new Map
  // One font per word, so a word never mixes two kinds of letters.
  function font(face, word, base) {
    const arab = faces[face].at(-1); if (base === 'rtl' && !/\p{L}/u.test(word) && fonts[arab] && [...word].every(c => fonts[arab].has(c.codePointAt(0)))) return arab // numbers look like the letters around them
    const key = face + '\n' + word; if (memo.has(key)) return memo.get(key)
    const cps = [...word].filter(c => !/[\p{M}\p{Cf}]/u.test(c)).map(c => c.codePointAt(0)); let best = null, most = -1, ready = true
    for (const n of faces[face]) { const f = fonts[n]; if (f === null) continue; if (!f) { want.add(n); ready = false; continue } const k = cps.filter(f.has).length; if (k > most) { most = k; best = n } if (k === cps.length) break }
    if (ready && most < cps.length) for (const c of cps) if (!fonts[best].has(c)) lost.add(String.fromCodePoint(c))
    if (ready) memo.set(key, best); return best ?? faces[face].find(n => fonts[n])
  }

  /** Breaks one paragraph into lines. spans: [{ text, face, size, color, field, href }] */
  function lines(spans, width, base) {
    let text = ''; const at = []
    for (const s of spans) { const from = text.length; text += s.text; for (let i = from; i < text.length; i++) at.push(s) }
    if (!text) return []
    const lv = levels(text, base), use = Array(text.length), W = new Float64Array(text.length), sizes = Array(text.length)
    for (const m of text.matchAll(/\S+|\s+/g)) { let s = m.index; const e = s + m[0].length; for (let i = s + 1; i <= e; i++) if (i === e || at[i].face !== at[s].face) { const f = m[0].trim() ? font(at[s].face, text.slice(s, i), base) : use[s - 1]; use.fill(f, s, i); s = i } }
    for (let i = 0; i < use.length; i++) use[i] ??= use.slice(i).find(Boolean) ?? faces[at[i].face].find(n => fonts[n])
    const cut = (a, b) => use[a] !== use[b] || at[a] !== at[b] || lv[a] !== lv[b]
    for (let s = 0, i = 1; i <= text.length; i++) if (i === text.length || cut(i - 1, i)) { const g = fonts[use[s]].shape(text.slice(s, i), lv[s] & 1); g.glyphs.forEach((x, k) => { const next = g.glyphs[k + 1]?.x ?? g.width; W[s + x.i] += (next - x.x) * at[s].size }); s = i }
    const fits = (s, e) => { let w = 0, i = s; for (; i < e; i++) { w += W[i]; if (w > width + .01 && text[i] !== ' ') return i } return e }
    const out = []; let s = 0
    while (s < text.length) {
      while (text[s] === ' ') s++; if (s >= text.length) break
      let e = fits(s, text.length)
      if (e < text.length) { let b = e; while (b > s && !(text[b - 1] === ' ' || text[b] === ' ' || /[-–—\/]/.test(text[b - 1]) && /\p{L}/u.test(text[b]) || WIDE.test(text[b]))) b--; if (b > s) e = b; else { e = Math.max(e, s + 1); while (e < text.length && /[\p{M}\udc00-\udfff]/u.test(text[e])) e++ } }
      let t = e; while (text[t - 1] === ' ') t--
      const runs = []; let w = 0
      for (const r of visualRuns(text, s, t, lv, base === 'rtl' ? 1 : 0)) { const parts = []; for (let a = r.start, i = a + 1; i <= r.end; i++) if (i === r.end || cut(i - 1, i)) { parts.push([a, i]); a = i } if (r.level & 1) parts.reverse(); for (const [a, b] of parts) { const g = fonts[use[a]].shape(text.slice(a, b), r.level & 1); runs.push({ text: text.slice(a, b), font: use[a], rtl: !!(r.level & 1), at: a, dx: w, w: g.width * at[a].size, glyphs: g.glyphs, size: at[a].size, color: at[a].color, field: at[a].field, href: at[a].href }); w += g.width * at[a].size } }
      out.push({ w, runs, size: Math.max(...runs.map(r => r.size)) }); s = e
    }
    return out
  }
  return { lines, want, lost }
}
