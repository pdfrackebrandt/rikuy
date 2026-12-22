// Power-user UI/UX wave 74: Summation & Product Notation Ergonomics (Tell Me only).
//   - Insert Summation (\sum_{i=1}^{n} x_i, the selection becomes the summand; in $...$ outside math)
//   - Cycle Summation / Product at Caret (\sum -> \prod -> \coprod -> \sum, keeping the limits)
//   - Audit Summation & Product Notation (read-only): spelled-out "sum" / "prod" / "product" in math,
//     unbraced multi-character limits such as \sum_i=1 or \prod^N+1, and operators without any limits
import { openAuditPop } from './proseergo.js';
import { maskedOf, topRegions, bounds, inside, insertCore, row, bodyStartOf } from './notate71.js';
import { scriptAt } from './limit72.js';

const SP_RE = /\\(sum|prod|coprod)(?![A-Za-z])/g;
const CYCLE = ['sum', 'prod', 'coprod'];

// Big operators: { s, e, kind, cmdEnd, sub, sup }
export function findSumProds(masked) {
  const out = [];
  SP_RE.lastIndex = 0;
  for (let m; (m = SP_RE.exec(masked));) {
    const cmdEnd = m.index + m[0].length;
    let i = cmdEnd;
    // skip \limits / \nolimits / \displaylimits
    for (;;) {
      const lm = /^\s*\\(?:no|display)?limits(?![A-Za-z])/.exec(masked.slice(i));
      if (!lm) break;
      i += lm[0].length;
    }
    const a1 = scriptAt(masked, i, '_'), b1 = scriptAt(masked, i, '^');
    let sub = a1, sup = b1, e = i;
    const first = a1 && b1 ? (a1.arg.s < b1.arg.s ? a1 : b1) : (a1 || b1);
    if (first) {
      const other = scriptAt(masked, first.e, first === a1 ? '^' : '_');
      if (other) { if (first === a1) sup = other; else sub = other; e = other.e; } else e = first.e;
    }
    out.push({ s: m.index, e, kind: m[1], cmdEnd, sub, sup });
  }
  return out;
}

// ---- 1. Insert Summation -------------------------------------------------------------------------

export function insertSummationEdits(src, selA, selB) {
  const [a, b] = bounds(selA, selB);
  src = String(src || '');
  const summand = b > a ? src.slice(a, b).trim() || 'x_i' : 'x_i';
  const pre = '\\sum_{i=1}^{n} ';
  const core = pre + summand;
  return { ...insertCore(src, a, b, core, pre.length, summand.length, false), summand };
}

// ---- 2. Cycle Summation / Product at Caret -------------------------------------------------------

export function cycleSumProdEdits(src, selA, selB) {
  src = String(src || '');
  const [a, b] = bounds(selA, selB);
  const masked = maskedOf(src);
  const hits = findSumProds(masked).filter(inside(a, b)).sort((x, y) => (x.e - x.s) - (y.e - y.s));
  if (!hits.length) return { error: 'none' };
  const hit = hits[0];
  const to = CYCLE[(CYCLE.indexOf(hit.kind) + 1) % CYCLE.length];
  const t = '\\' + to;
  return { ok: true, from: '\\' + hit.kind, to: t, edits: [{ s: hit.s, e: hit.cmdEnd, t }], pos: hit.s + t.length + (hit.e - hit.cmdEnd) };
}

// ---- 3. Audit Summation & Product Notation (read-only) -------------------------------------------

export function auditSumProds(src) {
  src = String(src || '');
  const masked = maskedOf(src);
  const bStart = bodyStartOf(src, masked);
  const rows = [];
  const counts = { spelled: 0, unbraced: 0, nolimits: 0 };
  const regions = topRegions(masked, bStart);
  for (const r of regions) {
    const seg = masked.slice(r.s, r.e);
    const re = /(?<![\\A-Za-z])(sum|prod|product)(?![A-Za-z])/g;
    for (let m; (m = re.exec(seg));) {
      counts.spelled++;
      const fix = m[1] === 'sum' ? '\\sum' : '\\prod';
      rows.push(row(src, r.s + m.index, 'Spelled-out "' + m[1] + '" in math', 'Write the operator as ' + fix + '_{...}^{...}'));
    }
  }
  const list = findSumProds(masked).filter((x) => x.s >= bStart && regions.some((r) => r.s <= x.s && x.e <= r.e));
  for (const x of list) {
    for (const [sc, ch] of [[x.sub, '_'], [x.sup, '^']]) {
      if (!sc || sc.braced) continue;
      const after = masked[sc.e] || '';
      const multi = sc.arg.inner.length > 1 && sc.arg.inner[0] === '\\';
      if (/[=+\-*/,]/.test(after) || multi) {
        counts.unbraced++;
        rows.push(row(src, x.s, 'Unbraced ' + (ch === '_' ? 'lower' : 'upper') + ' limit on \\' + x.kind, 'Only the first token is the limit; brace it, e.g. \\' + x.kind + ch + '{' + sc.arg.inner + (after && /[=+\-]/.test(after) ? after : '') + '...}'));
      }
    }
    if (!x.sub && !x.sup) {
      counts.nolimits++;
      rows.push(row(src, x.s, '"\\' + x.kind + '" without limits', 'Add the index range, e.g. \\' + x.kind + '_{i=1}^{n}, unless the sum runs over an implicit index'));
    }
  }
  rows.sort((x, y) => x.pos - y.pos);
  return { ...counts, issues: rows.length, rows };
}

export function openSumProdAudit(app, f) {
  if (!app || !app.files || !app.files.size) { if (app && app.toast) app.toast('Open a document first.'); return false; }
  if (!f || !app.files.has(f)) f = app.main;
  const src = app.src(f);
  if (typeof src !== 'string') return false;
  const r = auditSumProds(src);
  if (!r.issues) { if (app.toast) app.toast('Summation and product notation looks clean in ' + f + '.'); return true; }
  const summary = 'Summation & product notation: ' + r.spelled + ' spelled-out operator' + (r.spelled === 1 ? '' : 's') + ' · ' + r.unbraced + ' unbraced limit' + (r.unbraced === 1 ? '' : 's') + ' · ' + r.nolimits + ' without limits';
  return openAuditPop(app, f, 'pop-sumprod74-audit', 'Audit Summation & Product Notation', summary, r.rows.map((it) => ({ ...it, f })), 'No summation or product notation issues found.');
}
