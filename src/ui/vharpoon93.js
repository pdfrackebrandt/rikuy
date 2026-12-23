// Power-user UI/UX wave 93: Vertical Harpoon Notation Ergonomics (Tell Me only).
//   - Insert Up Harpoon With Barb Left (\upharpoonleft, in $...$ outside math); adds
//     \usepackage{amssymb} when the preamble lacks it, in the same Undo step.
//   - Cycle Vertical Harpoon at Caret (\upharpoonleft -> \upharpoonright -> \downharpoonleft ->
//     \downharpoonright -> \upharpoonleft); adds \usepackage{amssymb} when the preamble lacks
//     it, in the same Undo step. The horizontal harpoons (wave 81), the vertical arrows
//     \uparrow / \downarrow / \updownarrow (wave 79) and \upuparrows / \downdownarrows (wave 92)
//     are left alone.
import { openAuditPop } from './proseergo.js';
import { maskedOf, topRegions, bounds, inside, insertCore, row, bodyStartOf } from './notate71.js';
import { missingPackages, preambleEndOf } from './tikzergo.js';
import { addPackagesEdit } from './econpower.js';

const SYM_RE = /\\(upharpoonleft|upharpoonright|downharpoonleft|downharpoonright)(?![A-Za-z])/g;
const RING = ['upharpoonleft', 'upharpoonright', 'downharpoonleft', 'downharpoonright'];
const AMS_NEEDED = new Set(['upharpoonleft', 'upharpoonright', 'downharpoonleft', 'downharpoonright']);

// An \usepackage{amssymb} edit when the preamble lacks amssymb (and does not load a package
// that already provides the vertical harpoons).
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

// ---- 1. Insert Up Harpoon With Barb Left ------------------------------------------------------------------

export function insertUpHarpoonLeftEdits(src, selA, selB) {
  const [a, b] = bounds(selA, selB);
  src = String(src || '');
  const core = '\\upharpoonleft';
  const r = insertCore(src, a, b, core, core.length, 0, false);
  const edits = [...r.edits];
  const pk = amssymbEdit(src);
  let shift = 0;
  if (pk) { edits.push({ s: pk.s, e: pk.e, t: pk.t }); if (pk.s <= a) shift = pk.t.length; }
  return { ...r, edits, sel: { a: r.sel.a + shift, b: r.sel.a + shift }, addedAmssymb: !!pk };
}

// ---- 2. Cycle Vertical Harpoon at Caret ---------------------------------------------------------------

export function cycleVertHarpoonEdits(src, selA, selB) {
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

// ---- 3. Audit vertical harpoons notation (read-only) ---------------------------------------------------

export function auditVertHarpoons(src) {
  src = String(src || '');
  const masked = maskedOf(src);
  const bStart = bodyStartOf(src, masked);
  const rows = [];
  const counts = { unicode: 0, spelled: 0 };
  const uniFix = { '\u21BF': '\\upharpoonleft', '\u21BE': '\\upharpoonright', '\u21C3': '\\downharpoonleft', '\u21C2': '\\downharpoonright' };
  for (const r of topRegions(masked, bStart)) {
    const seg = masked.slice(r.s, r.e);
    const reU = /[\u21BF\u21BE\u21C3\u21C2]/g;
    for (let m; (m = reU.exec(seg));) {
      counts.unicode++;
      rows.push(row(src, r.s + m.index, 'Unicode "' + m[0] + '" in math', 'Write the symbol as ' + uniFix[m[0]]));
    }
    const reS = /(?<![\\A-Za-z])(vertical harpoons|downharpoonright|vertical harpoon|downharpoonleft|upharpoonright|upharpoonleft|down harpoon|up harpoon)(?![A-Za-z])/g;
    for (let m; (m = reS.exec(seg));) {
      counts.spelled++;
      const w = m[1];
      rows.push(row(src, r.s + m.index, 'Spelled-out "' + w + '" in math', 'Write the symbol as ' + (/downharpoonleft|down harpoon/.test(w) ? '\\downharpoonleft' : (/downharpoonright/.test(w) ? '\\downharpoonright' : (/upharpoonright/.test(w) ? '\\upharpoonright' : '\\upharpoonleft')))));
    }
  }
  rows.sort((x, y) => x.pos - y.pos);
  return { ...counts, issues: rows.length, rows };
}

export function openVertHarpoonAudit(app, f) {
  if (!app || !app.files || !app.files.size) { if (app && app.toast) app.toast('Open a document first.'); return false; }
  if (!f || !app.files.has(f)) f = app.main;
  const src = app.src(f);
  if (typeof src !== 'string') return false;
  const r = auditVertHarpoons(src);
  if (!r.issues) { if (app && app.toast) app.toast('Vertical harpoon notation looks clean in ' + f + '.'); return true; }
  const summary = 'Vertical harpoon notation: ' + r.unicode + ' Unicode symbol' + (r.unicode === 1 ? '' : 's') + ' \u00b7 ' + r.spelled + ' spelled-out';
  return openAuditPop(app, f, 'pop-vharpoon93-audit', 'Audit Vertical Harpoon Notation', summary, r.rows.map((it) => ({ ...it, f })), 'No vertical harpoon notation issues found.');
}
