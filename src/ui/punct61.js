// Power-user UI/UX wave 61: Quotes, Dashes & Typography Punctuation Hygiene (Tell Me only).
//   - Convert Straight Quotes to LaTeX Quotes ("..." -> \`\`...'', '...' -> \`...')
//   - Normalize Hyphens to En- and Em-Dashes (2020-2026 -> 2020--2026, " - " -> "---")
//   - Audit Quotes, Dashes & Spacing (read-only modal with Jump buttons)
// Math mode, \verb, verbatim environments, comments and already-escaped quotes are skipped.
// Scope: the selection, or the enclosing paragraph when nothing is selected.
// Every document mutation is one atomic Undo step.

import { maskIgnoredExtended } from './mathclean.js';
import { bodyRange, maskMath } from './secflow.js';
import { lineOf } from './tikzergo.js';
import { openAuditPop } from './proseergo.js';

function proseMask(src) {
  return maskMath(src, maskIgnoredExtended(src));
}

// The selection, or the paragraph (blank-line delimited) around the caret, clamped to the body.
export function scopeRange(src, masked, a, b) {
  const [bs, be] = bodyRange(src, masked);
  a = Math.max(0, Math.min(a, src.length));
  b = Math.max(0, Math.min(b, src.length));
  const lo = Math.min(bs, a), hi = Math.max(be, b);
  if (b > a) return { from: Math.max(a, lo), to: Math.min(b, hi), scope: 'selection' };
  // walk back line by line until a blank line, the body start or a structural line
  const structural = (line) => /\\(begin|end)\{document\}|\\(section|subsection|subsubsection|paragraph|chapter)\*?\s*\{/.test(line);
  let from = src.lastIndexOf('\n', a - 1) + 1;
  while (from > lo) {
    const prevStart = src.lastIndexOf('\n', from - 2) + 1;
    const prevLine = src.slice(prevStart, from - 1);
    if (!prevLine.trim() || structural(prevLine)) break;
    from = prevStart;
  }
  from = Math.max(from, lo);
  let to = src.indexOf('\n', a);
  if (to < 0) to = src.length;
  while (to < hi) {
    const nextEnd0 = src.indexOf('\n', to + 1);
    const nextEnd = nextEnd0 < 0 ? src.length : nextEnd0;
    const nextLine = src.slice(to + 1, nextEnd);
    if (!nextLine.trim() || structural(nextLine)) break;
    to = nextEnd;
  }
  to = Math.min(to, hi);
  return { from, to, scope: 'paragraph' };
}

const isWord = (c) => c != null && /[\p{L}\p{N}]/u.test(c);

// ---- 1. Convert Straight Quotes to LaTeX Quotes -------------------------------------------------

export function convertStraightQuotesEdits(src, a, b) {
  src = String(src || '');
  const masked = proseMask(src);
  const { from, to, scope } = scopeRange(src, masked, a, b);
  const edits = [];
  let dbl = 0, sgl = 0, unmatched = 0;
  let openD = -1, openS = -1;
  for (let i = from; i < to; i++) {
    const c = masked[i];
    if (c === '"') {
      if (openD < 0) {
        if (i > 0 && isWord(src[i - 1])) continue; // 5" inch mark
        openD = i;
      } else {
        if (i > openD + 1 && src.slice(openD + 1, i).trim()) {
          edits.push({ s: openD, e: openD + 1, t: '\`\`' });
          edits.push({ s: i, e: i + 1, t: "''" });
          dbl++;
        }
        openD = -1;
      }
    } else if (c === "'") {
      if (src[i - 1] === '\`' || src[i - 1] === "'" || src[i + 1] === "'") { if (src[i + 1] === "'") i++; continue; }
      if (openS < 0) {
        // apostrophes and possessives follow a letter/digit: don't, students'
        if (i > 0 && (isWord(src[i - 1]) || src[i - 1] === '}')) continue;
        if (!src[i + 1] || /\s/.test(src[i + 1])) continue;
        openS = i;
      } else if (i > openS + 1 && src.slice(openS + 1, i).trim() && !isWord(src[i + 1])) {
        edits.push({ s: openS, e: openS + 1, t: '\`' });
        sgl++;
        openS = -1;
      }
      // otherwise a contraction apostrophe inside the quoted span: keep scanning
    } else if (c === '\n' && (masked[i + 1] === '\n' || i + 1 >= to)) {
      if (openD >= 0) unmatched++;
      if (openS >= 0) unmatched++;
      openD = -1; openS = -1;
    }
  }
  if (openD >= 0) unmatched++;
  if (openS >= 0) unmatched++;
  edits.sort((x, y) => x.s - y.s);
  return { edits, dbl, sgl, count: dbl + sgl, unmatched, scope };
}

// ---- 2. Normalize Hyphens to En- and Em-Dashes --------------------------------------------------

const PROTECT_ARG = /\\(?:label|ref|eqref|autoref|cref|Cref|pageref|nameref|vref|hyperref|cite|citep|citet|citeauthor|citeyear|parencite|textcite|autocite|input|include|includegraphics|url|href|bibliography|addbibresource|usepackage|documentclass|newcommand|renewcommand|bibitem|lstinputlisting)\*?\s*(?:\[[^\]]*\]\s*)*\{/g;

function protectedRanges(masked) {
  const out = [];
  let m;
  PROTECT_ARG.lastIndex = 0;
  while ((m = PROTECT_ARG.exec(masked))) {
    let i = m.index + m[0].length, d = 1;
    while (i < masked.length && d > 0) {
      if (masked[i] === '{') d++;
      else if (masked[i] === '}') d--;
      i++;
    }
    out.push([m.index, i]);
  }
  return out;
}

export function normalizeDashesEdits(src, a, b) {
  src = String(src || '');
  const masked = proseMask(src);
  const { from, to, scope } = scopeRange(src, masked, a, b);
  const prot = protectedRanges(masked);
  const inProt = (s, e) => prot.some(([x, y]) => s < y && e > x);
  const hits = [];
  // numeric / year / page ranges with a single hyphen: 2020-2026, pp. 12-18, 12 - 18
  const rangeRe = /\d(?:\.\d+)?([ \t]?-[ \t]?)\d/g;
  rangeRe.lastIndex = from;
  let m;
  while ((m = rangeRe.exec(masked)) && m.index < to) {
    const hs = m.index + m[0].indexOf('-', 1);
    const he = hs + m[1].length;
    if (he > to) break;
    if (masked[hs - 1] === '-' || masked[he] === '-' || src[hs - 1] === '\\') continue;
    if (inProt(hs, he)) continue;
    hits.push({ s: hs, e: he, t: '--', kind: 'en' });
  }
  // spaced hyphen between non-numeric words -> em dash
  const emRe = /\S -\s/g;
  emRe.lastIndex = Math.max(0, from - 1);
  while ((m = emRe.exec(masked)) && m.index < to) {
    const s = m.index + 1;
    const e = m.index + m[0].length;
    if (s < from || e > to) continue;
    if (/\d/.test(masked[m.index]) && /\d/.test(masked[e + 1] || '')) continue;
    if (src[m.index] === '\\') continue;
    if (inProt(s, e)) continue;
    hits.push({ s, e, t: '---', kind: 'em' });
  }
  hits.sort((x, y) => x.s - y.s);
  return {
    edits: hits.map((h) => ({ s: h.s, e: h.e, t: h.t })),
    en: hits.filter((h) => h.kind === 'en').length,
    em: hits.filter((h) => h.kind === 'em').length,
    count: hits.length,
    scope,
  };
}

// ---- 3. Audit Quotes, Dashes & Spacing ---------------------------------------------------------

export function auditQuotesDashesSpacing(src) {
  src = String(src || '');
  const masked = proseMask(src);
  const [bs, be] = bodyRange(src, masked);
  const prot = protectedRanges(masked);
  const inProt = (s, e) => prot.some(([x, y]) => s < y && e > x);
  const rows = [];
  const counts = { quotes: 0, ranges: 0, ellipsis: 0, ties: 0 };
  const snip = (p) => {
    const ls = src.lastIndexOf('\n', p - 1) + 1;
    let le = src.indexOf('\n', p);
    if (le < 0) le = src.length;
    return src.slice(ls, le).trim().slice(0, 110);
  };
  for (let i = bs; i < be; i++) {
    const c = masked[i];
    if (c === '"') {
      counts.quotes++;
      rows.push({ title: 'Line ' + lineOf(src, i) + ' \u00b7 Straight double quote in prose', detail: "Use \`\`...'' (or \\enquote{...}) instead of \"...\": " + snip(i), pos: i, line: lineOf(src, i) });
    } else if (c === "'") {
      const prev = src[i - 1], next = src[i + 1];
      if (prev === '\`' || prev === "'" || next === "'") { if (next === "'") i++; continue; }
      if (i > 0 && (isWord(prev) || prev === '}')) continue;
      if (!next || /\s/.test(next)) continue;
      counts.quotes++;
      rows.push({ title: 'Line ' + lineOf(src, i) + ' \u00b7 Straight single quote in prose', detail: "Use \`...' instead of '...': " + snip(i), pos: i, line: lineOf(src, i) });
    }
  }
  const rangeRe = /\d(?:\.\d+)?[ \t]?-[ \t]?\d/g;
  rangeRe.lastIndex = bs;
  let m;
  while ((m = rangeRe.exec(masked)) && m.index < be) {
    const h = m.index + m[0].indexOf('-', 1);
    if (masked[h - 1] === '-' || masked[h + 1] === '-' || src[h - 1] === '\\' || inProt(h, h + 1)) continue;
    counts.ranges++;
    rows.push({ title: 'Line ' + lineOf(src, h) + ' \u00b7 Bare hyphen in numeric range', detail: 'Use an en-dash (--) for ranges such as ' + src.slice(m.index, m.index + m[0].length) + '.', pos: h, line: lineOf(src, h) });
  }
  const ellRe = /(?<!\.)\.\.\.(?!\.)/g;
  ellRe.lastIndex = bs;
  while ((m = ellRe.exec(masked)) && m.index < be) {
    counts.ellipsis++;
    rows.push({ title: 'Line ' + lineOf(src, m.index) + ' \u00b7 Literal "..." ellipsis', detail: 'Use \\dots or \\ldots instead of three periods.', pos: m.index, line: lineOf(src, m.index) });
  }
  const refRe = /\\(ref|eqref|autoref|cref|Cref|pageref|cite|citep|citet|parencite|textcite|autocite)\*?(?![A-Za-z])/g;
  refRe.lastIndex = bs;
  while ((m = refRe.exec(masked)) && m.index < be) {
    const p = m.index;
    let k = p - 1;
    if (k < bs) continue;
    if (src[k] === '~') continue;
    let hadSpace = false;
    while (k >= bs && /[ \t\n]/.test(src[k])) { hadSpace = true; k--; }
    if (k < bs) continue;
    if (src[k] === '~') continue;
    const prev = masked[k];
    if (/[([{]/.test(prev)) continue;
    if (!hadSpace && !isWord(prev) && !/[.,)}\]]/.test(prev)) continue;
    if (hadSpace && !isWord(prev) && !/[.,:;!?)}\]]/.test(prev)) continue;
    counts.ties++;
    rows.push({ title: 'Line ' + lineOf(src, p) + ' \u00b7 Missing non-breaking ~ before \\' + m[1], detail: 'Write ~\\' + m[1] + '{...} so the reference does not start a line.', pos: p, line: lineOf(src, p) });
  }
  rows.sort((x, y) => x.pos - y.pos);
  return { rows, ...counts, total: rows.length };
}

export function openQuotesDashesAudit(app, f) {
  if (!app || !app.files || !app.files.size) { if (app && app.toast) app.toast('Open a document first.'); return false; }
  if (!f || !app.files.has(f)) f = app.main;
  const src = app.src(f);
  if (typeof src !== 'string') return false;
  const r = auditQuotesDashesSpacing(src);
  if (!r.rows.length) {
    if (app.toast) app.toast('Quotes, dashes & spacing look clean in ' + f + '.');
    return true;
  }
  const summary = 'Quotes, dashes & spacing: ' + r.quotes + ' straight quote' + (r.quotes === 1 ? '' : 's')
    + ' \u00b7 ' + r.ranges + ' hyphenated range' + (r.ranges === 1 ? '' : 's')
    + ' \u00b7 ' + r.ellipsis + ' literal ellips' + (r.ellipsis === 1 ? 'is' : 'es')
    + ' \u00b7 ' + r.ties + ' missing ~';
  return openAuditPop(app, f, 'pop-punct61-audit', 'Audit Quotes, Dashes & Spacing', summary,
    r.rows.map((it) => ({ ...it, f })), 'No quote, dash or spacing issues found.');
}
