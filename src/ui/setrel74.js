// Power-user UI/UX wave 74: Set Membership & Inclusion Notation Ergonomics (Tell Me only).
//   - Insert Element-Of (\in, in $...$ outside math)
//   - Cycle Set Relation at Caret (\in -> \notin -> \subset -> \subseteq -> \supset -> \supseteq -> \in)
//   - Audit Set Relation Notation (read-only): spelled-out "in" is too common, so: spelled-out "subset" /
//     "subseteq" / "notin" in math, ASCII "=<" style is not a set relation; Unicode ∈ ∉ ⊂ ⊆ ⊃ ⊇,
//     and mixed \subset / \subseteq styles... mixed is semantic, so instead flag \epsilon used? no.
//     Checks: spelled-out set words, Unicode set symbols, and \in written as " e " between symbols.
import { openAuditPop } from './proseergo.js';
import { maskedOf, topRegions, bounds, inside, insertCore, row, bodyStartOf } from './notate71.js';

const SR_RE = /\\(notin|subseteq|supseteq|subset|supset|in)(?![A-Za-z])/g;
const CYCLE = ['in', 'notin', 'subset', 'subseteq', 'supset', 'supseteq'];

export function findSetRels(masked) {
  const out = [];
  SR_RE.lastIndex = 0;
  for (let m; (m = SR_RE.exec(masked));) out.push({ s: m.index, e: m.index + m[0].length, kind: m[1] });
  return out;
}

// ---- 1. Insert Element-Of ------------------------------------------------------------------------

export function insertInEdits(src, selA, selB) {
  const [a, b] = bounds(selA, selB);
  src = String(src || '');
  const core = '\\in';
  const r = insertCore(src, a, b, core, core.length, 0, false);
  return { ...r, sel: { a: r.sel.a, b: r.sel.a } };
}

// ---- 2. Cycle Set Relation at Caret --------------------------------------------------------------

export function cycleSetRelEdits(src, selA, selB) {
  src = String(src || '');
  const [a, b] = bounds(selA, selB);
  const masked = maskedOf(src);
  const hits = findSetRels(masked).filter(inside(a, b)).sort((x, y) => (x.e - x.s) - (y.e - y.s));
  if (!hits.length) return { error: 'none' };
  const hit = hits[0];
  const t = '\\' + CYCLE[(CYCLE.indexOf(hit.kind) + 1) % CYCLE.length];
  return { ok: true, from: '\\' + hit.kind, to: t, edits: [{ s: hit.s, e: hit.e, t }], pos: hit.s + t.length };
}

// ---- 3. Audit Set Relation Notation (read-only) --------------------------------------------------

export function auditSetRels(src) {
  src = String(src || '');
  const masked = maskedOf(src);
  const bStart = bodyStartOf(src, masked);
  const rows = [];
  const counts = { spelled: 0, unicode: 0, legacy: 0 };
  const regions = topRegions(masked, bStart);
  for (const r of regions) {
    const seg = masked.slice(r.s, r.e);
    const reS = /(?<![\\A-Za-z])(subseteq|subset|supseteq|supset|notin)(?![A-Za-z])/g;
    for (let m; (m = reS.exec(seg));) {
      counts.spelled++;
      rows.push(row(src, r.s + m.index, 'Spelled-out "' + m[1] + '" in math', 'Write the relation as \\' + m[1]));
    }
    const reU = /[∈∉⊂⊆⊃⊇]/g;
    for (let m; (m = reU.exec(seg));) {
      counts.unicode++;
      const fix = { '∈': '\\in', '∉': '\\notin', '⊂': '\\subset', '⊆': '\\subseteq', '⊃': '\\supset', '⊇': '\\supseteq' }[m[0]];
      rows.push(row(src, r.s + m.index, 'Unicode "' + m[0] + '" in math', 'Write the relation as ' + fix));
    }
    const reL = /\\(ni|owns)(?![A-Za-z])/g;
    for (let m; (m = reL.exec(seg));) {
      counts.legacy++;
      rows.push(row(src, r.s + m.index, 'Reversed membership "\\' + m[1] + '"', 'Prefer the forward form X \\ni x rewritten as x \\in X for readability'));
    }
  }
  rows.sort((x, y) => x.pos - y.pos);
  return { ...counts, issues: rows.length, rows };
}

export function openSetRelAudit(app, f) {
  if (!app || !app.files || !app.files.size) { if (app && app.toast) app.toast('Open a document first.'); return false; }
  if (!f || !app.files.has(f)) f = app.main;
  const src = app.src(f);
  if (typeof src !== 'string') return false;
  const r = auditSetRels(src);
  if (!r.issues) { if (app.toast) app.toast('Set relation notation looks clean in ' + f + '.'); return true; }
  const summary = 'Set relation notation: ' + r.spelled + ' spelled-out · ' + r.unicode + ' Unicode symbol' + (r.unicode === 1 ? '' : 's') + ' · ' + r.legacy + ' reversed membership';
  return openAuditPop(app, f, 'pop-setrel74-audit', 'Audit Set Relation Notation', summary, r.rows.map((it) => ({ ...it, f })), 'No set relation notation issues found.');
}
