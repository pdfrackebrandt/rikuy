// Power-user UI/UX wave 91: Triple Arrow Notation Ergonomics (Tell Me only).
//   - Insert Left Triple Arrow (\Lleftarrow, in $...$ outside math); adds \usepackage{amssymb}
//     when the preamble lacks it, in the same Undo step.
//   - Cycle Triple Arrow at Caret (\Lleftarrow <-> \Rrightarrow); adds
//     \usepackage{amssymb} when the preamble lacks it, in the same Undo step. The paired arrows
//     \leftleftarrows / \rightrightarrows (wave 89), the double arrows \Leftarrow / \Rightarrow and the function arrows (wave 75) are left alone.
//   - Audit Triple Arrow Notation (read-only): pasted Unicode ⇚ ⇛, and spelled-out
//     "Lleftarrow" / "Rrightarrow" / "triple arrow" in math.
import { openAuditPop } from './proseergo.js';
import { maskedOf, topRegions, bounds, inside, insertCore, row, bodyStartOf } from './notate71.js';
import { missingPackages, preambleEndOf } from './tikzergo.js';
import { addPackagesEdit } from './econpower.js';

const SYM_RE = /\\(Lleftarrow|Rrightarrow)(?![A-Za-z])/g;
const RING = ['Lleftarrow', 'Rrightarrow'];
const AMS_NEEDED = new Set(['Lleftarrow', 'Rrightarrow']);

// An \usepackage{amssymb} edit when the preamble lacks amssymb (and does not load a package
// that already provides the triple arrows).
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

// ---- 1. Insert Left Triple Arrow ------------------------------------------------------------------

export function insertTripleArrowEdits(src, selA, selB) {
  const [a, b] = bounds(selA, selB);
  src = String(src || '');
  const core = '\\Lleftarrow';
  const r = insertCore(src, a, b, core, core.length, 0, false);
  const edits = [...r.edits];
  const pk = amssymbEdit(src);
  let shift = 0;
  if (pk) { edits.push({ s: pk.s, e: pk.e, t: pk.t }); if (pk.s <= a) shift = pk.t.length; }
  return { ...r, edits, sel: { a: r.sel.a + shift, b: r.sel.a + shift }, addedAmssymb: !!pk };
}

// ---- 2. Cycle Triple Arrow at Caret ---------------------------------------------------------------

export function cycleTripleArrowEdits(src, selA, selB) {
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
  const pk = AMS_NEEDED.has(nk) ? amssymbEdit(src) : null;
  if (pk) {
    edits.push({ s: pk.s, e: pk.e, t: pk.t });
    if (pk.s <= hit.s) shift = pk.t.length;
  }
  return { ok: true, from: '\\' + hit.kind, to: t, edits, pos: hit.s + shift + t.length, addedAmssymb: !!pk };
}

// ---- 3. Audit Triple Arrow Notation (read-only) ---------------------------------------------------

export function auditTripleArrow(src) {
  src = String(src || '');
  const masked = maskedOf(src);
  const bStart = bodyStartOf(src, masked);
  const rows = [];
  const counts = { unicode: 0, spelled: 0 };
  const uniFix = { '\u21DA': '\\Lleftarrow', '\u21DB': '\\Rrightarrow' };
  for (const r of topRegions(masked, bStart)) {
    const seg = masked.slice(r.s, r.e);
    const reU = /[\u21DA\u21DB]/g;
    for (let m; (m = reU.exec(seg));) {
      counts.unicode++;
      rows.push(row(src, r.s + m.index, 'Unicode "' + m[0] + '" in math', 'Write the symbol as ' + uniFix[m[0]]));
    }
    const reS = /(?<![\\A-Za-z])(leftwards triple arrow|rightwards triple arrow|left triple arrows|right triple arrows|left triple arrow|right triple arrow|triple arrows|triple arrow|Lleftarrow|Rrightarrow)(?![A-Za-z])/g;
    for (let m; (m = reS.exec(seg));) {
      counts.spelled++;
      const w = m[1];
      rows.push(row(src, r.s + m.index, 'Spelled-out "' + w + '" in math', 'Write the symbol as ' + (w === 'Rrightarrow' || /^(right|rightwards)/.test(w) ? '\\Rrightarrow' : '\\Lleftarrow')));
    }
  }
  rows.sort((x, y) => x.pos - y.pos);
  return { ...counts, issues: rows.length, rows };
}

export function openTripleArrowAudit(app, f) {
  if (!app || !app.files || !app.files.size) { if (app && app.toast) app.toast('Open a document first.'); return false; }
  if (!f || !app.files.has(f)) f = app.main;
  const src = app.src(f);
  if (typeof src !== 'string') return false;
  const r = auditTripleArrow(src);
  if (!r.issues) { if (app && app.toast) app.toast('Triple arrow notation looks clean in ' + f + '.'); return true; }
  const summary = 'Triple arrow notation: ' + r.unicode + ' Unicode symbol' + (r.unicode === 1 ? '' : 's') + ' \u00b7 ' + r.spelled + ' spelled-out';
  return openAuditPop(app, f, 'pop-triplearrow91-audit', 'Audit Triple Arrow Notation', summary, r.rows.map((it) => ({ ...it, f })), 'No triple arrow notation issues found.');
}
