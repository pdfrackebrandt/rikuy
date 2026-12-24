// Power-user UI/UX wave 111: Corner Quote (Quine corner) Notation Ergonomics (Tell Me only).
//   - Insert Corner Quotes (\ulcorner x \urcorner wrapping the selection; in $...$ outside math), with the
//     content selected; adds \usepackage{amssymb} when the preamble lacks it, in the same Undo step.
//   - Cycle Corner Quotes at Caret (\ulcorner x \urcorner -> \llcorner x \lrcorner -> \left\ulcorner x \right\urcorner
//     -> \left\llcorner x \right\lrcorner -> ...); adds \usepackage{amssymb} when the preamble lacks it.
//   - Audit Corner Quote Notation (read-only): unmatched \ulcorner / \urcorner or \llcorner / \lrcorner,
//     mixed upper and lower corners in one pair, and \left / \right on only one side of a pair.
//     Floor and ceiling pairs \lfloor / \lceil (wave 71) are not touched.
import { amssymbEdit } from './lcorner111.js';
import { maskedOf, topRegions, bounds, inside, insertCore, row, bodyStartOf } from './notate71.js';
import { openAuditPop } from './proseergo.js';

const CLOSE = { ulcorner: 'urcorner', llcorner: 'lrcorner', urcorner: 'ulcorner', lrcorner: 'llcorner' };
const TOK = /(?:\\(left|right)\s*)?\\(ulcorner|urcorner|llcorner|lrcorner)(?![A-Za-z])/g;
const isOpen = (n) => n === 'ulcorner' || n === 'llcorner';

function tokens(seg, base) {
  const out = [];
  TOK.lastIndex = 0;
  for (let m; (m = TOK.exec(seg));) {
    out.push({ s: base + m.index, e: base + m.index + m[0].length, size: m[1] || '', n: m[2], open: isOpen(m[2]) });
  }
  return out;
}

// Corner quote pairs: { s, e, kind: 'upper'|'lower', sized, inner, mixed, halfSized }
export function findCornerQuotes(masked, from = 0) {
  const out = [];
  const toks = tokens(masked.slice(from), from);
  for (let i = 0; i < toks.length; i++) {
    const o = toks[i];
    if (!o.open) continue;
    let depth = 0, c = null;
    for (let j = i + 1; j < toks.length; j++) {
      if (toks[j].open) depth++;
      else if (depth) depth--;
      else { c = toks[j]; break; }
    }
    if (!c) continue;
    const sized = o.size === 'left' && c.size === 'right';
    const halfSized = (o.size === 'left') !== (c.size === 'right');
    let innerEnd = c.s;
    if (c.size === 'right') {
      const pre = /\\right\s*$/.exec(masked.slice(o.e, c.s));
      if (pre) innerEnd = c.s - pre[0].length + (pre[0].length - pre[0].replace(/\s+$/, '').length);
      else innerEnd = c.s;
      // c.s already starts at \right when present
    }
    const inner = masked.slice(o.e, innerEnd).trim();
    out.push({ s: o.s, e: c.e, kind: o.n === 'ulcorner' ? 'upper' : 'lower', sized, halfSized, mixed: CLOSE[o.n] !== c.n, inner, close: c.n });
  }
  return out;
}

// ---- 1. Insert ------------------------------------------------------------------

export function insertCornerQuoteEdits(src, selA, selB) {
  const [a, b] = bounds(selA, selB);
  src = String(src || '');
  const inner = b > a ? src.slice(a, b).trim() || 'x' : 'x';
  const core = '\\ulcorner ' + inner + ' \\urcorner';
  const r = insertCore(src, a, b, core, core.indexOf(inner, 9), inner.length, false);
  const edits = [...r.edits];
  const pk = amssymbEdit(src);
  let shift = 0;
  if (pk) { edits.push({ s: pk.s, e: pk.e, t: pk.t }); if (pk.s <= a) shift = pk.t.length; }
  const s0 = r.sel.a + shift;
  return { ...r, edits, sel: { a: s0, b: s0 + inner.length }, inner, addedAmssymb: !!pk };
}

// ---- 2. Cycle at Caret ---------------------------------------------------------------

const STATES = [['upper', false], ['lower', false], ['upper', true], ['lower', true]];
export function cqLabel(kind, sized) {
  const L = kind === 'upper' ? 'ulcorner' : 'llcorner', R = kind === 'upper' ? 'urcorner' : 'lrcorner';
  return sized ? '\\left\\' + L + ' \u2026 \\right\\' + R : '\\' + L + ' \u2026 \\' + R;
}

export function cycleCornerQuoteEdits(src, selA, selB) {
  src = String(src || '');
  const [a, b] = bounds(selA, selB);
  const masked = maskedOf(src);
  const hits = findCornerQuotes(masked).filter(inside(a, b)).sort((x, y) => (x.e - x.s) - (y.e - y.s));
  if (!hits.length) return { error: 'none' };
  const hit = hits[0];
  let cur = STATES.findIndex(([k, s]) => k === hit.kind && s === hit.sized);
  if (cur < 0) cur = STATES.findIndex(([k]) => k === hit.kind);
  const [kind, sized] = STATES[(cur + 1) % STATES.length];
  const L = kind === 'upper' ? 'ulcorner' : 'llcorner', R = kind === 'upper' ? 'urcorner' : 'lrcorner';
  const t = sized ? '\\left\\' + L + ' ' + hit.inner + ' \\right\\' + R : '\\' + L + ' ' + hit.inner + ' \\' + R;
  const edits = [{ s: hit.s, e: hit.e, t }];
  let shift = 0;
  const pk = amssymbEdit(src);
  if (pk) {
    edits.push({ s: pk.s, e: pk.e, t: pk.t });
    if (pk.s <= hit.s) shift = pk.t.length;
  }
  return { ok: true, from: cqLabel(hit.kind, hit.sized), to: cqLabel(kind, sized), edits, pos: hit.s + shift + t.length, addedAmssymb: !!pk };
}

// ---- 3. Audit corner quote notation (read-only) ---------------------------------------------------

export function auditCornerQuote(src) {
  src = String(src || '');
  const masked = maskedOf(src);
  const bStart = bodyStartOf(src, masked);
  const rows = [];
  const counts = { unmatched: 0, mixed: 0, halfsized: 0 };
  for (const r of topRegions(masked, bStart)) {
    const toks = tokens(masked.slice(r.s, r.e), r.s);
    const stack = [];
    const matched = new Set();
    for (const t of toks) {
      if (t.open) { stack.push(t); continue; }
      const top = stack.pop();
      if (!top) {
        counts.unmatched++;
        rows.push(row(src, t.s, 'Unmatched "\\' + t.n + '"', 'No matching \\' + CLOSE[t.n] + ' before it'));
        continue;
      }
      matched.add(top); matched.add(t);
      if (CLOSE[top.n] !== t.n) {
        counts.mixed++;
        rows.push(row(src, top.s, 'Mixed corners "\\' + top.n + ' \u2026 \\' + t.n + '"', 'Close \\' + top.n + ' with \\' + CLOSE[top.n] + ', or open with \\' + CLOSE[t.n]));
      }
      if ((top.size === 'left') !== (t.size === 'right')) {
        counts.halfsized++;
        rows.push(row(src, top.s, 'Half-sized corner pair "\\' + top.n + ' \u2026 \\' + t.n + '"', 'Use \\left and \\right on both sides, or on neither'));
      }
    }
    for (const o of stack) {
      counts.unmatched++;
      rows.push(row(src, o.s, 'Unmatched "\\' + o.n + '"', 'Add the closing \\' + CLOSE[o.n]));
    }
  }
  rows.sort((x, y) => x.pos - y.pos);
  return { ...counts, issues: rows.length, rows };
}

export function openCornerQuoteAudit(app, f) {
  if (!app || !app.files || !app.files.size) { if (app && app.toast) app.toast('Open a document first.'); return false; }
  if (!f || !app.files.has(f)) f = app.main;
  const src = app.src(f);
  if (typeof src !== 'string') return false;
  const r = auditCornerQuote(src);
  if (!r.issues) { if (app && app.toast) app.toast('Corner quote notation looks clean in ' + f + '.'); return true; }
  const summary = 'Corner quote notation: ' + r.unmatched + ' unmatched \u00b7 ' + r.mixed + ' mixed \u00b7 ' + r.halfsized + ' half-sized';
  return openAuditPop(app, f, 'pop-cornerquote111-audit', 'Audit Corner Quote Notation', summary, r.rows.map((it) => ({ ...it, f })), 'No corner quote notation issues found.');
}
