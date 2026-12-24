// Power-user UI/UX wave 112: Crossed Diagonal Strokes Notation Ergonomics (Tell Me only).
//   - Insert Crossed Diagonal Strokes (\diagup\\diagdown, in $...$ outside math); adds \usepackage{amssymb}
//     when the preamble lacks it, in the same Undo step.
//   - Swap Crossed Diagonal Strokes at Caret (\diagup \\diagdown <-> \diagdown \\diagup); adds
//     \usepackage{amssymb} when the preamble lacks it, in the same Undo step.
//     Diagonal arrows such as \nearrow / \searrow (wave 82) and circled operators (wave 77) are left alone.
import { openAuditPop } from './proseergo.js';
import { maskedOf, topRegions, bounds, inside, insertCore, row, bodyStartOf } from './notate71.js';
import { missingPackages, preambleEndOf } from './tikzergo.js';
import { addPackagesEdit } from './econpower.js';

const SYM_RE = /\\(diagup|diagdown)(?![A-Za-z])/g;

// An \usepackage{amssymb} edit when the preamble lacks amssymb (and does not load a package
// that already provides the diagonal strokes).
export function amssymbEdit(src) {
  const masked = maskedOf(src);
  if (/\\(?:usepackage|RequirePackage)\s*(?:\[[^\]]*\])?\s*\{[^}]*\b(?:amssymb|MnSymbol|mathabx|unicode-math)\b/.test(masked)) return null;
  if (!missingPackages(src, ['amssymb']).length) return null;
  return preambleEndOf(masked) < 0 ? null : addPackagesEdit(src, ['amssymb']);
}

export function findSymbols(masked) {
  const out = [];
  SYM_RE.lastIndex = 0;
  for (let m; (m = SYM_RE.exec(masked));) out.push({ s: m.index, e: m.index + m[0].length, kind: m[1] });
  return out;
}

function withPackage(src, a, edits) {
  const pk = amssymbEdit(src);
  let shift = 0;
  if (pk) { edits.push({ s: pk.s, e: pk.e, t: pk.t }); if (pk.s <= a) shift = pk.t.length; }
  return { pk, shift };
}

// ---- 1. Insert ------------------------------------------------------------------

export function insertDiagCrossEdits(src, selA, selB) {
  const [a, b] = bounds(selA, selB);
  src = String(src || '');
  const core = '\\diagup\\diagdown';
  const r = insertCore(src, a, b, core, core.length, 0, false);
  const edits = [...r.edits];
  const { pk, shift } = withPackage(src, a, edits);
  return { ...r, edits, sel: { a: r.sel.a + shift, b: r.sel.a + shift }, addedAmssymb: !!pk };
}

// ---- 2. At caret ---------------------------------------------------------------

// Adjacent diagonal strokes \diagup \diagdown (or \diagdown \diagup), separated by spaces only.
const PAIR_RE = /\\(diagup|diagdown)(?![A-Za-z])([ \t]*)\\(diagup|diagdown)(?![A-Za-z])/g;

export function findPairs(masked) {
  const out = [];
  PAIR_RE.lastIndex = 0;
  for (let m; (m = PAIR_RE.exec(masked));) {
    if (m[1] === m[3]) continue;
    out.push({ s: m.index, e: m.index + m[0].length, first: m[1], gap: m[2], second: m[3] });
  }
  return out;
}

export function swapDiagonalStrokePairEdits(src, selA, selB) {
  src = String(src || '');
  const [a, b] = bounds(selA, selB);
  const masked = maskedOf(src);
  const pairs = findPairs(masked).filter(inside(a, b));
  if (!pairs.length) return { error: 'none' };
  const p = pairs[0];
  const t = '\\' + p.second + p.gap + '\\' + p.first;
  const edits = [{ s: p.s, e: p.e, t }];
  const { pk, shift } = withPackage(src, p.s, edits);
  return { ok: true, from: '\\' + p.first + ' \\' + p.second, to: '\\' + p.second + ' \\' + p.first, edits, pos: p.s + shift + t.length, addedAmssymb: !!pk };
}

// ---- 3. Audit (read-only) ---------------------------------------------------

export function auditDiagCross(src) {
  src = String(src || '');
  const masked = maskedOf(src);
  const bStart = bodyStartOf(src, masked);
  const rows = [];
  const counts = { unicode: 0, spelled: 0 };
  const uniFix = { '╳': '\\diagup\\diagdown' };
  for (const r of topRegions(masked, bStart)) {
    const seg = masked.slice(r.s, r.e);
    const reU = /[╳]/g;
    for (let m; (m = reU.exec(seg));) {
      counts.unicode++;
      rows.push(row(src, r.s + m.index, 'Unicode "' + m[0] + '" in math', 'Write the diagonal stroke as ' + uniFix[m[0]]));
    }
    const reS = /(?<![\\A-Za-z])(diagup|diagdown)(?![A-Za-z])/g;
    for (let m; (m = reS.exec(seg));) {
      counts.spelled++;
      const w = m[1];
      rows.push(row(src, r.s + m.index, 'Spelled-out "' + w + '" in math', 'Write the diagonal stroke as \\' + w));
    }
  }
  rows.sort((x, y) => x.pos - y.pos);
  return { ...counts, issues: rows.length, rows };
}

export function openDiagCrossAudit(app, f) {
  if (!app || !app.files || !app.files.size) { if (app && app.toast) app.toast('Open a document first.'); return false; }
  if (!f || !app.files.has(f)) f = app.main;
  const src = app.src(f);
  if (typeof src !== 'string') return false;
  const r = auditDiagCross(src);
  if (!r.issues) { if (app && app.toast) app.toast('Crossed Diagonal Strokes notation looks clean in ' + f + '.'); return true; }
  const summary = 'Crossed Diagonal Strokes notation: ' + r.unicode + ' Unicode symbol' + (r.unicode === 1 ? '' : 's') + ' \u00b7 ' + r.spelled + ' spelled-out';
  return openAuditPop(app, f, 'pop-diagcross112-audit', 'Audit Crossed Diagonal Strokes Notation', summary, r.rows.map((it) => ({ ...it, f })), 'No diagonal stroke notation issues found.');
}
