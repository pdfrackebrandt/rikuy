// Power-user UI/UX wave 84: Musical Accidental Notation Ergonomics (Tell Me only).
//   - Insert Sharp (\sharp, in $...$ outside math)
//   - Cycle Accidental at Caret (\sharp -> \flat -> \natural -> \sharp)
//   - Audit Accidental Notation (read-only): pasted Unicode ♯ ♭ ♮, ASCII "#" used as a sharp right after
//     a note letter or ")" in math ("F#", "C#"), and spelled-out "sharp sign" / "flat sign" /
//     "natural sign" / "musical sharp" / "musical flat" in math.
import { openAuditPop } from './proseergo.js';
import { maskedOf, topRegions, bounds, inside, insertCore, row, bodyStartOf } from './notate71.js';

const AC_RE = /\\(sharp|flat|natural)(?![A-Za-z])/g;
const RING = ['sharp', 'flat', 'natural'];

export function findAccidentals(masked) {
  const out = [];
  AC_RE.lastIndex = 0;
  for (let m; (m = AC_RE.exec(masked));) out.push({ s: m.index, e: m.index + m[0].length, kind: m[1] });
  return out;
}

// ---- 1. Insert Sharp -----------------------------------------------------------------------------

export function insertSharpEdits(src, selA, selB) {
  const [a, b] = bounds(selA, selB);
  src = String(src || '');
  const core = '\\sharp';
  const r = insertCore(src, a, b, core, core.length, 0, false);
  return { ...r, sel: { a: r.sel.a, b: r.sel.a } };
}

// ---- 2. Cycle Accidental at Caret ----------------------------------------------------------------

export function cycleAccidentalEdits(src, selA, selB) {
  src = String(src || '');
  const [a, b] = bounds(selA, selB);
  const masked = maskedOf(src);
  const hits = findAccidentals(masked).filter(inside(a, b)).sort((x, y) => (x.e - x.s) - (y.e - y.s));
  if (!hits.length) return { error: 'none' };
  const hit = hits[0];
  const t = '\\' + RING[(RING.indexOf(hit.kind) + 1) % RING.length];
  return { ok: true, from: '\\' + hit.kind, to: t, edits: [{ s: hit.s, e: hit.e, t }], pos: hit.s + t.length };
}

// ---- 3. Audit Accidental Notation (read-only) ----------------------------------------------------

export function auditAccidentals(src) {
  src = String(src || '');
  const masked = maskedOf(src);
  const bStart = bodyStartOf(src, masked);
  const rows = [];
  const counts = { unicode: 0, ascii: 0, spelled: 0 };
  const uniFix = { '\u266f': '\\sharp', '\u266d': '\\flat', '\u266e': '\\natural' };
  for (const r of topRegions(masked, bStart)) {
    const seg = masked.slice(r.s, r.e);
    const reU = /[\u266f\u266d\u266e]/g;
    for (let m; (m = reU.exec(seg));) {
      counts.unicode++;
      rows.push(row(src, r.s + m.index, 'Unicode "' + m[0] + '" in math', 'Write the accidental as ' + uniFix[m[0]]));
    }
    // "#" right after a note letter (A-G, lower case too) or ")" is a sharp typed with ASCII.
    // Macro parameters such as #1 never follow a letter, and "\#" is escaped.
    const reA = /[A-Ga-g)](?<!\\)#(?![#0-9])/g;
    for (let m; (m = reA.exec(seg));) {
      counts.ascii++;
      rows.push(row(src, r.s + m.index + 1, 'ASCII "#" used as a sharp in math', 'Write the sharp as \\sharp'));
    }
    const reS = /(?<![\\A-Za-z])(sharp sign|flat sign|natural sign|musical sharp|musical flat)(?![A-Za-z])/g;
    for (let m; (m = reS.exec(seg));) {
      counts.spelled++;
      const fix = m[1].includes('flat') ? '\\flat' : (m[1].includes('natural') ? '\\natural' : '\\sharp');
      rows.push(row(src, r.s + m.index, 'Spelled-out "' + m[1] + '" in math', 'Write the accidental as ' + fix));
    }
  }
  rows.sort((x, y) => x.pos - y.pos);
  return { ...counts, issues: rows.length, rows };
}

export function openAccidentalAudit(app, f) {
  if (!app || !app.files || !app.files.size) { if (app && app.toast) app.toast('Open a document first.'); return false; }
  if (!f || !app.files.has(f)) f = app.main;
  const src = app.src(f);
  if (typeof src !== 'string') return false;
  const r = auditAccidentals(src);
  if (!r.issues) { if (app.toast) app.toast('Musical accidental notation looks clean in ' + f + '.'); return true; }
  const summary = 'Accidental notation: ' + r.unicode + ' Unicode symbol' + (r.unicode === 1 ? '' : 's') + ' \u00b7 ' + r.ascii + ' ASCII "#" \u00b7 ' + r.spelled + ' spelled-out';
  return openAuditPop(app, f, 'pop-accid84-audit', 'Audit Accidental Notation', summary, r.rows.map((it) => ({ ...it, f })), 'No musical accidental notation issues found.');
}
