// Power-user UI/UX wave 356: Txfonts Mapped To Symbol Notation Ergonomics (Tell Me only).
//  - Insert Txfonts Mapped To Symbol (\Mapsto, in $...$ outside math); adds \usepackage{amssymb}
//    when the preamble lacks it, in the same Undo step.
//  - Cycle Txfonts Mapped To Symbol at Caret (\Mapsto <-> \mapsto); adds
//    \usepackage{amssymb} when the preamble lacks it, in the same Undo step.
//    \mapsto is the partner form. \Longmapsto and \mapsto are left alone.
//  - Audit Txfonts Mapped To Symbol Notation (read-only), with Jump buttons.
import { openAuditPop } from './proseergo.js';
import { maskedOf, topRegions, bounds, inside, insertCore, row, bodyStartOf } from './notate71.js';
import { missingPackages, preambleEndOf } from './tikzergo.js';
import { addPackagesEdit } from './econpower.js';

const SYM_RE = /\\(Mapsto|mapsto)(?![A-Za-z])/g;
const RING = ['Mapsto', 'mapsto'];
const AMS_NEEDED = new Set(['Mapsto', 'mapsto']);

// An \usepackage{amssymb} edit when the preamble lacks amssymb (and does not load a package
// that already provides the txfonts mapped to symbol).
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

// ---- 1. Insert ------------------------------------------------------------------

export function insertTxmapsto356Edits(src, selA, selB) {
  const [a, b] = bounds(selA, selB);
  src = String(src || '');
  const core = '\\Mapsto';
  const r = insertCore(src, a, b, core, core.length, 0, false);
  const edits = [...r.edits];
  const pk = amssymbEdit(src);
  let shift = 0;
  if (pk) { edits.push({ s: pk.s, e: pk.e, t: pk.t }); if (pk.s <= a) shift = pk.t.length; }
  return { ...r, edits, sel: { a: r.sel.a + shift, b: r.sel.a + shift }, addedAmssymb: !!pk };
}

// ---- 2. Cycle at Caret ---------------------------------------------------------------

export function cycleTxmapsto356Edits(src, selA, selB) {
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

// ---- 3. Audit txfonts mapped to symbols (read-only) ---------------------------------------------------

export function auditTxmapsto356(src) {
  src = String(src || '');
  const masked = maskedOf(src);
  const bStart = bodyStartOf(src, masked);
  const rows = [];
  const counts = { unicode: 0, spelled: 0 };
  for (const r of topRegions(masked, bStart)) {
    const seg = masked.slice(r.s, r.e);
    const reU = /[⤇]/gu;
    for (let m; (m = reU.exec(seg));) {
      counts.unicode++;
      rows.push(row(src, r.s + m.index, 'Unicode "' + m[0] + '" in math', 'Write the symbol as \\Mapsto'));
    }
    const reS = /(?<![\\A-Za-z])(txfonts mapped to symbol|txfonts mapped to|Mapsto)(?![A-Za-z])/g;
    for (let m; (m = reS.exec(seg));) {
      counts.spelled++;
      const w = m[1];
      rows.push(row(src, r.s + m.index, 'Spelled-out "' + w + '" in math', 'Write the symbol as \\Mapsto'));
    }
  }
  rows.sort((x, y) => x.pos - y.pos);
  return { ...counts, issues: rows.length, rows };
}

export function openTxmapsto356Audit(app, f) {
  if (!app || !app.files || !app.files.size) { if (app && app.toast) app.toast('Open a document first.'); return false; }
  if (!f || !app.files.has(f)) f = app.main;
  const src = app.src(f);
  if (typeof src !== 'string') return false;
  const r = auditTxmapsto356(src);
  if (!r.issues) { if (app && app.toast) app.toast('Txfonts Mapped To Symbol notation looks clean in ' + f + '.'); return true; }
  const summary = 'Txfonts Mapped To Symbol notation: ' + r.unicode + ' Unicode symbol' + (r.unicode === 1 ? '' : 's') + ' \u00b7 ' + r.spelled + ' spelled-out';
  return openAuditPop(app, f, 'pop-txmapsto356-audit', 'Audit Txfonts Mapped To Symbol Notation', summary, r.rows.map((it) => ({ ...it, f })), 'No txfonts mapped to symbol notation issues found.');
}
