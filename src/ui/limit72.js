// Power-user UI/UX wave 72: Limit Notation Ergonomics (Tell Me only).
//   - Insert Limit (\lim_{x \to a}, wrapping the selection as the limit condition; in $...$ outside math)
//   - Cycle Limit Operator at Caret (\lim -> \limsup -> \liminf -> \varlimsup -> \varliminf -> \lim), scripts kept
//   - Audit Limit Notation (read-only): bare italic "lim" in math, \lim without a condition,
//     "->" / "-->" arrows inside a limit condition, mixed \limsup and \varlimsup styles
import { openAuditPop } from './proseergo.js';
import { maskedOf, topRegions, bounds, inside, braceGroup, insertCore, row, bodyStartOf } from './notate71.js';

const LIM_RE = /\\(varlimsup|varliminf|limsup|liminf|lim)(?![A-Za-z])/g;
const LIM_OPS = ['lim', 'limsup', 'liminf', 'varlimsup', 'varliminf'];

// A script argument (_ or ^) at i: { arg: {s, e, inner}, e } or null.
export function scriptAt(s, i, ch) {
  while (s[i] === ' ' || s[i] === '\n') i++;
  if (s[i] !== ch) return null;
  let j = i + 1;
  while (s[j] === ' ') j++;
  if (s[j] === '{') {
    const g = braceGroup(s, j);
    return g ? { arg: { s: g.s + 1, e: g.e - 1, inner: g.inner }, e: g.e, braced: true } : null;
  }
  if (s[j] === '\\') {
    const m = /^\\[A-Za-z]+\*?|^\\./.exec(s.slice(j));
    const n = m ? m[0].length : 1;
    return { arg: { s: j, e: j + n, inner: s.slice(j, j + n) }, e: j + n, braced: false };
  }
  if (j < s.length && !/[\s$]/.test(s[j])) return { arg: { s: j, e: j + 1, inner: s[j] }, e: j + 1, braced: false };
  return null;
}

// Limit operators: { s, e, op, sub, sup } (e includes trailing scripts)
export function findLimits(masked) {
  const out = [];
  LIM_RE.lastIndex = 0;
  for (let m; (m = LIM_RE.exec(masked));) {
    const opEnd = m.index + m[0].length;
    let sub = scriptAt(masked, opEnd, '_'), sup = scriptAt(masked, opEnd, '^');
    let e = opEnd;
    if (sub && sup) {
      // whichever comes first, then the other
      if (sup.arg.s < sub.arg.s) { sub = scriptAt(masked, sup.e, '_'); e = sub ? sub.e : sup.e; }
      else { sup = scriptAt(masked, sub.e, '^'); e = sup ? sup.e : sub.e; }
    } else if (sub || sup) {
      const first = sub || sup;
      const other = scriptAt(masked, first.e, sub ? '^' : '_');
      if (other) { if (sub) sup = other; else sub = other; e = other.e; } else e = first.e;
    }
    out.push({ s: m.index, opEnd, e, op: m[1], sub, sup });
  }
  return out;
}

// ---- 1. Insert Limit -----------------------------------------------------------------------------

export function insertLimitEdits(src, selA, selB) {
  const [a, b] = bounds(selA, selB);
  src = String(src || '');
  const inner = b > a ? src.slice(a, b).trim() || 'x \\to a' : 'x \\to a';
  const core = '\\lim_{' + inner + '}';
  return { ...insertCore(src, a, b, core, 6, inner.length, false), inner };
}

// ---- 2. Cycle Limit Operator at Caret ------------------------------------------------------------

export function cycleLimitOpEdits(src, selA, selB) {
  src = String(src || '');
  const [a, b] = bounds(selA, selB);
  const masked = maskedOf(src);
  const hits = findLimits(masked).filter(inside(a, b)).sort((x, y) => (x.e - x.s) - (y.e - y.s));
  if (!hits.length) return { error: 'none' };
  const hit = hits[0];
  const next = LIM_OPS[(LIM_OPS.indexOf(hit.op) + 1) % LIM_OPS.length];
  const t = '\\' + next;
  return { ok: true, from: '\\' + hit.op, to: t, edits: [{ s: hit.s, e: hit.opEnd, t }], pos: hit.s + t.length + (hit.e - hit.opEnd) };
}

// ---- 3. Audit Limit Notation (read-only) ---------------------------------------------------------

export function auditLimits(src) {
  src = String(src || '');
  const masked = maskedOf(src);
  const bStart = bodyStartOf(src, masked);
  const rows = [];
  const counts = { bare: 0, nosub: 0, arrow: 0, mixed: 0 };
  const regions = topRegions(masked, bStart);
  for (const r of regions) {
    const seg = masked.slice(r.s, r.e);
    const reB = /(?<![A-Za-z\\@])lim(?![A-Za-z])/g;
    for (let m; (m = reB.exec(seg));) {
      counts.bare++;
      rows.push(row(src, r.s + m.index, 'Bare "lim" in math', 'Write the operator as \\lim so it is set upright'));
    }
  }
  const lims = findLimits(masked).filter((x) => x.s >= bStart && regions.some((r) => r.s <= x.s && x.e <= r.e));
  for (const x of lims) {
    if (x.op === 'lim' && !x.sub) {
      counts.nosub++;
      rows.push(row(src, x.s, '"\\lim" without a limit condition', 'Add the condition, e.g. \\lim_{x \\to a}'));
    }
    if (x.sub) {
      const cond = masked.slice(x.sub.arg.s, x.sub.arg.e);
      const k = /-{1,}>|→/.exec(cond);
      if (k) {
        counts.arrow++;
        rows.push(row(src, x.sub.arg.s + k.index, 'Arrow "' + k[0] + '" in a limit condition', 'Write the arrow as \\to, e.g. x \\to 0'));
      }
    }
  }
  const sups = lims.filter((x) => /^(var)?lim(sup|inf)$/.test(x.op));
  const vars = sups.filter((x) => x.op.startsWith('var')), plain = sups.filter((x) => !x.op.startsWith('var'));
  if (vars.length && plain.length) {
    const minor = vars.length < plain.length ? vars : plain;
    for (const x of minor) {
      counts.mixed++;
      rows.push(row(src, x.s, 'Mixed "\\' + x.op + '" style', 'The document mixes \\limsup/\\liminf and \\varlimsup/\\varliminf; pick one style'));
    }
  }
  rows.sort((x, y) => x.pos - y.pos);
  return { ...counts, issues: rows.length, rows };
}

export function openLimitAudit(app, f) {
  if (!app || !app.files || !app.files.size) { if (app && app.toast) app.toast('Open a document first.'); return false; }
  if (!f || !app.files.has(f)) f = app.main;
  const src = app.src(f);
  if (typeof src !== 'string') return false;
  const r = auditLimits(src);
  if (!r.issues) { if (app.toast) app.toast('Limit notation looks clean in ' + f + '.'); return true; }
  const summary = 'Limit notation: ' + r.bare + ' bare lim · ' + r.nosub + ' without condition · ' + r.arrow + ' text arrow · ' + r.mixed + ' mixed lim sup style';
  return openAuditPop(app, f, 'pop-limit72-audit', 'Audit Limit Notation', summary, r.rows.map((it) => ({ ...it, f })), 'No limit notation issues found.');
}
