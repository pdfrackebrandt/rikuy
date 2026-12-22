// Power-user UI/UX wave 55: Footnotes & Note Hygiene (Tell Me only).
//   - Wrap Selection in \footnote{...}
//   - Inline Enclosing \footnote{...} into Prose
//   - Audit Footnotes: Placement, Length & Punctuation (read-only modal with Jump buttons)
// Comments, verbatim and the preamble are never read. Every document mutation is one atomic Undo step.

import { maskIgnoredExtended } from './mathclean.js';
import { preambleEnd, groupEnd } from '../preamble.js';
import { lineOf } from './tikzergo.js';
import { openAuditPop } from './proseergo.js';

export const LONG_FOOTNOTE_WORDS = 80;

function bodyStart(src, masked) {
  const end = preambleEnd(src);
  if (end < 0) return 0;
  const m = /\\begin\{document\}/.exec(masked.slice(end));
  return m ? end + m.index + m[0].length : end;
}

// Every \footnote / \footnotemark-free \footnote[opt]{...} in the body:
// [{ s, e, open, close, opt }]  (s at '\', e after the closing '}', open at '{', close at '}')
export function findFootnotes(src, masked) {
  const bs = bodyStart(src, masked);
  const endDoc = masked.indexOf('\\end{document}', bs);
  const be = endDoc >= 0 ? endDoc : src.length;
  const out = [];
  const re = /\\footnote(?![A-Za-z@])/g;
  re.lastIndex = bs;
  let m;
  while ((m = re.exec(masked)) && m.index < be) {
    let i = m.index + m[0].length;
    let opt = false;
    let j = i;
    while (j < be && (masked[j] === ' ' || masked[j] === '\t')) j++;
    if (masked[j] === '[') {
      const n = groupEnd(masked, j);
      if (n > 0) { opt = true; i = n; }
    }
    while (i < be && (masked[i] === ' ' || masked[i] === '\t')) i++;
    if (masked[i] !== '{') continue;
    const n = groupEnd(masked, i);
    if (n < 0) continue;
    out.push({ s: m.index, e: n, open: i, close: n - 1, opt });
    re.lastIndex = n;
  }
  return out;
}

// Innermost footnote whose extent [\s, \e] contains the caret (both ends inclusive).
export function enclosingFootnote(notes, a, b) {
  let best = null;
  for (const n of notes) {
    if (n.s <= a && b <= n.e) {
      if (!best || n.s > best.s) best = n;
    }
  }
  return best;
}

// ---- 1. Wrap Selection in \footnote{...} --------------------------------------------------------

export function wrapSelectionInFootnoteEdits(src, selA, selB) {
  src = String(src || '');
  const masked = maskIgnoredExtended(src);
  let a = Math.min(selA, selB), b = Math.max(selA, selB);
  while (a < b && /\s/.test(src[a])) a++;
  while (b > a && /\s/.test(src[b - 1])) b--;
  if (a === b) {
    const t = '\\footnote{Note}';
    return { edits: [{ s: a, e: a, t }], inserted: true, sel: { a: a + '\\footnote{'.length, b: a + '\\footnote{'.length + 'Note'.length } };
  }
  const text = src.slice(a, b);
  // trim horizontal whitespace right before the selection so the mark hugs the preceding word
  let s = a;
  let ls = src.lastIndexOf('\n', a - 1) + 1;
  while (s > ls && (masked[s - 1] === ' ' || masked[s - 1] === '\t')) s--;
  if (s === ls) s = a; // indentation at the start of a line stays
  const t = '\\footnote{' + text + '}';
  return { edits: [{ s, e: b, t }], inserted: false, caret: s + t.length, trimmed: a - s };
}

// ---- 2. Inline Enclosing \footnote{...} into Prose -----------------------------------------------

export function inlineEnclosingFootnoteEdits(src, selA, selB) {
  src = String(src || '');
  const masked = maskIgnoredExtended(src);
  const a = Math.min(selA, selB), b = Math.max(selA, selB);
  const notes = findFootnotes(src, masked);
  const n = enclosingFootnote(notes, a, b);
  if (!n) return { edits: [], error: 'nofootnote' };
  let inner = src.slice(n.open + 1, n.close);
  inner = inner.replace(/^\s+/, '').replace(/\s+$/, '');
  // start of line (only whitespace before \footnote on its line)?
  let k = n.s;
  while (k > 0 && (src[k - 1] === ' ' || src[k - 1] === '\t')) k--;
  const atLineStart = k === 0 || src[k - 1] === '\n' || src[k - 1] === '\r';
  let s = n.s;
  let lead = '';
  if (!atLineStart) {
    const prev = src[n.s - 1];
    if (prev === ' ' || prev === '\t' || prev === '~') lead = '';
    else lead = ' ';
  }
  const t = lead + '(' + inner + ')';
  return { edits: [{ s, e: n.e, t }], caret: s + t.length, inner, atLineStart };
}

// ---- 3. Audit Footnotes: Placement, Length & Punctuation (read-only) -----------------------------

function wordCount(text) {
  const plain = text.replace(/\\[A-Za-z@]+\*?/g, ' ').replace(/[{}$~\\]/g, ' ');
  return plain.split(/\s+/).filter(Boolean).length;
}

function snippet(text, max = 48) {
  const t = text.replace(/\s+/g, ' ').trim();
  return t.length > max ? t.slice(0, max - 1) + '\u2026' : t;
}

export function auditFootnotesPunctuation(src) {
  src = String(src || '');
  const masked = maskIgnoredExtended(src);
  const notes = findFootnotes(src, masked);
  const rows = [];
  const counts = { space: 0, punct: 0, long: 0, empty: 0 };
  notes.forEach((n, idx) => {
    const line = lineOf(src, n.s);
    const inner = src.slice(n.open + 1, n.close);
    const num = idx + 1;
    const base = { pos: n.s, line, f: undefined };
    if (n.s > 0 && (masked[n.s - 1] === ' ' || masked[n.s - 1] === '\t')) {
      counts.space++;
      rows.push({ ...base, kind: 'space', title: 'Footnote ' + num + ': space before \\footnote', detail: 'line ' + line + ' \u00b7 WARN \u00b7 the mark should hug the preceding word or punctuation \u00b7 "' + snippet(inner) + '"' });
    }
    let k = n.e;
    while (k < src.length && (src[k] === ' ' || src[k] === '\t')) k++;
    if (k < src.length && '.,;:'.includes(src[k]) && masked[k] === src[k]) {
      counts.punct++;
      rows.push({ ...base, kind: 'punct', title: 'Footnote ' + num + ': placed before "' + src[k] + '"', detail: 'line ' + line + ' \u00b7 WARN \u00b7 put \\footnote after the punctuation mark \u00b7 "' + snippet(inner) + '"' });
    }
    if (!inner.trim()) {
      counts.empty++;
      rows.push({ ...base, kind: 'empty', title: 'Footnote ' + num + ': empty footnote', detail: 'line ' + line + ' \u00b7 WARN \u00b7 \\footnote{} has no text' });
    } else {
      const w = wordCount(inner);
      if (w > LONG_FOOTNOTE_WORDS) {
        counts.long++;
        rows.push({ ...base, kind: 'long', title: 'Footnote ' + num + ': very long (' + w + ' words)', detail: 'line ' + line + ' \u00b7 NOTE \u00b7 more than ' + LONG_FOOTNOTE_WORDS + ' words; consider moving it into the text or an appendix \u00b7 "' + snippet(inner) + '"' });
      }
    }
  });
  rows.sort((x, y) => x.pos - y.pos);
  return { rows, notes: notes.length, ...counts };
}

export function openFootnotePunctuationAudit(app, f) {
  if (!app || !app.files || !app.files.size) { if (app && app.toast) app.toast('Open a document first.'); return false; }
  if (!f || !app.files.has(f)) f = app.main;
  const src = app.src(f);
  if (typeof src !== 'string') return false;
  const r = auditFootnotesPunctuation(src);
  if (!r.notes) { if (app.toast) app.toast('No \\footnote{...} found in ' + f + '.'); return true; }
  if (!r.rows.length) { if (app.toast) app.toast('All ' + r.notes + ' footnote' + (r.notes === 1 ? '' : 's') + ' look well placed.'); return true; }
  const summary = 'Footnotes: ' + r.notes + ' \\footnote' + (r.notes === 1 ? '' : 's') + ' \u00b7 ' + r.space + ' with space before \u00b7 '
    + r.punct + ' before punctuation \u00b7 ' + r.long + ' very long \u00b7 ' + r.empty + ' empty';
  const rows = r.rows.map((it) => ({ ...it, f }));
  return openAuditPop(app, f, 'pop-notes55-audit', 'Audit Footnotes: Placement, Length & Punctuation', summary, rows, 'No footnote issues found.');
}
