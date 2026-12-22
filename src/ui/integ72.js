// Power-user UI/UX wave 72: Integral Notation Ergonomics (Tell Me only).
//   - Insert Definite Integral (\int_{a}^{b} f(x) \, \mathrm{d}x, wrapping the selection as the integrand; in $...$ outside math)
//   - Cycle Integral Symbol at Caret (\int -> \iint -> \iiint -> \oint -> \int), limits kept
//   - Audit Integral Notation (read-only): unbraced multi-character limits on integrals (\int_ab, \int^10),
//     limits written as a superscript before the subscript (\int^1_0), mixed \mathrm{d}x and italic dx differentials
import { openAuditPop } from './proseergo.js';
import { maskedOf, topRegions, bounds, inside, insertCore, row, bodyStartOf } from './notate71.js';
import { scriptAt } from './limit72.js';

const INT_RE = /\\(iiiint|iiint|iint|oint|int)(?![A-Za-z])/g;
const INT_OPS = ['int', 'iint', 'iiint', 'oint'];

// Integrals: { s, e, op, opEnd, sub, sup, subFirst }
export function findIntegrals(masked) {
  const out = [];
  INT_RE.lastIndex = 0;
  for (let m; (m = INT_RE.exec(masked));) {
    const opEnd = m.index + m[0].length;
    const a1 = scriptAt(masked, opEnd, '_'), b1 = scriptAt(masked, opEnd, '^');
    let sub = a1, sup = b1, e = opEnd, subFirst = true;
    const first = a1 && b1 ? (a1.arg.s < b1.arg.s ? a1 : b1) : (a1 || b1);
    if (first) {
      subFirst = first === a1;
      const other = scriptAt(masked, first.e, subFirst ? '^' : '_');
      if (other) { if (subFirst) sup = other; else sub = other; e = other.e; } else e = first.e;
    }
    out.push({ s: m.index, opEnd, e, op: m[1], sub, sup, subFirst });
  }
  return out;
}

// ---- 1. Insert Definite Integral -----------------------------------------------------------------

export function insertIntegralEdits(src, selA, selB) {
  const [a, b] = bounds(selA, selB);
  src = String(src || '');
  const inner = b > a ? src.slice(a, b).trim() || 'f(x)' : 'f(x)';
  const pre = '\\int_{a}^{b} ';
  const core = pre + inner + ' \\, \\mathrm{d}x';
  return { ...insertCore(src, a, b, core, pre.length, inner.length, false), inner };
}

// ---- 2. Cycle Integral Symbol at Caret -----------------------------------------------------------

export function cycleIntegralEdits(src, selA, selB) {
  src = String(src || '');
  const [a, b] = bounds(selA, selB);
  const masked = maskedOf(src);
  const hits = findIntegrals(masked).filter(inside(a, b)).sort((x, y) => (x.e - x.s) - (y.e - y.s));
  if (!hits.length) return { error: 'none' };
  const hit = hits[0];
  const cur = hit.op === 'iiiint' ? 'iiint' : hit.op;
  const next = INT_OPS[(INT_OPS.indexOf(cur) + 1) % INT_OPS.length];
  const t = '\\' + next;
  return { ok: true, from: '\\' + hit.op, to: t, edits: [{ s: hit.s, e: hit.opEnd, t }], pos: hit.s + t.length + (hit.e - hit.opEnd) };
}

// ---- 3. Audit Integral Notation (read-only) ------------------------------------------------------

export function auditIntegrals(src) {
  src = String(src || '');
  const masked = maskedOf(src);
  const bStart = bodyStartOf(src, masked);
  const rows = [];
  const counts = { unbraced: 0, order: 0, mixed: 0 };
  const regions = topRegions(masked, bStart);
  const ints = findIntegrals(masked).filter((x) => x.s >= bStart && regions.some((r) => r.s <= x.s && x.e <= r.e));
  const diffs = { roman: [], italic: [] };
  for (const x of ints) {
    for (const [sc, ch] of [[x.sub, '_'], [x.sup, '^']]) {
      const run = sc && !sc.braced ? (/^[A-Za-z0-9]+/.exec(masked.slice(sc.arg.s)) || [''])[0] : '';
      if (run.length >= 2) {
        counts.unbraced++;
        rows.push(row(src, sc.arg.s - 1, 'Unbraced limit "' + ch + run + '" on \\' + x.op, 'Only the first character is the limit; brace it as ' + ch + '{' + run + '}'));
      }
    }
    if (x.sub && x.sup && !x.subFirst) {
      counts.order++;
      rows.push(row(src, x.s, 'Upper limit written before the lower limit on \\' + x.op, 'Write the lower limit first, \\' + x.op + '_{' + x.sub.arg.inner.trim() + '}^{' + x.sup.arg.inner.trim() + '}'));
    }
    // differential after the integral, on the same line and before the next relation / delimiter
    const tail = masked.slice(x.e, Math.min(masked.length, x.e + 60)).split(/\n|=|<|>|\\leq?(?![A-Za-z])|\\geq?(?![A-Za-z])|\\\\|\\end/)[0];
    const dm = /(\\mathrm\s*\{\s*d\s*\}|\\mathrm\s+d|\\operatorname\s*\{\s*d\s*\}|(?<![A-Za-z\\])d)(?=\s*[a-zA-Z](?![A-Za-z])|\s*\\[a-zA-Z])/.exec(tail);
    if (dm) diffs[dm[1] === 'd' ? 'italic' : 'roman'].push({ p: x.e + dm.index, roman: dm[1] !== 'd' });
  }
  if (diffs.roman.length && diffs.italic.length) {
    const minor = diffs.roman.length < diffs.italic.length ? diffs.roman : diffs.italic;
    for (const d of minor) {
      counts.mixed++;
      rows.push(row(src, d.p, d.roman ? 'Upright differential beside italic dx' : 'Italic differential beside \\mathrm{d}x', 'The document mixes \\mathrm{d}x and italic dx after integrals; pick one style'));
    }
  }
  rows.sort((x, y) => x.pos - y.pos);
  return { ...counts, issues: rows.length, rows };
}

export function openIntegralAudit(app, f) {
  if (!app || !app.files || !app.files.size) { if (app && app.toast) app.toast('Open a document first.'); return false; }
  if (!f || !app.files.has(f)) f = app.main;
  const src = app.src(f);
  if (typeof src !== 'string') return false;
  const r = auditIntegrals(src);
  if (!r.issues) { if (app.toast) app.toast('Integral notation looks clean in ' + f + '.'); return true; }
  const summary = 'Integral notation: ' + r.unbraced + ' unbraced limit' + (r.unbraced === 1 ? '' : 's') + ' · ' + r.order + ' upper-before-lower · ' + r.mixed + ' mixed differential style';
  return openAuditPop(app, f, 'pop-integ72-audit', 'Audit Integral Notation', summary, r.rows.map((it) => ({ ...it, f })), 'No integral notation issues found.');
}
