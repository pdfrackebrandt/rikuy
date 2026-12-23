// Power-user UI/UX wave 87: Squiggly Arrow Notation Ergonomics (Tell Me only).
//   - Insert Right Squiggly Arrow (\rightsquigarrow, in $...$ outside math); adds \usepackage{amssymb}
//     when the preamble lacks it, in the same Undo step.
//   - Cycle Squiggly Arrow at Caret (\rightsquigarrow -> \leftrightsquigarrow -> \leadsto ->
//     \rightsquigarrow); adds \usepackage{amssymb} when needed, in the same Undo step. \leadsto is
//     kept as written (it comes from latexsym); straight, hooked, harpoon and diagonal arrows
//     (waves 75, 81, 82) are never touched.
//   - Audit Squiggly Arrow Notation (read-only): pasted Unicode ↝ ⇝ ↭, and spelled-out
//     "rightsquigarrow" / "leftrightsquigarrow" / "leadsto" / "squiggly arrow" in math.
import { openAuditPop } from './proseergo.js';
import { maskedOf, topRegions, bounds, inside, insertCore, row, bodyStartOf } from './notate71.js';
import { amssymbEdit } from './boxed87.js';

const SYM_RE = /\\(rightsquigarrow|leftrightsquigarrow|leadsto)(?![A-Za-z])/g;
const RING = ['rightsquigarrow', 'leftrightsquigarrow', 'leadsto'];

export function findSymbols(masked) {
  const out = [];
  SYM_RE.lastIndex = 0;
  for (let m; (m = SYM_RE.exec(masked));) out.push({ s: m.index, e: m.index + m[0].length, kind: m[1] });
  return out;
}

// ---- 1. Insert Right Squiggly Arrow --------------------------------------------------------------

export function insertSquigarrowEdits(src, selA, selB) {
  const [a, b] = bounds(selA, selB);
  src = String(src || '');
  const core = '\\rightsquigarrow';
  const r = insertCore(src, a, b, core, core.length, 0, false);
  const edits = [...r.edits];
  const pk = amssymbEdit(src);
  let shift = 0;
  if (pk) { edits.push({ s: pk.s, e: pk.e, t: pk.t }); if (pk.s <= a) shift = pk.t.length; }
  return { ...r, edits, sel: { a: r.sel.a + shift, b: r.sel.a + shift }, addedAmssymb: !!pk };
}

// ---- 2. Cycle Squiggly Arrow at Caret ------------------------------------------------------------

export function cycleSquigarrowEdits(src, selA, selB) {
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
  const pk = nk === 'leadsto' ? null : amssymbEdit(src);
  if (pk) {
    edits.push({ s: pk.s, e: pk.e, t: pk.t });
    if (pk.s <= hit.s) shift = pk.t.length;
  }
  return { ok: true, from: '\\' + hit.kind, to: t, edits, pos: hit.s + shift + t.length, addedAmssymb: !!pk };
}

// ---- 3. Audit Squiggly Arrow Notation (read-only) ------------------------------------------------

export function auditSquigarrow(src) {
  src = String(src || '');
  const masked = maskedOf(src);
  const bStart = bodyStartOf(src, masked);
  const rows = [];
  const counts = { unicode: 0, spelled: 0 };
  const uniFix = { '\u219D': '\\rightsquigarrow', '\u21DD': '\\rightsquigarrow', '\u21AD': '\\leftrightsquigarrow' };
  for (const r of topRegions(masked, bStart)) {
    const seg = masked.slice(r.s, r.e);
    const reU = /[\u219D\u21DD\u21AD]/g;
    for (let m; (m = reU.exec(seg));) {
      counts.unicode++;
      rows.push(row(src, r.s + m.index, 'Unicode "' + m[0] + '" in math', 'Write the symbol as ' + uniFix[m[0]]));
    }
    const reS = /(?<![\\A-Za-z])(rightsquigarrow|leftrightsquigarrow|leadsto|squiggly arrow)(?![A-Za-z])/g;
    for (let m; (m = reS.exec(seg));) {
      counts.spelled++;
      const fix = m[1] === 'leftrightsquigarrow' ? '\\leftrightsquigarrow' : (m[1] === 'leadsto' ? '\\leadsto' : '\\rightsquigarrow');
      rows.push(row(src, r.s + m.index, 'Spelled-out "' + m[1] + '" in math', 'Write the symbol as ' + fix));
    }
  }
  rows.sort((x, y) => x.pos - y.pos);
  return { ...counts, issues: rows.length, rows };
}

export function openSquigarrowAudit(app, f) {
  if (!app || !app.files || !app.files.size) { if (app && app.toast) app.toast('Open a document first.'); return false; }
  if (!f || !app.files.has(f)) f = app.main;
  const src = app.src(f);
  if (typeof src !== 'string') return false;
  const r = auditSquigarrow(src);
  if (!r.issues) { if (app.toast) app.toast('Squiggly arrow notation looks clean in ' + f + '.'); return true; }
  const summary = 'Squiggly arrow notation: ' + r.unicode + ' Unicode symbol' + (r.unicode === 1 ? '' : 's') + ' \u00b7 ' + r.spelled + ' spelled-out';
  return openAuditPop(app, f, 'pop-squig87-audit', 'Audit Squiggly Arrow Notation', summary, r.rows.map((it) => ({ ...it, f })), 'No squiggly arrow notation issues found.');
}
