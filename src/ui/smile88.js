// Power-user UI/UX wave 88: Smile & Frown Symbol Notation Ergonomics (Tell Me only).
//   - Insert Smile (\smile, in $...$ outside math)
//   - Cycle Smile / Frown at Caret (\smile <-> \frown). \smallsmile / \smallfrown are left alone.
//   - Audit Smile & Frown Notation (read-only): pasted Unicode ⌣ ⌢, and spelled-out
//     "smile" / "frown" in math.
import { openAuditPop } from './proseergo.js';
import { maskedOf, topRegions, bounds, inside, insertCore, row, bodyStartOf } from './notate71.js';

const SYM_RE = /\\(smile|frown)(?![A-Za-z])/g;
const RING = ['smile', 'frown'];

export function findSymbols(masked) {
  const out = [];
  SYM_RE.lastIndex = 0;
  for (let m; (m = SYM_RE.exec(masked));) out.push({ s: m.index, e: m.index + m[0].length, kind: m[1] });
  return out;
}

// ---- 1. Insert Smile ---------------------------------------------------------------------------

export function insertSmileEdits(src, selA, selB) {
  const [a, b] = bounds(selA, selB);
  src = String(src || '');
  const core = '\\smile';
  const r = insertCore(src, a, b, core, core.length, 0, false);
  return { ...r, sel: { a: r.sel.a, b: r.sel.a } };
}

// ---- 2. Cycle Smile / Frown at Caret -----------------------------------------------------------

export function cycleSmileEdits(src, selA, selB) {
  src = String(src || '');
  const [a, b] = bounds(selA, selB);
  const masked = maskedOf(src);
  const hits = findSymbols(masked).filter(inside(a, b)).sort((x, y) => (x.e - x.s) - (y.e - y.s));
  if (!hits.length) return { error: 'none' };
  const hit = hits[0];
  const nk = RING[(RING.indexOf(hit.kind) + 1) % RING.length];
  const t = '\\' + nk;
  return { ok: true, from: '\\' + hit.kind, to: t, edits: [{ s: hit.s, e: hit.e, t }], pos: hit.s + t.length };
}

// ---- 3. Audit Smile & Frown Notation (read-only) -----------------------------------------------

export function auditSmile(src) {
  src = String(src || '');
  const masked = maskedOf(src);
  const bStart = bodyStartOf(src, masked);
  const rows = [];
  const counts = { unicode: 0, spelled: 0 };
  for (const r of topRegions(masked, bStart)) {
    const seg = masked.slice(r.s, r.e);
    const reU = /[\u2323\u2322]/g;
    for (let m; (m = reU.exec(seg));) {
      counts.unicode++;
      rows.push(row(src, r.s + m.index, 'Unicode "' + m[0] + '" in math', 'Write the symbol as ' + (m[0] === '\u2323' ? '\\smile' : '\\frown')));
    }
    const reS = /(?<![\\A-Za-z])(smile|frown)(?![A-Za-z])/g;
    for (let m; (m = reS.exec(seg));) {
      counts.spelled++;
      rows.push(row(src, r.s + m.index, 'Spelled-out "' + m[1] + '" in math', 'Write the symbol as \\' + m[1]));
    }
  }
  rows.sort((x, y) => x.pos - y.pos);
  return { ...counts, issues: rows.length, rows };
}

export function openSmileAudit(app, f) {
  if (!app || !app.files || !app.files.size) { if (app && app.toast) app.toast('Open a document first.'); return false; }
  if (!f || !app.files.has(f)) f = app.main;
  const src = app.src(f);
  if (typeof src !== 'string') return false;
  const r = auditSmile(src);
  if (!r.issues) { if (app.toast) app.toast('Smile & frown notation looks clean in ' + f + '.'); return true; }
  const summary = 'Smile & frown notation: ' + r.unicode + ' Unicode symbol' + (r.unicode === 1 ? '' : 's') + ' \u00b7 ' + r.spelled + ' spelled-out';
  return openAuditPop(app, f, 'pop-smile88-audit', 'Audit Smile & Frown Notation', summary, r.rows.map((it) => ({ ...it, f })), 'No smile & frown notation issues found.');
}
