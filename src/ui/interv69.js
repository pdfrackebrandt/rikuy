// Power-user UI/UX wave 69: Interval & Set-Range Notation Ergonomics (Tell Me only).
//   - Insert Interval Notation (\left[ a, b \right], wrapping the selection)
//   - Cycle Interval Endpoint Brackets ([a, b] -> (a, b) -> [a, b) -> (a, b] -> [a, b])
//   - Audit Interval & Range Notation (read-only): mismatched \left/\right interval delimiters, hyphen ranges
// Every document mutation is one atomic Undo step.

import { maskIgnoredExtended } from './mathclean.js';
import { lineOf } from './tikzergo.js';
import { openAuditPop } from './proseergo.js';
import { mathRegions, mathRegionAt, bodyStartOf } from './statnot62.js';

function topRegions(masked, bStart) {
  const regions = mathRegions(masked).filter((r) => r.e > bStart);
  return regions.filter((r) => !regions.some((t) => t !== r && t.s <= r.s && r.e <= t.e));
}

function snipOf(src, p) {
  const ls = src.lastIndexOf('\n', p - 1) + 1;
  let le = src.indexOf('\n', p);
  if (le < 0) le = src.length;
  return src.slice(ls, le).trim().slice(0, 110);
}

// ---- 1. Insert Interval Notation -----------------------------------------------------------------

export function insertIntervalNotationEdits(src, selA, selB) {
  src = String(src || '');
  const a = Math.min(selA, selB), b = Math.max(selA, selB);
  const masked = maskIgnoredExtended(src);
  const inMath = !!mathRegionAt(mathRegions(masked), a, b);
  const inner = b > a ? src.slice(a, b).trim() : 'a, b';
  const core = '\\left[ ' + inner + ' \\right]';
  const text = inMath ? core : '$' + core + '$';
  const innerStart = a + text.indexOf(inner, text.indexOf('\\left[') + 6);
  return {
    ok: true, inMath, inner, fromSelection: b > a,
    edits: [{ s: a, e: b, t: text }],
    sel: { a: innerStart, b: innerStart + inner.length },
    pos: a + text.length,
  };
}

// ---- 2. Cycle Interval Endpoint Brackets ---------------------------------------------------------

// Tokens: [{ kind: 'open'|'close', s, e, delim, left (bool: \left/\right prefixed), region }]
function delimTokens(masked, rs, re) {
  const out = [];
  let i = rs;
  while (i < re) {
    if (masked[i] === '\\') {
      const m = /^\\(left|right)\s*(\\[{}]|[[\]().])/.exec(masked.slice(i, i + 12));
      if (m) {
        const d = m[2];
        out.push({ kind: m[1] === 'left' ? 'open' : 'close', s: i, e: i + m[0].length, delim: d, left: true, prefix: m[0].length - d.length });
        i += m[0].length;
        continue;
      }
      i += 2;
      continue;
    }
    const c = masked[i];
    if (c === '[' || c === '(') out.push({ kind: 'open', s: i, e: i + 1, delim: c, left: false, prefix: 0 });
    else if (c === ']' || c === ')') out.push({ kind: 'close', s: i, e: i + 1, delim: c, left: false, prefix: 0 });
    i++;
  }
  return out;
}

// Matched delimiter pairs inside math regions, with nesting.
export function findDelimPairs(masked) {
  const pairs = [];
  const regions = mathRegions(masked);
  const top = regions.filter((r) => !regions.some((t) => t !== r && t.s <= r.s && r.e <= t.e));
  for (const r of top) {
    const toks = delimTokens(masked, r.s, r.e);
    const stack = [];
    for (const t of toks) {
      if (t.kind === 'open') stack.push(t);
      else {
        const o = stack.pop();
        if (!o) { pairs.push({ open: null, close: t, region: r }); continue; }
        pairs.push({ open: o, close: t, region: r });
      }
    }
    for (const o of stack) pairs.push({ open: o, close: null, region: r });
  }
  return pairs;
}

function topLevelComma(s) {
  let depth = 0;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (c === '\\') { i++; continue; }
    if (c === '{' || c === '(' || c === '[') depth++;
    else if (c === '}' || c === ')' || c === ']') depth--;
    else if (c === ',' && depth === 0) return true;
  }
  return false;
}

const STATES = ['[]', '()', '[)', '(]'];

export function cycleIntervalEndpointBracketsEdits(src, selA, selB) {
  src = String(src || '');
  const a = Math.min(selA, selB), b = Math.max(selA, selB);
  const masked = maskIgnoredExtended(src);
  const pairs = findDelimPairs(masked).filter((p) => p.open && p.close);
  // innermost pair enclosing [a, b] whose interior has a top-level comma (an interval, not f(x) or [opt])
  const enc = pairs
    .filter((p) => p.open.s <= a && b <= p.close.e && topLevelComma(masked.slice(p.open.e, p.close.s)))
    .sort((x, y) => (x.close.e - x.open.s) - (y.close.e - y.open.s));
  const hit = enc[0];
  if (!hit) return { error: 'none' };
  const o = hit.open, c = hit.close;
  if (!/^[\[\]()]$/.test(o.delim) || !/^[\[\]()]$/.test(c.delim)) return { error: 'none' };
  const cur = (o.delim === '[' ? '[' : '(') + (c.delim === ']' ? ']' : ')');
  const idx = STATES.indexOf(cur);
  const next = STATES[(idx + 1) % STATES.length];
  const openNew = next[0], closeNew = next[1];
  const edits = [];
  const oPos = o.s + o.prefix, cPos = c.s + c.prefix;
  if (o.delim !== openNew) edits.push({ s: oPos, e: oPos + 1, t: openNew });
  if (c.delim !== closeNew) edits.push({ s: cPos, e: cPos + 1, t: closeNew });
  return { ok: true, from: cur, to: next, edits, pos: b > a ? null : a };
}

// ---- 3. Audit Interval & Range Notation (read-only) ----------------------------------------------

export function auditIntervalAndRangeNotation(src) {
  src = String(src || '');
  const masked = maskIgnoredExtended(src);
  const bStart = bodyStartOf(src, masked);
  const rows = [];
  const counts = { mismatch: 0, hyphen: 0 };
  const pairs = findDelimPairs(masked);
  for (const p of pairs) {
    if (p.open && p.open.s < bStart) continue;
    if (p.close && p.close.s < bStart) continue;
    if (!p.open) {
      // unmatched close: only report sized \right] / \right) (plain ) and ] are too often optional-argument ends)
      if (!p.close.left || !/^[\]\)]$/.test(p.close.delim)) continue;
      const q = p.close.s;
      counts.mismatch++;
      rows.push({ title: 'Line ' + lineOf(src, q) + ' · "\\right' + p.close.delim + '" without matching \\left', detail: 'Add the opening \\left or remove this \\right: ' + snipOf(src, q), pos: q, line: lineOf(src, q) });
      continue;
    }
    if (!p.close) {
      if (!p.open.left || !/^[\[\(]$/.test(p.open.delim)) continue;
      const q = p.open.s;
      counts.mismatch++;
      rows.push({ title: 'Line ' + lineOf(src, q) + ' · "\\left' + p.open.delim + '" without matching \\right', detail: 'Close the interval with \\right] or \\right): ' + snipOf(src, q), pos: q, line: lineOf(src, q) });
      continue;
    }
    const o = p.open, c = p.close;
    // mismatched kinds: \left[ ... \right) is fine (half-open); [ ... ) plain is fine too. Only flag
    // a bracket closed by something that is not a bracket or parenthesis, e.g. \left[ ... \right\}
    const oIsInt = /^[\[\(]$/.test(o.delim), cIsInt = /^[\]\)]$/.test(c.delim);
    if ((o.left || c.left) && oIsInt && !cIsInt && c.delim !== '.') {
      const q = o.s;
      counts.mismatch++;
      rows.push({ title: 'Line ' + lineOf(src, q) + ' · Mismatched interval delimiters "' + o.delim + '" and "' + c.delim + '"', detail: 'Intervals close with ] or ): ' + snipOf(src, q), pos: q, line: lineOf(src, q) });
    }
    if (!oIsInt || !cIsInt) continue;
    if (o.delim !== '[' || c.delim !== ']') continue; // (0-1) is usually a difference
    // hyphen used as a range separator: [0-1], (a-b), [0--1]
    const inner = masked.slice(o.e, c.s);
    if (inner.includes(',')) continue;
    const m = /^\s*(\\?[A-Za-z]|-?\d+(?:\.\d+)?)\s*(--?|\u2013)\s*(\\?[A-Za-z]|\d+(?:\.\d+)?)\s*$/.exec(inner);
    if (!m) continue;
    const q = o.s;
    const isNum = (x) => /^-?\d/.test(x);
    if (isNum(m[1]) !== isNum(m[3])) continue; // [x-1] is a bracketed difference, not a range
    counts.hyphen++;
    rows.push({ title: 'Line ' + lineOf(src, q) + ' · Hyphen range "' + inner.trim() + '" inside ' + o.delim + ' ' + c.delim, detail: 'Separate interval endpoints with a comma, e.g. ' + o.delim + m[1] + ', ' + m[3] + c.delim + ': ' + snipOf(src, q), pos: q, line: lineOf(src, q) });
  }
  rows.sort((x, y) => x.pos - y.pos);
  return { ...counts, issues: rows.length, rows };
}

export function openIntervalRangeAudit(app, f) {
  if (!app || !app.files || !app.files.size) { if (app && app.toast) app.toast('Open a document first.'); return false; }
  if (!f || !app.files.has(f)) f = app.main;
  const src = app.src(f);
  if (typeof src !== 'string') return false;
  const r = auditIntervalAndRangeNotation(src);
  if (!r.issues) {
    if (app.toast) app.toast('Interval & range notation look clean in ' + f + '.');
    return true;
  }
  const summary = 'Interval & range notation: ' + r.mismatch + ' delimiter mismatch' + (r.mismatch === 1 ? '' : 'es')
    + ' · ' + r.hyphen + ' hyphen range' + (r.hyphen === 1 ? '' : 's');
  return openAuditPop(app, f, 'pop-interv69-audit', 'Audit Interval & Range Notation', summary,
    r.rows.map((it) => ({ ...it, f })), 'No interval or range notation issues found.');
}
