// Power-user UI/UX wave 81: Harpoon Arrow Notation Ergonomics (Tell Me only).
//   - Insert Right Harpoon (\rightharpoonup, in $...$ outside math)
//   - Cycle Harpoon Arrow at Caret (\rightharpoonup -> \rightharpoondown -> \leftharpoonup ->
//     \leftharpoondown -> \rightleftharpoons -> \rightharpoonup)
//   - Audit Harpoon Notation (read-only): ASCII "->" "<-" are arrows, so only pasted Unicode ⇀ ⇁ ↼ ↽ ⇌
//     and spelled-out harpoon names ("rightharpoonup", "leftharpoondown", "rightleftharpoons", ...) in math.
import { openAuditPop } from './proseergo.js';
import { maskedOf, topRegions, bounds, inside, insertCore, row, bodyStartOf } from './notate71.js';

const HP_RE = /\\(rightleftharpoons|rightharpoonup|rightharpoondown|leftharpoonup|leftharpoondown)(?![A-Za-z])/g;
const RING = ['rightharpoonup', 'rightharpoondown', 'leftharpoonup', 'leftharpoondown', 'rightleftharpoons'];

export function findHarpoon(masked) {
  const out = [];
  HP_RE.lastIndex = 0;
  for (let m; (m = HP_RE.exec(masked));) out.push({ s: m.index, e: m.index + m[0].length, kind: m[1] });
  return out;
}

// ---- 1. Insert Right Harpoon ---------------------------------------------------------------------

export function insertHarpoonEdits(src, selA, selB) {
  const [a, b] = bounds(selA, selB);
  src = String(src || '');
  const core = '\\rightharpoonup';
  const r = insertCore(src, a, b, core, core.length, 0, false);
  return { ...r, sel: { a: r.sel.a, b: r.sel.a } };
}

// ---- 2. Cycle Harpoon Arrow at Caret -------------------------------------------------------------

export function cycleHarpoonEdits(src, selA, selB) {
  src = String(src || '');
  const [a, b] = bounds(selA, selB);
  const masked = maskedOf(src);
  const hits = findHarpoon(masked).filter(inside(a, b)).sort((x, y) => (x.e - x.s) - (y.e - y.s));
  if (!hits.length) return { error: 'none' };
  const hit = hits[0];
  const t = '\\' + RING[(RING.indexOf(hit.kind) + 1) % RING.length];
  return { ok: true, from: '\\' + hit.kind, to: t, edits: [{ s: hit.s, e: hit.e, t }], pos: hit.s + t.length };
}

// ---- 3. Audit Harpoon Notation (read-only) -------------------------------------------------------

export function auditHarpoon(src) {
  src = String(src || '');
  const masked = maskedOf(src);
  const bStart = bodyStartOf(src, masked);
  const rows = [];
  const counts = { unicode: 0, spelled: 0 };
  const uniFix = { '\u21c0': '\\rightharpoonup', '\u21c1': '\\rightharpoondown', '\u21bc': '\\leftharpoonup', '\u21bd': '\\leftharpoondown', '\u21cc': '\\rightleftharpoons' };
  for (const r of topRegions(masked, bStart)) {
    const seg = masked.slice(r.s, r.e);
    const reU = /[\u21c0\u21c1\u21bc\u21bd\u21cc]/g;
    for (let m; (m = reU.exec(seg));) {
      counts.unicode++;
      rows.push(row(src, r.s + m.index, 'Unicode "' + m[0] + '" in math', 'Write the harpoon as ' + uniFix[m[0]]));
    }
    const reS = /(?<![\\A-Za-z])(rightleftharpoons|rightharpoonup|rightharpoondown|leftharpoonup|leftharpoondown|leftrightharpoons|harpoon)(?![A-Za-z])/g;
    for (let m; (m = reS.exec(seg));) {
      counts.spelled++;
      rows.push(row(src, r.s + m.index, 'Spelled-out "' + m[1] + '" in math', 'Write the harpoon as ' + (m[1] === 'harpoon' ? '\\rightharpoonup' : '\\' + m[1])));
    }
  }
  rows.sort((x, y) => x.pos - y.pos);
  return { ...counts, issues: rows.length, rows };
}

export function openHarpoonAudit(app, f) {
  if (!app || !app.files || !app.files.size) { if (app && app.toast) app.toast('Open a document first.'); return false; }
  if (!f || !app.files.has(f)) f = app.main;
  const src = app.src(f);
  if (typeof src !== 'string') return false;
  const r = auditHarpoon(src);
  if (!r.issues) { if (app.toast) app.toast('Harpoon notation looks clean in ' + f + '.'); return true; }
  const summary = 'Harpoon notation: ' + r.unicode + ' Unicode symbol' + (r.unicode === 1 ? '' : 's') + ' · ' + r.spelled + ' spelled-out';
  return openAuditPop(app, f, 'pop-harpoon81-audit', 'Audit Harpoon Notation', summary, r.rows.map((it) => ({ ...it, f })), 'No harpoon notation issues found.');
}
