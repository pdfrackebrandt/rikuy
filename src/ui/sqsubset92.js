// Power-user UI/UX wave 92: Square Subset Relation Notation Ergonomics (Tell Me only).
//   - Insert Square Subset Or Equal (\sqsubseteq, in $...$ outside math). \sqsubseteq and
//     \sqsupseteq are built into the LaTeX kernel, so no package is ever added.
//   - Cycle Square Subset Relation at Caret (\sqsubseteq <-> \sqsupseteq). The plain set relations
//     \subset / \subseteq / \supset / \supseteq (wave 74) and \sqcup / \sqcap (wave 87) are left alone.
//   - Audit Square Subset Relation Notation (read-only): pasted Unicode ⊑ ⊒, and spelled-out
//     "sqsubseteq" / "sqsupseteq" / "square subset" / "square superset" in math.
import { openAuditPop } from './proseergo.js';
import { maskedOf, topRegions, bounds, inside, insertCore, row, bodyStartOf } from './notate71.js';

const SYM_RE = /\\(sqsubseteq|sqsupseteq)(?![A-Za-z])/g;
const RING = ['sqsubseteq', 'sqsupseteq'];

export function findSymbols(masked) {
  const out = [];
  SYM_RE.lastIndex = 0;
  for (let m; (m = SYM_RE.exec(masked));) out.push({ s: m.index, e: m.index + m[0].length, kind: m[1] });
  return out;
}

// ---- 1. Insert Square Subset Or Equal ------------------------------------------------------------------------

export function insertSqsubseteqEdits(src, selA, selB) {
  const [a, b] = bounds(selA, selB);
  src = String(src || '');
  const core = '\\sqsubseteq';
  const r = insertCore(src, a, b, core, core.length, 0, false);
  return { ...r, sel: { a: r.sel.a, b: r.sel.a } };
}

// ---- 2. Cycle Square Subset Relation at Caret ---------------------------------------------------

export function cycleSqSubsetEdits(src, selA, selB) {
  src = String(src || '');
  const [a, b] = bounds(selA, selB);
  const masked = maskedOf(src);
  const hits = findSymbols(masked).filter(inside(a, b)).sort((x, y) => (x.e - x.s) - (y.e - y.s));
  if (!hits.length) return { error: 'none' };
  const hit = hits[0];
  const nk = RING[(RING.indexOf(hit.kind) + 1) % RING.length];
  const t = '\\' + nk;
  return { ok: true, from: '\\' + hit.kind, to: t, edits: [{ s: hit.s, e: hit.e, t }], pos: hit.s + t.length };
}

// ---- 3. Audit Square Subset Relation Notation (read-only) ---------------------------------------

export function auditSqSubset(src) {
  src = String(src || '');
  const masked = maskedOf(src);
  const bStart = bodyStartOf(src, masked);
  const rows = [];
  const counts = { unicode: 0, spelled: 0 };
  for (const r of topRegions(masked, bStart)) {
    const seg = masked.slice(r.s, r.e);
    const reU = /[\u2291\u2292]/g;
    for (let m; (m = reU.exec(seg));) {
      counts.unicode++;
      rows.push(row(src, r.s + m.index, 'Unicode "' + m[0] + '" in math', 'Write the symbol as ' + (m[0] === '\u2291' ? '\\sqsubseteq' : '\\sqsupseteq')));
    }
    const reS = /(?<![\\A-Za-z])(sqsubseteq|sqsupseteq|square subsets or equal|square subset or equal|square supersets or equal|square superset or equal|square subsets|square subset|square supersets|square superset)(?![A-Za-z])/g;
    for (let m; (m = reS.exec(seg));) {
      counts.spelled++;
      rows.push(row(src, r.s + m.index, 'Spelled-out "' + m[1] + '" in math', 'Write the symbol as ' + (/sup/.test(m[1]) ? '\\sqsupseteq' : '\\sqsubseteq')));
    }
  }
  rows.sort((x, y) => x.pos - y.pos);
  return { ...counts, issues: rows.length, rows };
}

export function openSqSubsetAudit(app, f) {
  if (!app || !app.files || !app.files.size) { if (app && app.toast) app.toast('Open a document first.'); return false; }
  if (!f || !app.files.has(f)) f = app.main;
  const src = app.src(f);
  if (typeof src !== 'string') return false;
  const r = auditSqSubset(src);
  if (!r.issues) { if (app.toast) app.toast('Square subset relation notation looks clean in ' + f + '.'); return true; }
  const summary = 'Square subset relation notation: ' + r.unicode + ' Unicode symbol' + (r.unicode === 1 ? '' : 's') + ' \u00b7 ' + r.spelled + ' spelled-out';
  return openAuditPop(app, f, 'pop-sqsubset92-audit', 'Audit Square Subset Relation Notation', summary, r.rows.map((it) => ({ ...it, f })), 'No square subset relation notation issues found.');
}
