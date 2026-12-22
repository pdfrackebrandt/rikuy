// Power-user UI/UX wave 73: Inequality Notation Ergonomics (Tell Me only).
//   - Insert Less-or-Equal (\leq, in $...$ outside math)
//   - Cycle Inequality Sign at Caret (\leq -> \leqslant -> \geq -> \geqslant -> \neq -> \leq; \le / \ge join their family)
//   - Audit Inequality Notation (read-only): ASCII "<=" / ">=" / "!=" in math, mixed \leq / \leqslant
//     (and \geq / \geqslant) styles, mixed \leq / \le (and \geq / \ge) spellings
import { openAuditPop } from './proseergo.js';
import { maskedOf, topRegions, bounds, inside, insertCore, row, bodyStartOf } from './notate71.js';

const INEQ_RE = /\\(leqslant|geqslant|leq|geq|le|ge|neq|ne)(?![A-Za-z])/g;
const FAM = { leq: 'leq', le: 'leq', leqslant: 'leq', geq: 'geq', ge: 'geq', geqslant: 'geq', neq: 'neq', ne: 'neq' };
const CYCLE = ['leq', 'leqslant', 'geq', 'geqslant', 'neq'];
const CIDX = { leq: 0, le: 0, leqslant: 1, geq: 2, ge: 2, geqslant: 3, neq: 4, ne: 4 };

export function findIneqs(masked) {
  const out = [];
  INEQ_RE.lastIndex = 0;
  for (let m; (m = INEQ_RE.exec(masked));) out.push({ s: m.index, e: m.index + m[0].length, kind: m[1] });
  return out;
}

// ---- 1. Insert Less-or-Equal ---------------------------------------------------------------------

export function insertLeqEdits(src, selA, selB) {
  const [a, b] = bounds(selA, selB);
  src = String(src || '');
  const core = '\\leq';
  const r = insertCore(src, a, b, core, core.length, 0, false);
  return { ...r, sel: { a: r.sel.a, b: r.sel.a } };
}

// ---- 2. Cycle Inequality Sign at Caret -----------------------------------------------------------

export function cycleIneqEdits(src, selA, selB) {
  src = String(src || '');
  const [a, b] = bounds(selA, selB);
  const masked = maskedOf(src);
  const hits = findIneqs(masked).filter(inside(a, b)).sort((x, y) => (x.e - x.s) - (y.e - y.s));
  if (!hits.length) return { error: 'none' };
  const hit = hits[0];
  const t = '\\' + CYCLE[(CIDX[hit.kind] + 1) % CYCLE.length];
  return { ok: true, from: '\\' + hit.kind, to: t, edits: [{ s: hit.s, e: hit.e, t }], pos: hit.s + t.length };
}

// ---- 3. Audit Inequality Notation (read-only) ----------------------------------------------------

function mixedCheck(list, isA, isB, nameA, nameB, rows, counts, key, src) {
  const A = list.filter(isA), B = list.filter(isB);
  if (!A.length || !B.length) return;
  const minor = A.length < B.length ? A : B;
  for (const x of minor) {
    counts[key]++;
    const mine = minor === A ? nameA : nameB;
    rows.push(row(src, x.s, 'Mixed "' + mine + '" spelling', 'The document mixes ' + nameA + ' and ' + nameB + '; pick one spelling'));
  }
}

export function auditIneqs(src) {
  src = String(src || '');
  const masked = maskedOf(src);
  const bStart = bodyStartOf(src, masked);
  const rows = [];
  const counts = { ascii: 0, slant: 0, short: 0 };
  const regions = topRegions(masked, bStart);
  for (const r of regions) {
    const seg = masked.slice(r.s, r.e);
    const reA = /<=|>=|!=|=<(?!=)/g;
    for (let m; (m = reA.exec(seg));) {
      if (m[0] === '<=' && seg[m.index - 1] === '<') continue;
      counts.ascii++;
      const fix = { '<=': '\\leq', '=<': '\\leq', '>=': '\\geq', '!=': '\\neq' }[m[0]];
      rows.push(row(src, r.s + m.index, 'ASCII "' + m[0] + '" in math', 'Write the relation as ' + fix));
    }
  }
  const ineqs = findIneqs(masked).filter((x) => x.s >= bStart && regions.some((r) => r.s <= x.s && x.e <= r.e));
  mixedCheck(ineqs, (x) => x.kind === 'leq', (x) => x.kind === 'leqslant', '\\leq', '\\leqslant', rows, counts, 'slant', src);
  mixedCheck(ineqs, (x) => x.kind === 'geq', (x) => x.kind === 'geqslant', '\\geq', '\\geqslant', rows, counts, 'slant', src);
  mixedCheck(ineqs, (x) => x.kind === 'leq' || x.kind === 'leqslant', (x) => x.kind === 'le', '\\leq', '\\le', rows, counts, 'short', src);
  mixedCheck(ineqs, (x) => x.kind === 'geq' || x.kind === 'geqslant', (x) => x.kind === 'ge', '\\geq', '\\ge', rows, counts, 'short', src);
  rows.sort((x, y) => x.pos - y.pos);
  return { ...counts, issues: rows.length, rows };
}

export function openIneqAudit(app, f) {
  if (!app || !app.files || !app.files.size) { if (app && app.toast) app.toast('Open a document first.'); return false; }
  if (!f || !app.files.has(f)) f = app.main;
  const src = app.src(f);
  if (typeof src !== 'string') return false;
  const r = auditIneqs(src);
  if (!r.issues) { if (app.toast) app.toast('Inequality notation looks clean in ' + f + '.'); return true; }
  const summary = 'Inequality notation: ' + r.ascii + ' ASCII relation' + (r.ascii === 1 ? '' : 's') + ' · ' + r.slant + ' mixed slanted style · ' + r.short + ' mixed short spelling';
  return openAuditPop(app, f, 'pop-ineq73-audit', 'Audit Inequality Notation', summary, r.rows.map((it) => ({ ...it, f })), 'No inequality notation issues found.');
}
