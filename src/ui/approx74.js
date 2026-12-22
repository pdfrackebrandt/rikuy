// Power-user UI/UX wave 74: Approximation & Equivalence Relation Ergonomics (Tell Me only).
//   - Insert Approximately Equal (\approx, in $...$ outside math)
//   - Cycle Approximation Relation at Caret (\approx -> \sim -> \simeq -> \cong -> \equiv -> \propto -> \approx)
//   - Audit Approximation Notation (read-only): ASCII "~=" / "~~" / "=:=" in math, spelled-out "approx" in math,
//     and documents mixing \equiv and \equivcolon-style definitions? (only ~=, ~~, spelled approx, unicode ≈)
import { openAuditPop } from './proseergo.js';
import { maskedOf, topRegions, bounds, inside, insertCore, row, bodyStartOf } from './notate71.js';

const AP_RE = /\\(approx|sim|simeq|cong|equiv|propto)(?![A-Za-z])/g;
const CYCLE = ['approx', 'sim', 'simeq', 'cong', 'equiv', 'propto'];

export function findApprox(masked) {
  const out = [];
  AP_RE.lastIndex = 0;
  for (let m; (m = AP_RE.exec(masked));) out.push({ s: m.index, e: m.index + m[0].length, kind: m[1] });
  return out;
}

// ---- 1. Insert Approximately Equal ---------------------------------------------------------------

export function insertApproxEdits(src, selA, selB) {
  const [a, b] = bounds(selA, selB);
  src = String(src || '');
  const core = '\\approx';
  const r = insertCore(src, a, b, core, core.length, 0, false);
  return { ...r, sel: { a: r.sel.a, b: r.sel.a } };
}

// ---- 2. Cycle Approximation Relation at Caret ----------------------------------------------------

export function cycleApproxEdits(src, selA, selB) {
  src = String(src || '');
  const [a, b] = bounds(selA, selB);
  const masked = maskedOf(src);
  const hits = findApprox(masked).filter(inside(a, b)).sort((x, y) => (x.e - x.s) - (y.e - y.s));
  if (!hits.length) return { error: 'none' };
  const hit = hits[0];
  const t = '\\' + CYCLE[(CYCLE.indexOf(hit.kind) + 1) % CYCLE.length];
  return { ok: true, from: '\\' + hit.kind, to: t, edits: [{ s: hit.s, e: hit.e, t }], pos: hit.s + t.length };
}

// ---- 3. Audit Approximation Notation (read-only) -------------------------------------------------

export function auditApprox(src) {
  src = String(src || '');
  const masked = maskedOf(src);
  const bStart = bodyStartOf(src, masked);
  const rows = [];
  const counts = { ascii: 0, spelled: 0, unicode: 0 };
  const regions = topRegions(masked, bStart);
  for (const r of regions) {
    const seg = masked.slice(r.s, r.e);
    const reA = /~=|~~|=:=/g;
    for (let m; (m = reA.exec(seg));) {
      counts.ascii++;
      const fix = m[0] === '=:=' ? '\\equiv' : '\\approx';
      rows.push(row(src, r.s + m.index, 'ASCII "' + m[0] + '" in math', 'Write the relation as ' + fix));
    }
    const reS = /(?<![\\A-Za-z])(approx|approximately)(?![A-Za-z])/g;
    for (let m; (m = reS.exec(seg));) {
      counts.spelled++;
      rows.push(row(src, r.s + m.index, 'Spelled-out "' + m[1] + '" in math', 'Write the relation as \\approx'));
    }
    const reU = /[≈≅∼≡∝]/g;
    for (let m; (m = reU.exec(seg));) {
      counts.unicode++;
      const fix = { '≈': '\\approx', '≅': '\\cong', '∼': '\\sim', '≡': '\\equiv', '∝': '\\propto' }[m[0]];
      rows.push(row(src, r.s + m.index, 'Unicode "' + m[0] + '" in math', 'Write the relation as ' + fix));
    }
  }
  rows.sort((x, y) => x.pos - y.pos);
  return { ...counts, issues: rows.length, rows };
}

export function openApproxAudit(app, f) {
  if (!app || !app.files || !app.files.size) { if (app && app.toast) app.toast('Open a document first.'); return false; }
  if (!f || !app.files.has(f)) f = app.main;
  const src = app.src(f);
  if (typeof src !== 'string') return false;
  const r = auditApprox(src);
  if (!r.issues) { if (app.toast) app.toast('Approximation notation looks clean in ' + f + '.'); return true; }
  const summary = 'Approximation notation: ' + r.ascii + ' ASCII relation' + (r.ascii === 1 ? '' : 's') + ' · ' + r.spelled + ' spelled-out · ' + r.unicode + ' Unicode symbol' + (r.unicode === 1 ? '' : 's');
  return openAuditPop(app, f, 'pop-approx74-audit', 'Audit Approximation Notation', summary, r.rows.map((it) => ({ ...it, f })), 'No approximation notation issues found.');
}
