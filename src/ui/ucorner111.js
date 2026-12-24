// Power-user UI/UX wave 111: Upper Corner Delimiter Notation Ergonomics (Tell Me only).
//   - Insert Upper Corner Delimiter (\ulcorner, in $...$ outside math); adds \usepackage{amssymb}
//     when the preamble lacks it, in the same Undo step.
//   - Cycle Upper Corner Delimiter at Caret (\ulcorner -> \urcorner -> \ulcorner); adds \usepackage{amssymb}
//     when the preamble lacks it, in the same Undo step.
//     The lower corners \llcorner / \lrcorner are handled by the lower corner commands of this wave; \lceil / \lfloor (wave 71) are left alone.
import { maskedOf, topRegions, bounds, inside, insertCore, row, bodyStartOf } from './notate71.js';
import { missingPackages, preambleEndOf } from './tikzergo.js';
import { addPackagesEdit } from './econpower.js';
import { openAuditPop } from './proseergo.js';

// An \usepackage{amssymb} edit when the preamble lacks amssymb (and does not load a package
// that already provides the corner delimiters).
export function amssymbEdit(src) {
  const masked = maskedOf(src);
  if (/\\(?:usepackage|RequirePackage)\s*(?:\[[^\]]*\])?\s*\{[^}]*\b(?:amssymb|MnSymbol|mathabx|unicode-math)\b/.test(masked)) return null;
  if (!missingPackages(src, ['amssymb']).length) return null;
  return preambleEndOf(masked) < 0 ? null : addPackagesEdit(src, ['amssymb']);
}

const SYM_RE = /\\(ulcorner|urcorner)(?![A-Za-z])/g;
const RING = ['ulcorner', 'urcorner'];

export function findSymbols(masked) {
  const out = [];
  SYM_RE.lastIndex = 0;
  for (let m; (m = SYM_RE.exec(masked));) out.push({ s: m.index, e: m.index + m[0].length, kind: m[1] });
  return out;
}

// ---- 1. Insert ------------------------------------------------------------------

export function insertUpperCornerEdits(src, selA, selB) {
  const [a, b] = bounds(selA, selB);
  src = String(src || '');
  const core = '\\ulcorner';
  const r = insertCore(src, a, b, core, core.length, 0, false);
  const edits = [...r.edits];
  const pk = amssymbEdit(src);
  let shift = 0;
  if (pk) { edits.push({ s: pk.s, e: pk.e, t: pk.t }); if (pk.s <= a) shift = pk.t.length; }
  return { ...r, edits, sel: { a: r.sel.a + shift, b: r.sel.a + shift }, addedAmssymb: !!pk };
}

// ---- 2. Cycle at Caret ---------------------------------------------------------------

export function cycleUpperCornerEdits(src, selA, selB) {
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

// ---- 3. Audit upper corner delimiter notation (read-only) ---------------------------------------------------

export function auditUpperCorner(src) {
  src = String(src || '');
  const masked = maskedOf(src);
  const bStart = bodyStartOf(src, masked);
  const rows = [];
  const counts = { unicode: 0, spelled: 0 };
  const uniFix = { '\u231C': '\\ulcorner', '\u231D': '\\urcorner' };
  for (const r of topRegions(masked, bStart)) {
    const seg = masked.slice(r.s, r.e);
    const reU = /[\u231C\u231D]/g;
    for (let m; (m = reU.exec(seg));) {
      counts.unicode++;
      rows.push(row(src, r.s + m.index, 'Unicode "' + m[0] + '" in math', 'Write the delimiter as ' + uniFix[m[0]]));
    }
    const reS = /(?<![\\A-Za-z])(ulcorner|urcorner)(?![A-Za-z])/g;
    for (let m; (m = reS.exec(seg));) {
      counts.spelled++;
      rows.push(row(src, r.s + m.index, 'Spelled-out "' + m[1] + '" in math', 'Write the delimiter as \\' + m[1]));
    }
  }
  rows.sort((x, y) => x.pos - y.pos);
  return { ...counts, issues: rows.length, rows };
}

export function openUpperCornerAudit(app, f) {
  if (!app || !app.files || !app.files.size) { if (app && app.toast) app.toast('Open a document first.'); return false; }
  if (!f || !app.files.has(f)) f = app.main;
  const src = app.src(f);
  if (typeof src !== 'string') return false;
  const r = auditUpperCorner(src);
  if (!r.issues) { if (app && app.toast) app.toast('Upper Corner delimiter notation looks clean in ' + f + '.'); return true; }
  const summary = 'Upper Corner delimiter notation: ' + r.unicode + ' Unicode symbol' + (r.unicode === 1 ? '' : 's') + ' \u00b7 ' + r.spelled + ' spelled-out';
  return openAuditPop(app, f, 'pop-uppercorner111-audit', 'Audit Upper Corner Delimiter Notation', summary, r.rows.map((it) => ({ ...it, f })), 'No upper corner delimiter notation issues found.');
}
