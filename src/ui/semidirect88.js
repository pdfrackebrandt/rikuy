// Power-user UI/UX wave 88: Semidirect Product Operator Notation Ergonomics (Tell Me only).
//   - Insert Left Semidirect Product (\ltimes, in $...$ outside math); adds \usepackage{amssymb}
//     when the preamble lacks it, in the same Undo step.
//   - Cycle Semidirect Product Operator at Caret (\ltimes -> \rtimes -> \leftthreetimes ->
//     \rightthreetimes -> \ltimes); adds \usepackage{amssymb} when the preamble lacks it, in the
//     same Undo step. \times / \cdot / \ast (wave 76) and \boxtimes (wave 87) are never touched.
//   - Audit Semidirect Product Notation (read-only): pasted Unicode ⋉ ⋊ ⋋ ⋌, and spelled-out
//     "ltimes" / "rtimes" / "leftthreetimes" / "rightthreetimes" / "semidirect product" in math.
import { openAuditPop } from './proseergo.js';
import { maskedOf, topRegions, bounds, inside, insertCore, row, bodyStartOf } from './notate71.js';
import { missingPackages, preambleEndOf } from './tikzergo.js';
import { addPackagesEdit } from './econpower.js';

const SYM_RE = /\\(leftthreetimes|rightthreetimes|ltimes|rtimes)(?![A-Za-z])/g;
const RING = ['ltimes', 'rtimes', 'leftthreetimes', 'rightthreetimes'];

// An \usepackage{amssymb} edit when the preamble lacks amssymb (and does not load a package
// that already provides the semidirect product operators).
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

// ---- 1. Insert Left Semidirect Product ---------------------------------------------------------

export function insertLtimesEdits(src, selA, selB) {
  const [a, b] = bounds(selA, selB);
  src = String(src || '');
  const core = '\\ltimes';
  const r = insertCore(src, a, b, core, core.length, 0, false);
  const edits = [...r.edits];
  const pk = amssymbEdit(src);
  let shift = 0;
  if (pk) { edits.push({ s: pk.s, e: pk.e, t: pk.t }); if (pk.s <= a) shift = pk.t.length; }
  return { ...r, edits, sel: { a: r.sel.a + shift, b: r.sel.a + shift }, addedAmssymb: !!pk };
}

// ---- 2. Cycle Semidirect Product Operator at Caret ---------------------------------------------

export function cycleSemidirectEdits(src, selA, selB) {
  src = String(src || '');
  const [a, b] = bounds(selA, selB);
  const masked = maskedOf(src);
  const hits = findSymbols(masked).filter(inside(a, b)).sort((x, y) => (x.e - x.s) - (y.e - y.s));
  if (!hits.length) return { error: 'none' };
  const hit = hits[0];
  const nk = RING[(RING.indexOf(hit.kind) + 1) % RING.length];
  const t = '\\' + nk;
  const edits = [{ s: hit.s, e: hit.e, t }];
  let shift = 0;
  const pk = amssymbEdit(src);
  if (pk) {
    edits.push({ s: pk.s, e: pk.e, t: pk.t });
    if (pk.s <= hit.s) shift = pk.t.length;
  }
  return { ok: true, from: '\\' + hit.kind, to: t, edits, pos: hit.s + shift + t.length, addedAmssymb: !!pk };
}

// ---- 3. Audit Semidirect Product Notation (read-only) -------------------------------------------

export function auditSemidirect(src) {
  src = String(src || '');
  const masked = maskedOf(src);
  const bStart = bodyStartOf(src, masked);
  const rows = [];
  const counts = { unicode: 0, spelled: 0 };
  const uniFix = { '\u22C9': '\\ltimes', '\u22CA': '\\rtimes', '\u22CB': '\\leftthreetimes', '\u22CC': '\\rightthreetimes' };
  for (const r of topRegions(masked, bStart)) {
    const seg = masked.slice(r.s, r.e);
    const reU = /[\u22C9\u22CA\u22CB\u22CC]/g;
    for (let m; (m = reU.exec(seg));) {
      counts.unicode++;
      rows.push(row(src, r.s + m.index, 'Unicode "' + m[0] + '" in math', 'Write the symbol as ' + uniFix[m[0]]));
    }
    const reS = /(?<![\\A-Za-z])(leftthreetimes|rightthreetimes|ltimes|rtimes|left semidirect product|right semidirect product|semidirect product)(?![A-Za-z])/g;
    for (let m; (m = reS.exec(seg));) {
      counts.spelled++;
      const w = m[1];
      const fix = w === 'rightthreetimes' ? '\\rightthreetimes' : (w === 'leftthreetimes' ? '\\leftthreetimes' : (w === 'rtimes' || w === 'right semidirect product' ? '\\rtimes' : '\\ltimes'));
      rows.push(row(src, r.s + m.index, 'Spelled-out "' + w + '" in math', 'Write the symbol as ' + fix));
    }
  }
  rows.sort((x, y) => x.pos - y.pos);
  return { ...counts, issues: rows.length, rows };
}

export function openSemidirectAudit(app, f) {
  if (!app || !app.files || !app.files.size) { if (app && app.toast) app.toast('Open a document first.'); return false; }
  if (!f || !app.files.has(f)) f = app.main;
  const src = app.src(f);
  if (typeof src !== 'string') return false;
  const r = auditSemidirect(src);
  if (!r.issues) { if (app.toast) app.toast('Semidirect product notation looks clean in ' + f + '.'); return true; }
  const summary = 'Semidirect product notation: ' + r.unicode + ' Unicode symbol' + (r.unicode === 1 ? '' : 's') + ' \u00b7 ' + r.spelled + ' spelled-out';
  return openAuditPop(app, f, 'pop-semidirect88-audit', 'Audit Semidirect Product Notation', summary, r.rows.map((it) => ({ ...it, f })), 'No semidirect product notation issues found.');
}
