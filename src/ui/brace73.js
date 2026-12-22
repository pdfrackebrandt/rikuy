// Power-user UI/UX wave 73: Underbrace & Overbrace Annotation Ergonomics (Tell Me only).
//   - Insert Underbrace (\underbrace{x}_{label}, wrapping the selection as x; in $...$ outside math)
//   - Toggle Underbrace / Overbrace at Caret (\underbrace{x}_{l} <-> \overbrace{x}^{l})
//   - Audit Brace Annotations (read-only): \underbrace / \overbrace without a label, labels on the wrong side
//     (\underbrace^{l}, \overbrace_{l}), empty braced content
import { openAuditPop } from './proseergo.js';
import { maskedOf, topRegions, bounds, inside, braceGroup, insertCore, row, bodyStartOf } from './notate71.js';
import { scriptAt } from './limit72.js';

const BR_RE = /\\(underbrace|overbrace)(?![A-Za-z])/g;

// Brace annotations: { s, e, kind, cmdEnd, arg: {s,e,inner}|null, sub, sup }
export function findBraces(masked) {
  const out = [];
  BR_RE.lastIndex = 0;
  for (let m; (m = BR_RE.exec(masked));) {
    const cmdEnd = m.index + m[0].length;
    const g = braceGroup(masked, cmdEnd);
    const argEnd = g ? g.e : cmdEnd;
    const a1 = scriptAt(masked, argEnd, '_'), b1 = scriptAt(masked, argEnd, '^');
    let sub = a1, sup = b1, e = argEnd;
    const first = a1 && b1 ? (a1.arg.s < b1.arg.s ? a1 : b1) : (a1 || b1);
    if (first) {
      const other = scriptAt(masked, first.e, first === a1 ? '^' : '_');
      if (other) { if (first === a1) sup = other; else sub = other; e = other.e; } else e = first.e;
    }
    out.push({ s: m.index, e, kind: m[1], cmdEnd, arg: g ? { s: g.s + 1, e: g.e - 1, inner: g.inner } : null, sub, sup });
  }
  return out;
}

// ---- 1. Insert Underbrace ------------------------------------------------------------------------

export function insertUnderbraceEdits(src, selA, selB) {
  const [a, b] = bounds(selA, selB);
  src = String(src || '');
  const inner = b > a ? src.slice(a, b).trim() || 'x' : 'x';
  const pre = '\\underbrace{';
  const core = pre + inner + '}_{\\text{label}}';
  return { ...insertCore(src, a, b, core, pre.length, inner.length, false), inner };
}

// ---- 2. Toggle Underbrace / Overbrace at Caret ---------------------------------------------------

export function toggleBraceEdits(src, selA, selB) {
  src = String(src || '');
  const [a, b] = bounds(selA, selB);
  const masked = maskedOf(src);
  const hits = findBraces(masked).filter(inside(a, b)).sort((x, y) => (x.e - x.s) - (y.e - y.s));
  if (!hits.length) return { error: 'none' };
  const hit = hits[0];
  const under = hit.kind === 'underbrace';
  const to = under ? 'overbrace' : 'underbrace';
  const edits = [{ s: hit.s, e: hit.cmdEnd, t: '\\' + to }];
  // move the label to the side the new brace needs: underbrace -> subscript, overbrace -> superscript
  const wrong = under ? hit.sub : hit.sup;
  const right = under ? hit.sup : hit.sub;
  if (wrong && !right) {
    // locate the script marker before the argument
    let k = wrong.arg.s - 1;
    while (k > 0 && src[k] !== '_' && src[k] !== '^') k--;
    if (src[k] === (under ? '_' : '^')) edits.push({ s: k, e: k + 1, t: under ? '^' : '_' });
  }
  return { ok: true, from: '\\' + hit.kind, to: '\\' + to, edits, pos: hit.s + to.length + 1 + (hit.e - hit.cmdEnd) };
}

// ---- 3. Audit Brace Annotations (read-only) ------------------------------------------------------

export function auditBraces(src) {
  src = String(src || '');
  const masked = maskedOf(src);
  const bStart = bodyStartOf(src, masked);
  const rows = [];
  const counts = { nolabel: 0, side: 0, empty: 0 };
  const regions = topRegions(masked, bStart);
  const list = findBraces(masked).filter((x) => x.s >= bStart && regions.some((r) => r.s <= x.s && x.e <= r.e));
  for (const x of list) {
    const under = x.kind === 'underbrace';
    const good = under ? x.sub : x.sup, bad = under ? x.sup : x.sub;
    if (!good && !bad) {
      counts.nolabel++;
      rows.push(row(src, x.s, '"\\' + x.kind + '" without a label', under ? 'Add the label below, e.g. \\underbrace{...}_{\\text{label}}' : 'Add the label above, e.g. \\overbrace{...}^{\\text{label}}'));
    } else if (!good && bad) {
      counts.side++;
      rows.push(row(src, x.s, 'Label on the wrong side of \\' + x.kind, under ? 'An underbrace label goes below, as _{...}' : 'An overbrace label goes above, as ^{...}'));
    }
    if (!x.arg || !x.arg.inner.trim()) {
      counts.empty++;
      rows.push(row(src, x.s, '"\\' + x.kind + '" with empty content', 'Brace the expression the annotation spans, e.g. \\' + x.kind + '{x + y}'));
    }
  }
  rows.sort((x, y) => x.pos - y.pos);
  return { ...counts, issues: rows.length, rows };
}

export function openBraceAudit(app, f) {
  if (!app || !app.files || !app.files.size) { if (app && app.toast) app.toast('Open a document first.'); return false; }
  if (!f || !app.files.has(f)) f = app.main;
  const src = app.src(f);
  if (typeof src !== 'string') return false;
  const r = auditBraces(src);
  if (!r.issues) { if (app.toast) app.toast('Brace annotations look clean in ' + f + '.'); return true; }
  const summary = 'Brace annotations: ' + r.nolabel + ' without label · ' + r.side + ' label on wrong side · ' + r.empty + ' empty content';
  return openAuditPop(app, f, 'pop-brace73-audit', 'Audit Brace Annotations', summary, r.rows.map((it) => ({ ...it, f })), 'No brace annotation issues found.');
}
