// Power-user UI/UX wave 75: Set Operation Notation Ergonomics (Tell Me only).
//   - Insert Union (\cup, in $...$ outside math)
//   - Cycle Set Operation at Caret (\cup -> \cap -> \setminus -> \cup; big \bigcup -> \bigcap -> \bigsqcup -> \bigcup)
//   - Audit Set Operation Notation (read-only): spelled-out "cup" / "cap" / "union" / "intersection" / "setminus",
//     pasted Unicode ∪ ∩ ∖ ⋃ ⋂, and the deprecated plain-TeX \union / \intersection.
import { openAuditPop } from './proseergo.js';
import { maskedOf, topRegions, bounds, inside, insertCore, row, bodyStartOf } from './notate71.js';

const OP_RE = /\\(bigcup|bigcap|bigsqcup|setminus|cup|cap)(?![A-Za-z])/g;
const SMALL = ['cup', 'cap', 'setminus'];
const BIG = ['bigcup', 'bigcap', 'bigsqcup'];

export function findSetOps(masked) {
  const out = [];
  OP_RE.lastIndex = 0;
  for (let m; (m = OP_RE.exec(masked));) out.push({ s: m.index, e: m.index + m[0].length, kind: m[1] });
  return out;
}

// ---- 1. Insert Union -----------------------------------------------------------------------------

export function insertUnionEdits(src, selA, selB) {
  const [a, b] = bounds(selA, selB);
  src = String(src || '');
  const core = '\\cup';
  const r = insertCore(src, a, b, core, core.length, 0, false);
  return { ...r, sel: { a: r.sel.a, b: r.sel.a } };
}

// ---- 2. Cycle Set Operation at Caret -------------------------------------------------------------

export function cycleSetOpEdits(src, selA, selB) {
  src = String(src || '');
  const [a, b] = bounds(selA, selB);
  const masked = maskedOf(src);
  const hits = findSetOps(masked).filter(inside(a, b)).sort((x, y) => (x.e - x.s) - (y.e - y.s));
  if (!hits.length) return { error: 'none' };
  const hit = hits[0];
  const ring = BIG.includes(hit.kind) ? BIG : SMALL;
  const t = '\\' + ring[(ring.indexOf(hit.kind) + 1) % ring.length];
  return { ok: true, from: '\\' + hit.kind, to: t, edits: [{ s: hit.s, e: hit.e, t }], pos: hit.s + t.length };
}

// ---- 3. Audit Set Operation Notation (read-only) -------------------------------------------------

export function auditSetOps(src) {
  src = String(src || '');
  const masked = maskedOf(src);
  const bStart = bodyStartOf(src, masked);
  const rows = [];
  const counts = { spelled: 0, unicode: 0, legacy: 0 };
  const spelledFix = { cup: '\\cup', cap: '\\cap', union: '\\cup', intersection: '\\cap', intersect: '\\cap', setminus: '\\setminus' };
  const uniFix = { '∪': '\\cup', '∩': '\\cap', '∖': '\\setminus', '⋃': '\\bigcup', '⋂': '\\bigcap' };
  for (const r of topRegions(masked, bStart)) {
    const seg = masked.slice(r.s, r.e);
    const reS = /(?<![\\A-Za-z])(cup|cap|union|intersection|intersect|setminus)(?![A-Za-z])/g;
    for (let m; (m = reS.exec(seg));) {
      counts.spelled++;
      rows.push(row(src, r.s + m.index, 'Spelled-out "' + m[1] + '" in math', 'Write the operation as ' + spelledFix[m[1]]));
    }
    const reU = /[∪∩∖⋃⋂]/g;
    for (let m; (m = reU.exec(seg));) {
      counts.unicode++;
      rows.push(row(src, r.s + m.index, 'Unicode "' + m[0] + '" in math', 'Write the operation as ' + uniFix[m[0]]));
    }
    const reL = /\\(union|intersection)(?![A-Za-z])/g;
    for (let m; (m = reL.exec(seg));) {
      counts.legacy++;
      rows.push(row(src, r.s + m.index, 'Deprecated "\\' + m[1] + '"', 'Use ' + (m[1] === 'union' ? '\\cup' : '\\cap') + ' instead'));
    }
  }
  rows.sort((x, y) => x.pos - y.pos);
  return { ...counts, issues: rows.length, rows };
}

export function openSetOpAudit(app, f) {
  if (!app || !app.files || !app.files.size) { if (app && app.toast) app.toast('Open a document first.'); return false; }
  if (!f || !app.files.has(f)) f = app.main;
  const src = app.src(f);
  if (typeof src !== 'string') return false;
  const r = auditSetOps(src);
  if (!r.issues) { if (app.toast) app.toast('Set operation notation looks clean in ' + f + '.'); return true; }
  const summary = 'Set operation notation: ' + r.spelled + ' spelled-out · ' + r.unicode + ' Unicode symbol' + (r.unicode === 1 ? '' : 's') + ' · ' + r.legacy + ' deprecated command' + (r.legacy === 1 ? '' : 's');
  return openAuditPop(app, f, 'pop-setop75-audit', 'Audit Set Operation Notation', summary, r.rows.map((it) => ({ ...it, f })), 'No set operation notation issues found.');
}
