// Power-user UI/UX wave 75: Blackboard Number Set Notation Ergonomics (Tell Me only).
//   - Insert Real Number Set (\mathbb{R}; a selected single letter such as N becomes \mathbb{N}; in $...$ outside math)
//   - Cycle Number Set at Caret (\mathbb{R} -> \mathbb{N} -> \mathbb{Z} -> \mathbb{Q} -> \mathbb{C} -> \mathbb{R})
//   - Audit Number Set Notation (read-only): plain bold \mathbf{R} / \bf R for number sets, legacy \Bbb,
//     and pasted Unicode ℝ ℕ ℤ ℚ ℂ.
import { openAuditPop } from './proseergo.js';
import { maskedOf, topRegions, bounds, inside, insertCore, row, bodyStartOf } from './notate71.js';

const SETS = ['R', 'N', 'Z', 'Q', 'C'];
const BB_RE = /\\mathbb\s*(?:\{\s*([A-Z])\s*\}|([A-Z])(?![A-Za-z]))/g;

export function findNumberSets(masked) {
  const out = [];
  BB_RE.lastIndex = 0;
  for (let m; (m = BB_RE.exec(masked));) {
    const letter = m[1] || m[2];
    if (!SETS.includes(letter)) continue;
    const li = m.index + m[0].lastIndexOf(letter);
    out.push({ s: m.index, e: m.index + m[0].length, ls: li, le: li + 1, letter, braced: !!m[1] });
  }
  return out;
}

// ---- 1. Insert Real Number Set -------------------------------------------------------------------

export function insertRealSetEdits(src, selA, selB) {
  src = String(src || '');
  const [a, b] = bounds(selA, selB);
  const sel = src.slice(a, b).trim();
  const letter = sel.length === 1 && SETS.includes(sel) ? sel : 'R';
  if (letter !== 'R' || sel === 'R') {
    const lead = src.slice(a, b).indexOf(letter);
    const core = '\\mathbb{' + letter + '}';
    const r = insertCore(src, a + lead, a + lead + 1, core, core.length, 0, false);
    return { ...r, letter, sel: { a: r.sel.a, b: r.sel.a } };
  }
  const core = '\\mathbb{R}';
  const r = insertCore(src, a, b, core, core.length, 0, false);
  return { ...r, letter: 'R', sel: { a: r.sel.a, b: r.sel.a } };
}

// ---- 2. Cycle Number Set at Caret ----------------------------------------------------------------

export function cycleNumberSetEdits(src, selA, selB) {
  src = String(src || '');
  const [a, b] = bounds(selA, selB);
  const masked = maskedOf(src);
  const hits = findNumberSets(masked).filter(inside(a, b)).sort((x, y) => (x.e - x.s) - (y.e - y.s));
  if (!hits.length) return { error: 'none' };
  const hit = hits[0];
  const next = SETS[(SETS.indexOf(hit.letter) + 1) % SETS.length];
  return { ok: true, from: '\\mathbb{' + hit.letter + '}', to: '\\mathbb{' + next + '}', edits: [{ s: hit.ls, e: hit.le, t: next }], pos: hit.e };
}

// ---- 3. Audit Number Set Notation (read-only) ----------------------------------------------------

export function auditNumberSets(src) {
  src = String(src || '');
  const masked = maskedOf(src);
  const bStart = bodyStartOf(src, masked);
  const rows = [];
  const counts = { bold: 0, legacy: 0, unicode: 0 };
  const uni = { 'ℝ': 'R', 'ℕ': 'N', 'ℤ': 'Z', 'ℚ': 'Q', 'ℂ': 'C' };
  for (const r of topRegions(masked, bStart)) {
    const seg = masked.slice(r.s, r.e);
    const reB = /(?:\\mathbf\s*\{\s*([RNZQC])\s*\}|\\bf\s*\{?\s*([RNZQC])(?![A-Za-z]))/g;
    for (let m; (m = reB.exec(seg));) {
      const L = m[1] || m[2];
      counts.bold++;
      rows.push(row(src, r.s + m.index, 'Bold "' + L + '" used as a number set', 'Write the number set as \\mathbb{' + L + '}'));
    }
    const reL = /\\Bbb\s*(?:\{\s*([A-Z])\s*\}|([A-Z])(?![A-Za-z]))/g;
    for (let m; (m = reL.exec(seg));) {
      counts.legacy++;
      rows.push(row(src, r.s + m.index, 'Legacy "\\Bbb"', 'Write \\mathbb{' + (m[1] || m[2]) + '} (\\Bbb is obsolete)'));
    }
    const reU = /[ℝℕℤℚℂ]/g;
    for (let m; (m = reU.exec(seg));) {
      counts.unicode++;
      rows.push(row(src, r.s + m.index, 'Unicode "' + m[0] + '" in math', 'Write the number set as \\mathbb{' + uni[m[0]] + '}'));
    }
  }
  rows.sort((x, y) => x.pos - y.pos);
  return { ...counts, issues: rows.length, rows };
}

export function openNumberSetAudit(app, f) {
  if (!app || !app.files || !app.files.size) { if (app && app.toast) app.toast('Open a document first.'); return false; }
  if (!f || !app.files.has(f)) f = app.main;
  const src = app.src(f);
  if (typeof src !== 'string') return false;
  const r = auditNumberSets(src);
  if (!r.issues) { if (app.toast) app.toast('Number set notation looks clean in ' + f + '.'); return true; }
  const summary = 'Number set notation: ' + r.bold + ' bold letter' + (r.bold === 1 ? '' : 's') + ' · ' + r.legacy + ' legacy \\Bbb · ' + r.unicode + ' Unicode symbol' + (r.unicode === 1 ? '' : 's');
  return openAuditPop(app, f, 'pop-numset75-audit', 'Audit Number Set Notation', summary, r.rows.map((it) => ({ ...it, f })), 'No number set notation issues found.');
}
