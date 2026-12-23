// Power-user UI/UX wave 105: Triple Contour Integral Notation Ergonomics (Tell Me only).
//   - Insert Triple Contour Integral (\oiiint, in $...$ outside math)
//   - Cycle Triple Contour Integral at Caret (\oiiint -> \oiint -> \oint -> \oiiint)
//     \int / \iint / \iiint (wave 72 cycle) are left alone. amssymb does not define \oiiint (txfonts / pxfonts / unicode-math do), so no package is added for this theme.
import { openAuditPop } from './proseergo.js';
import { maskedOf, topRegions, bounds, inside, insertCore, row, bodyStartOf } from './notate71.js';

const SYM_RE = /\\(oiiint|oiint|oint)(?![A-Za-z])/g;
const RING = ['oiiint', 'oiint', 'oint'];

export function findSymbols(masked) {
  const out = [];
  SYM_RE.lastIndex = 0;
  for (let m; (m = SYM_RE.exec(masked));) out.push({ s: m.index, e: m.index + m[0].length, kind: m[1] });
  return out;
}

// ---- 1. Insert ------------------------------------------------------------------

export function insertTripleContourEdits(src, selA, selB) {
  const [a, b] = bounds(selA, selB);
  src = String(src || '');
  const core = '\\oiiint';
  const r = insertCore(src, a, b, core, core.length, 0, false);
  const edits = [...r.edits];
  return { ...r, edits, sel: { a: r.sel.a, b: r.sel.a }, addedAmssymb: false };
}

// ---- 2. Cycle at Caret ---------------------------------------------------------------

export function cycleTripleContourEdits(src, selA, selB) {
  src = String(src || '');
  const [a, b] = bounds(selA, selB);
  const masked = maskedOf(src);
  const hits = findSymbols(masked).filter(inside(a, b)).sort((x, y) => (x.e - x.s) - (y.e - y.s));
  if (!hits.length) return { error: 'none' };
  const hit = hits[0];
  const nk = RING[(RING.indexOf(hit.kind) + 1) % RING.length];
  const t = '\\' + nk;
  const edits = [{ s: hit.s, e: hit.e, t }];
  return { ok: true, from: '\\' + hit.kind, to: t, edits, pos: hit.s + t.length, addedAmssymb: false };
}

// ---- 3. Audit triple contour integral notation (read-only) ---------------------------------------------------

export function auditTripleContour(src) {
  src = String(src || '');
  const masked = maskedOf(src);
  const bStart = bodyStartOf(src, masked);
  const rows = [];
  const counts = { unicode: 0, spelled: 0 };
  const uniFix = { '\u2230': '\\oiiint' };
  for (const r of topRegions(masked, bStart)) {
    const seg = masked.slice(r.s, r.e);
    const reU = /[\u2230]/g;
    for (let m; (m = reU.exec(seg));) {
      counts.unicode++;
      rows.push(row(src, r.s + m.index, 'Unicode "' + m[0] + '" in math', 'Write the symbol as ' + uniFix[m[0]]));
    }
    const reS = /(?<![\\A-Za-z])(oiiint)(?![A-Za-z])/g;
    for (let m; (m = reS.exec(seg));) {
      counts.spelled++;
      const w = m[1];
      rows.push(row(src, r.s + m.index, 'Spelled-out "' + w + '" in math', 'Write the symbol as \\' + w));
    }
  }
  rows.sort((x, y) => x.pos - y.pos);
  return { ...counts, issues: rows.length, rows };
}
export function openTripleContourAudit(app, f) {
  if (!app || !app.files || !app.files.size) { if (app && app.toast) app.toast('Open a document first.'); return false; }
  if (!f || !app.files.has(f)) f = app.main;
  const src = app.src(f);
  if (typeof src !== 'string') return false;
  const r = auditTripleContour(src);
  if (!r.issues) { if (app && app.toast) app.toast('Triple Contour Integral notation looks clean in ' + f + '.'); return true; }
  const summary = 'Triple Contour Integral notation: ' + r.unicode + ' Unicode symbol' + (r.unicode === 1 ? '' : 's') + ' \u00b7 ' + r.spelled + ' spelled-out';
  return openAuditPop(app, f, 'pop-oiiint105-audit', 'Audit Triple Contour Integral Operator Notation', summary, r.rows.map((it) => ({ ...it, f })), 'No triple contour integral notation issues found.');
}
