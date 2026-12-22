// Power-user UI/UX wave 80: Angle Notation Ergonomics (Tell Me only).
//   - Insert Angle (\angle, in $...$ outside math)
//   - Cycle Angle Symbol at Caret (\angle -> \measuredangle -> \sphericalangle -> \angle); the amssymb
//     forms add \usepackage{amssymb} when the preamble lacks it, in the same Undo step
//   - Audit Angle Notation (read-only): ASCII "/_" / "<)" used as an angle in math, pasted Unicode ∠ ∡ ∢,
//     and spelled-out "angle" / "measuredangle" / "sphericalangle" in math.
import { openAuditPop } from './proseergo.js';
import { maskedOf, topRegions, bounds, inside, insertCore, row, bodyStartOf } from './notate71.js';
import { maskIgnoredExtended } from './mathclean.js';
import { missingPackages, preambleEndOf } from './tikzergo.js';
import { addPackagesEdit } from './econpower.js';

const AN_RE = /\\(sphericalangle|measuredangle|angle)(?![A-Za-z])/g;
const RING = ['angle', 'measuredangle', 'sphericalangle'];
const NEEDS_AMSSYMB = new Set(['measuredangle', 'sphericalangle']);

// A \usepackage{amssymb} edit when the preamble lacks amssymb (or a package that loads it).
export function amssymbEdit(src) {
  if (!missingPackages(src, ['amssymb']).length) return null;
  const masked = maskIgnoredExtended(src);
  if (/\\(?:usepackage|RequirePackage)\s*(?:\[[^\]]*\])?\s*\{[^}]*\b(?:amssymb|unicode-math|MnSymbol|mathabx)\b/.test(masked)) return null;
  return preambleEndOf(masked) < 0 ? null : addPackagesEdit(src, ['amssymb']);
}

export function findAngle(masked) {
  const out = [];
  AN_RE.lastIndex = 0;
  for (let m; (m = AN_RE.exec(masked));) out.push({ s: m.index, e: m.index + m[0].length, kind: m[1] });
  return out;
}

// ---- 1. Insert Angle -----------------------------------------------------------------------------

export function insertAngleEdits(src, selA, selB) {
  const [a, b] = bounds(selA, selB);
  src = String(src || '');
  const core = '\\angle';
  const r = insertCore(src, a, b, core, core.length, 0, false);
  return { ...r, sel: { a: r.sel.a, b: r.sel.a } };
}

// ---- 2. Cycle Angle Symbol at Caret --------------------------------------------------------------

export function cycleAngleEdits(src, selA, selB) {
  src = String(src || '');
  const [a, b] = bounds(selA, selB);
  const masked = maskedOf(src);
  const hits = findAngle(masked).filter(inside(a, b)).sort((x, y) => (x.e - x.s) - (y.e - y.s));
  if (!hits.length) return { error: 'none' };
  const hit = hits[0];
  const next = RING[(RING.indexOf(hit.kind) + 1) % RING.length];
  const t = '\\' + next;
  const edits = [{ s: hit.s, e: hit.e, t }];
  let shift = 0;
  const pk = NEEDS_AMSSYMB.has(next) ? amssymbEdit(src) : null;
  if (pk) {
    edits.push({ s: pk.s, e: pk.e, t: pk.t });
    if (pk.s <= hit.s) shift = pk.t.length;
  }
  return { ok: true, from: '\\' + hit.kind, to: t, edits, pos: hit.s + shift + t.length, addedAmssymb: !!pk };
}

// ---- 3. Audit Angle Notation (read-only) ---------------------------------------------------------

export function auditAngle(src) {
  src = String(src || '');
  const masked = maskedOf(src);
  const bStart = bodyStartOf(src, masked);
  const rows = [];
  const counts = { ascii: 0, unicode: 0, spelled: 0 };
  const uniFix = { '∠': '\\angle', '∡': '\\measuredangle', '∢': '\\sphericalangle' };
  for (const r of topRegions(masked, bStart)) {
    const seg = masked.slice(r.s, r.e);
    // "/_" draws an angle; "<)" right after an operand ("A <) B") reads as an angle sign. A bare
    // "<" is a less-than sign and is left alone.
    const reA = /\/_|<\s*\)/g;
    for (let m; (m = reA.exec(seg));) {
      counts.ascii++;
      rows.push(row(src, r.s + m.index, 'ASCII "' + m[0] + '" used as an angle in math', 'Write the angle as \\angle'));
    }
    const reU = /[∠∡∢]/g;
    for (let m; (m = reU.exec(seg));) {
      counts.unicode++;
      rows.push(row(src, r.s + m.index, 'Unicode "' + m[0] + '" in math', 'Write the angle as ' + uniFix[m[0]]));
    }
    const reS = /(?<![\\A-Za-z])(sphericalangle|measuredangle|angle)(?![A-Za-z])/g;
    for (let m; (m = reS.exec(seg));) {
      counts.spelled++;
      rows.push(row(src, r.s + m.index, 'Spelled-out "' + m[1] + '" in math', 'Write the angle as \\' + m[1]));
    }
  }
  rows.sort((x, y) => x.pos - y.pos);
  return { ...counts, issues: rows.length, rows };
}

export function openAngleAudit(app, f) {
  if (!app || !app.files || !app.files.size) { if (app && app.toast) app.toast('Open a document first.'); return false; }
  if (!f || !app.files.has(f)) f = app.main;
  const src = app.src(f);
  if (typeof src !== 'string') return false;
  const r = auditAngle(src);
  if (!r.issues) { if (app.toast) app.toast('Angle notation looks clean in ' + f + '.'); return true; }
  const summary = 'Angle notation: ' + r.ascii + ' ASCII angle' + (r.ascii === 1 ? '' : 's') + ' · ' + r.unicode + ' Unicode symbol' + (r.unicode === 1 ? '' : 's') + ' · ' + r.spelled + ' spelled-out';
  return openAuditPop(app, f, 'pop-angle80-audit', 'Audit Angle Notation', summary, r.rows.map((it) => ({ ...it, f })), 'No angle notation issues found.');
}
