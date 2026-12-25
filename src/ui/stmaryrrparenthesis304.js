// Power-user UI/UX wave 304: Stmaryrd Rrparenthesis Symbol Notation Ergonomics (Tell Me only).
//  - Insert Stmaryrd Rrparenthesis Symbol (\rrparenthesis, in $...$ outside math); adds \usepackage{amssymb}
//    when the preamble lacks it, in the same Undo step.
//  - Cycle Stmaryrd Rrparenthesis Symbol at Caret (\rrparenthesis <-> \llparenthesis); adds
//    \usepackage{amssymb} when the preamble lacks it, in the same Undo step.
//    \llparenthesis is the partner form. \llparenthesis is left alone.
//  - Audit Stmaryrd Rrparenthesis Symbol Notation (read-only), with Jump buttons.
import { openAuditPop } from './proseergo.js';
import { maskedOf, topRegions, bounds, inside, insertCore, row, bodyStartOf } from './notate71.js';
import { missingPackages, preambleEndOf } from './tikzergo.js';
import { addPackagesEdit } from './econpower.js';

const SYM_RE = /\\(?:(rrparenthesis)(?![A-Za-z])|llparenthesis)(?![A-Za-z])/g;
const RING = ['rrparenthesis', 'llparenthesis'];
const AMS_NEEDED = new Set(['rrparenthesis', 'llparenthesis']);

// An \usepackage{amssymb} edit when the preamble lacks amssymb (and does not load a package
// that already provides the stmaryrd rrparenthesis symbol).
export function amssymbEdit(src) {
  const masked = maskedOf(src);
  if (/\\(?:usepackage|RequirePackage)\s*(?:\[[^\]]*\])?\s*\{[^}]*\b(?:amssymb|MnSymbol|mathabx|unicode-math)\b/.test(masked)) return null;
  if (!missingPackages(src, ['amssymb']).length) return null;
  return preambleEndOf(masked) < 0 ? null : addPackagesEdit(src, ['amssymb']);
}

export function findSymbols(masked) {
  const out = [];
  SYM_RE.lastIndex = 0;
  for (let m; (m = SYM_RE.exec(masked));) out.push({ s: m.index, e: m.index + m[0].length, kind: m[1] ? 'rrparenthesis' : 'llparenthesis' });
  return out;
}

// ---- 1. Insert ------------------------------------------------------------------

export function insertstmaryrrparenthesis304Edits(src, selA, selB) {
  const [a, b] = bounds(selA, selB);
  src = String(src || '');
  const core = '\\rrparenthesis';
  const r = insertCore(src, a, b, core, core.length, 0, false);
  const edits = [...r.edits];
  const pk = amssymbEdit(src);
  let shift = 0;
  if (pk) { edits.push({ s: pk.s, e: pk.e, t: pk.t }); if (pk.s <= a) shift = pk.t.length; }
  return { ...r, edits, sel: { a: r.sel.a + shift, b: r.sel.a + shift }, addedAmssymb: !!pk };
}

// ---- 2. Cycle at Caret ---------------------------------------------------------------

export function cyclestmaryrrparenthesis304Edits(src, selA, selB) {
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

// ---- 3. Audit stmaryrd rrparenthesis symbols (read-only) ---------------------------------------------------

export function auditstmaryrrparenthesis304(src) {
  src = String(src || '');
  const masked = maskedOf(src);
  const bStart = bodyStartOf(src, masked);
  const rows = [];
  const counts = { unicode: 0, spelled: 0 };
  for (const r of topRegions(masked, bStart)) {
    const seg = masked.slice(r.s, r.e);
    const reU = /[⦆]/gu;
    for (let m; (m = reU.exec(seg));) {
      counts.unicode++;
      rows.push(row(src, r.s + m.index, 'Unicode "' + m[0] + '" in math', 'Write the symbol as \\rrparenthesis'));
    }
    const reS = /(?<![\\A-Za-z])(stmaryrd rrparenthesis symbol|stmaryrd rrparenthesis|rrparenthesis)(?![A-Za-z])/g;
    for (let m; (m = reS.exec(seg));) {
      counts.spelled++;
      const w = m[1];
      rows.push(row(src, r.s + m.index, 'Spelled-out "' + w + '" in math', 'Write the symbol as \\rrparenthesis'));
    }
  }
  rows.sort((x, y) => x.pos - y.pos);
  return { ...counts, issues: rows.length, rows };
}

export function openstmaryrrparenthesis304Audit(app, f) {
  if (!app || !app.files || !app.files.size) { if (app && app.toast) app.toast('Open a document first.'); return false; }
  if (!f || !app.files.has(f)) f = app.main;
  const src = app.src(f);
  if (typeof src !== 'string') return false;
  const r = auditstmaryrrparenthesis304(src);
  if (!r.issues) { if (app && app.toast) app.toast('Stmaryrd Rrparenthesis Symbol notation looks clean in ' + f + '.'); return true; }
  const summary = 'Stmaryrd Rrparenthesis Symbol notation: ' + r.unicode + ' Unicode symbol' + (r.unicode === 1 ? '' : 's') + ' \u00b7 ' + r.spelled + ' spelled-out';
  return openAuditPop(app, f, 'pop-stmaryrrparenthesis304-audit', 'Audit Stmaryrd Rrparenthesis Symbol Notation', summary, r.rows.map((it) => ({ ...it, f })), 'No stmaryrd rrparenthesis symbol notation issues found.');
}
