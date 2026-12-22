// Power-user UI/UX wave 53: List, Enumerate & Itemize Ergonomics (Tell Me only).
//   - Cycle List Environment (itemize / enumerate / description)
//   - Sort Enclosing List Items Alphabetically
//   - Toggle Selected Lines vs. itemize List

import { eolOf } from '../preamble.js';
import { maskIgnoredExtended } from './mathclean.js';
import { findEnclosingList, parseTopLevelItems, sortListItemsEdit } from './listergo.js';

export const LIST_CYCLE_53 = ['itemize', 'enumerate', 'description'];

// ---- 1. Cycle List Environment ------------------------------------------------------------------

export function cycleListEnvironment53Edit(src, caret) {
  const list = findEnclosingList(src, caret);
  if (!list) return { error: 'Place the caret inside an itemize, enumerate or description list to cycle its type.' };
  const idx = LIST_CYCLE_53.indexOf(list.env);
  const next = LIST_CYCLE_53[(idx + 1) % LIST_CYCLE_53.length];
  const masked = maskIgnoredExtended(src);
  const nameSpan = (from, to) => {
    const seg = masked.slice(from, to);
    const o = seg.indexOf('{');
    const c = seg.lastIndexOf('}');
    return { s: from + o + 1, e: from + c };
  };
  const b = nameSpan(list.openS, list.openE);
  const e = nameSpan(list.closeS, list.closeE);
  return { edits: [{ s: b.s, e: b.e, t: next }, { s: e.s, e: e.e, t: next }], from: list.env, to: next };
}

// ---- 2. Sort Enclosing List Items Alphabetically ------------------------------------------------

export function sortListItems53Edit(src, caret) {
  const res = sortListItemsEdit(src, caret);
  if (res.error === 'no-list') return { error: 'Place the caret inside an itemize, enumerate or description list to sort its items.' };
  if (res.error === 'too-few') return { error: 'The enclosing list has fewer than 2 items; nothing to sort.' };
  if (res.error === 'already-sorted') return { error: 'The list items are already in alphabetical order.', noop: true };
  return { edits: [res.edit], env: res.env, count: res.count };
}

// ---- 3. Toggle Selected Lines vs. itemize List --------------------------------------------------

function lineStartOf(src, p) { return src.lastIndexOf('\n', p - 1) + 1; }
function lineEndOf(src, p) { const nl = src.indexOf('\n', p); return nl < 0 ? src.length : nl; }

function skipOpt(masked, pos) {
  let i = pos;
  while (i < masked.length && (masked[i] === ' ' || masked[i] === '\t')) i++;
  if (masked[i] !== '[') return { end: pos, label: '' };
  let depth = 0;
  for (let j = i; j < masked.length; j++) {
    const ch = masked[j];
    if (ch === '\\') { j++; continue; }
    if (ch === '[') depth++;
    else if (ch === ']') { depth--; if (depth === 0) return { end: j + 1, label: masked.slice(i + 1, j).trim() }; }
  }
  return { end: pos, label: '' };
}

function unwrapList(src, list) {
  const eol = eolOf(src);
  const body = src.slice(list.bodyS, list.closeS);
  const { items } = parseTopLevelItems(body);
  const openLineStart = lineStartOf(src, list.openS);
  const indent = /^[ \t]*/.exec(src.slice(openLineStart, list.openS))[0];
  const lines = [];
  for (const it of items) {
    const afterCmd = it.raw.slice(it.cmdRel + 5);
    const opt = skipOpt(maskIgnoredExtended(afterCmd), 0);
    let content = afterCmd.slice(opt.end);
    if (opt.label) content = opt.label + ' ' + content.replace(/^\s+/, '');
    const parts = content.replace(/^\s+/, '').replace(/\s+$/, '').split(/\r?\n/);
    parts.forEach((ln, k) => lines.push(k === 0 ? indent + ln.replace(/^[ \t]+/, '') : ln));
  }
  // Replace from the start of the \begin line through the end of the \end line (keeping its newline).
  let s = openLineStart;
  if (src.slice(openLineStart, list.openS).trim()) s = list.openS;
  let e = list.closeE;
  const tail = src.slice(list.closeE, lineEndOf(src, list.closeE));
  if (!tail.trim()) {
    const le = lineEndOf(src, list.closeE);
    e = le < src.length ? le + 1 : le;
    if (e === src.length && src[e - 1] !== '\n' && lines.length) { /* keep */ }
  }
  let t = lines.join(eol);
  if (e > 0 && src[e - 1] === '\n') t += eol;
  else if (e < src.length) t += eol;
  return { edits: [{ s, e, t }], pos: s, mode: 'unwrapped', env: list.env, count: lines.length };
}

export function convertLinesToItemize53Edit(src, a, b) {
  const lo = Math.min(a, b), hi = Math.max(a, b);
  const eol = eolOf(src);
  const multiline = hi > lo && /\n/.test(src.slice(lo, hi));
  if (!multiline) {
    const list = findEnclosingList(src, lo, new Set(['itemize', 'enumerate']));
    if (list) return unwrapList(src, list);
    if (hi === lo) {
      // collapsed caret outside a list: convert the caret's paragraph lines? Fall back to the current line.
      const ls = lineStartOf(src, lo), le = lineEndOf(src, lo);
      if (!src.slice(ls, le).trim()) return { error: 'Select the lines to turn into an itemize list, or place the caret inside an itemize or enumerate list to unwrap it.' };
      return wrapLines(src, ls, le, eol);
    }
  }
  let s = lineStartOf(src, lo);
  let e = lineEndOf(src, hi > lo && src[hi - 1] === '\n' ? hi - 1 : hi);
  return wrapLines(src, s, e, eol);
}

function wrapLines(src, s, e, eol) {
  const block = src.slice(s, e);
  const rawLines = block.split(/\r?\n/);
  const indent = /^[ \t]*/.exec(rawLines.find((l) => l.trim()) || '')[0];
  const items = [];
  for (const ln of rawLines) {
    if (!ln.trim()) continue;
    let t = ln.trim();
    t = t.replace(/^\\item\b\s*(?:\[[^\]]*\])?\s*/, '').replace(/^[-*•]\s+/, '');
    items.push(indent + '  \\item ' + t);
  }
  if (!items.length) return { error: 'Select at least one non-empty line to turn into an itemize list.' };
  const text = [indent + '\\begin{itemize}', ...items, indent + '\\end{itemize}'].join(eol);
  return { edits: [{ s, e, t: text }], pos: s + text.length, sel: { a: s, b: s + text.length }, mode: 'wrapped', count: items.length };
}
