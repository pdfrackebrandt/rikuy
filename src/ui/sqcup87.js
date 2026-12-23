// Power-user UI/UX wave 87: Square Cup & Square Cap Notation Ergonomics (Tell Me only).
//   - Insert Square Cup (\sqcup, in $...$ outside math)
//   - Cycle Square Cup / Square Cap at Caret (\sqcup <-> \sqcap). The big operator \bigsqcup (wave 75
//     set operations) and \bigcup / \bigcap are never touched.
//   - Audit Square Cup & Square Cap Notation (read-only): pasted Unicode ⊔ ⊓, and spelled-out
//     "sqcup" / "sqcap" / "square cup" / "square cap" in math.
import { openAuditPop } from './proseergo.js';
import { maskedOf, topRegions, bounds, inside, insertCore, row, bodyStartOf } from './notate71.js';

const SYM_RE = /\\(sqcup|sqcap)(?![A-Za-z])/g;
const RING = ['sqcup', 'sqcap'];

export function findSymbols(masked) {
  const out = [];
  SYM_RE.lastIndex = 0;
  for (let m; (m = SYM_RE.exec(masked));) out.push({ s: m.index, e: m.index + m[0].length, kind: m[1] });
  return out;
}

// ---- 1. Insert Square Cup ------------------------------------------------------------------------

export function insertSqcupEdits(src, selA, selB) {
  const [a, b] = bounds(selA, selB);
  src = String(src || '');
  const core = '\\sqcup';
  const r = insertCore(src, a, b, core, core.length, 0, false);
  return { ...r, sel: { a: r.sel.a, b: r.sel.a } };
}

// ---- 2. Cycle Square Cup / Square Cap at Caret ---------------------------------------------------

export function cycleSqcupEdits(src, selA, selB) {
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

// ---- 3. Audit Square Cup & Square Cap Notation (read-only) ---------------------------------------

export function auditSqcup(src) {
  src = String(src || '');
  const masked = maskedOf(src);
  const bStart = bodyStartOf(src, masked);
  const rows = [];
  const counts = { unicode: 0, spelled: 0 };
  for (const r of topRegions(masked, bStart)) {
    const seg = masked.slice(r.s, r.e);
    const reU = /[\u2294\u2293]/g;
    for (let m; (m = reU.exec(seg));) {
      counts.unicode++;
      rows.push(row(src, r.s + m.index, 'Unicode "' + m[0] + '" in math', 'Write the symbol as ' + (m[0] === '\u2294' ? '\\sqcup' : '\\sqcap')));
    }
    const reS = /(?<![\\A-Za-z])(sqcup|sqcap|square cup|square cap)(?![A-Za-z])/g;
    for (let m; (m = reS.exec(seg));) {
      counts.spelled++;
      rows.push(row(src, r.s + m.index, 'Spelled-out "' + m[1] + '" in math', 'Write the symbol as ' + (/cap$/.test(m[1]) ? '\\sqcap' : '\\sqcup')));
    }
  }
  rows.sort((x, y) => x.pos - y.pos);
  return { ...counts, issues: rows.length, rows };
}

export function openSqcupAudit(app, f) {
  if (!app || !app.files || !app.files.size) { if (app && app.toast) app.toast('Open a document first.'); return false; }
  if (!f || !app.files.has(f)) f = app.main;
  const src = app.src(f);
  if (typeof src !== 'string') return false;
  const r = auditSqcup(src);
  if (!r.issues) { if (app.toast) app.toast('Square cup & square cap notation looks clean in ' + f + '.'); return true; }
  const summary = 'Square cup & square cap notation: ' + r.unicode + ' Unicode symbol' + (r.unicode === 1 ? '' : 's') + ' \u00b7 ' + r.spelled + ' spelled-out';
  return openAuditPop(app, f, 'pop-sqcup87-audit', 'Audit Square Cup & Square Cap Notation', summary, r.rows.map((it) => ({ ...it, f })), 'No square cup & square cap notation issues found.');
}
