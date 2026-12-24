// Power-user UI/UX wave 112: Diagonal-Down Stroke Notation Ergonomics (Tell Me only).
//   - Insert Diagonal-Down Stroke (\diagdown, in $...$ outside math); adds \usepackage{amssymb}
//     when the preamble lacks it, in the same Undo step.
//   - Flip Diagonal Stroke Direction at Caret (\diagup <-> \diagdown); adds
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

export function insertDiagDownEdits(src, selA, selB) {
  const [a, b] = bounds(selA, selB);
  src = String(src || '');
  const core = '\\diagdown';
  const r = insertCore(src, a, b, core, core.length, 0, false);
  const edits = [...r.edits];
  const { pk, shift } = withPackage(src, a, edits);
  return { ...r, edits, sel: { a: r.sel.a + shift, b: r.sel.a + shift }, addedAmssymb: !!pk };
}

// ---- 2. At caret ---------------------------------------------------------------

export function flipDiagonalStrokeEdits(src, selA, selB) {
  src = String(src || '');
  const [a, b] = bounds(selA, selB);
  const masked = maskedOf(src);
  const hits = findSymbols(masked).filter(inside(a, b)).sort((x, y) => (x.e - x.s) - (y.e - y.s));
  if (!hits.length) return { error: 'none' };
  const hit = hits[0];
  const nk = hit.kind === 'diagup' ? 'diagdown' : 'diagup';
  const t = '\\' + nk;
  const edits = [{ s: hit.s, e: hit.e, t }];
  const { pk, shift } = withPackage(src, hit.s, edits);
  return { ok: true, from: '\\' + hit.kind, to: t, edits, pos: hit.s + shift + t.length, addedAmssymb: !!pk };
}

// ---- 3. Audit (read-only) ---------------------------------------------------

export function auditDiagDown(src) {
  src = String(src || '');
  const masked = maskedOf(src);
  const bStart = bodyStartOf(src, masked);
  const rows = [];
  const counts = { unicode: 0, spelled: 0 };
  const uniFix = { '╲': '\\diagdown' };
  for (const r of topRegions(masked, bStart)) {
    const seg = masked.slice(r.s, r.e);
    const reU = /[╲]/g;
    for (let m; (m = reU.exec(seg));) {
      counts.unicode++;
      rows.push(row(src, r.s + m.index, 'Unicode "' + m[0] + '" in math', 'Write the diagonal stroke as ' + uniFix[m[0]]));
    }
    const reS = /(?<![\\A-Za-z])(diagdown)(?![A-Za-z])/g;
    for (let m; (m = reS.exec(seg));) {
      counts.spelled++;
      const w = m[1];
      rows.push(row(src, r.s + m.index, 'Spelled-out "' + w + '" in math', 'Write the diagonal stroke as \\' + w));
    }
  }
  rows.sort((x, y) => x.pos - y.pos);
  return { ...counts, issues: rows.length, rows };
}

export function openDiagDownAudit(app, f) {
  if (!app || !app.files || !app.files.size) { if (app && app.toast) app.toast('Open a document first.'); return false; }
  if (!f || !app.files.has(f)) f = app.main;
  const src = app.src(f);
  if (typeof src !== 'string') return false;
  const r = auditDiagDown(src);
  if (!r.issues) { if (app && app.toast) app.toast('Diagonal-Down Stroke notation looks clean in ' + f + '.'); return true; }
  const summary = 'Diagonal-Down Stroke notation: ' + r.unicode + ' Unicode symbol' + (r.unicode === 1 ? '' : 's') + ' \u00b7 ' + r.spelled + ' spelled-out';
  return openAuditPop(app, f, 'pop-diagdown112-audit', 'Audit Diagonal-Down Stroke Notation', summary, r.rows.map((it) => ({ ...it, f })), 'No diagonal stroke notation issues found.');
}
