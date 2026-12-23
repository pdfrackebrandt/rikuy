// Power-user UI/UX wave 88: Wreath Product & Amalgamation Operator Notation Ergonomics (Tell Me only).
//   - Insert Wreath Product (\wr, in $...$ outside math)
//   - Cycle Wreath Product / Amalgamation at Caret (\wr <-> \amalg). \coprod (wave 74) is left alone.
//   - Audit Wreath Product & Amalgamation Notation (read-only): pasted Unicode ≀ ⨿, and
//     spelled-out "wreath product" / "amalg" / "amalgamation" in math (a bare "wr" is not flagged).
import { openAuditPop } from './proseergo.js';
import { maskedOf, topRegions, bounds, inside, insertCore, row, bodyStartOf } from './notate71.js';

const SYM_RE = /\\(wr|amalg)(?![A-Za-z])/g;
const RING = ['wr', 'amalg'];

export function findSymbols(masked) {
  const out = [];
  SYM_RE.lastIndex = 0;
  for (let m; (m = SYM_RE.exec(masked));) out.push({ s: m.index, e: m.index + m[0].length, kind: m[1] });
  return out;
}

// ---- 1. Insert Wreath Product ------------------------------------------------------------------

export function insertWrEdits(src, selA, selB) {
  const [a, b] = bounds(selA, selB);
  src = String(src || '');
  const core = '\\wr';
  const r = insertCore(src, a, b, core, core.length, 0, false);
  return { ...r, sel: { a: r.sel.a, b: r.sel.a } };
}

// ---- 2. Cycle Wreath Product / Amalgamation at Caret -------------------------------------------

export function cycleWreathEdits(src, selA, selB) {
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

// ---- 3. Audit Wreath Product & Amalgamation Notation (read-only) -------------------------------

export function auditWreath(src) {
  src = String(src || '');
  const masked = maskedOf(src);
  const bStart = bodyStartOf(src, masked);
  const rows = [];
  const counts = { unicode: 0, spelled: 0 };
  for (const r of topRegions(masked, bStart)) {
    const seg = masked.slice(r.s, r.e);
    const reU = /[\u2240\u2A3F]/g;
    for (let m; (m = reU.exec(seg));) {
      counts.unicode++;
      rows.push(row(src, r.s + m.index, 'Unicode "' + m[0] + '" in math', 'Write the symbol as ' + (m[0] === '\u2240' ? '\\wr' : '\\amalg')));
    }
    const reS = /(?<![\\A-Za-z])(wreath product|amalgamation|amalg)(?![A-Za-z])/g;
    for (let m; (m = reS.exec(seg));) {
      counts.spelled++;
      rows.push(row(src, r.s + m.index, 'Spelled-out "' + m[1] + '" in math', 'Write the symbol as ' + (m[1] === 'wreath product' ? '\\wr' : '\\amalg')));
    }
  }
  rows.sort((x, y) => x.pos - y.pos);
  return { ...counts, issues: rows.length, rows };
}

export function openWreathAudit(app, f) {
  if (!app || !app.files || !app.files.size) { if (app && app.toast) app.toast('Open a document first.'); return false; }
  if (!f || !app.files.has(f)) f = app.main;
  const src = app.src(f);
  if (typeof src !== 'string') return false;
  const r = auditWreath(src);
  if (!r.issues) { if (app.toast) app.toast('Wreath product & amalgamation notation looks clean in ' + f + '.'); return true; }
  const summary = 'Wreath product & amalgamation notation: ' + r.unicode + ' Unicode symbol' + (r.unicode === 1 ? '' : 's') + ' \u00b7 ' + r.spelled + ' spelled-out';
  return openAuditPop(app, f, 'pop-wreath88-audit', 'Audit Wreath Product & Amalgamation Notation', summary, r.rows.map((it) => ({ ...it, f })), 'No wreath product & amalgamation notation issues found.');
}
