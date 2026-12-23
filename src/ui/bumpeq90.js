// Power-user UI/UX wave 90: Dotted & Bumpy Equality Notation Ergonomics (Tell Me only).
//   - Insert Doteq (\doteq, in $...$ outside math); \doteq is a kernel symbol, so no package is added.
//   - Cycle Dotted / Bumpy Equality at Caret (\doteq -> \bumpeq -> \Bumpeq -> \doteq); adds
//     \usepackage{amssymb} when the result is \bumpeq or \Bumpeq and the preamble lacks it, in the
//     same Undo step (\doteq is a kernel symbol). \triangleq (wave 77), \doteqdot and the
//     approximation relations (wave 74) are left alone.
//   - Audit Dotted & Bumpy Equality Notation (read-only): pasted Unicode ≐ ≏ ≎, and spelled-out
//     "doteq" / "bumpeq" / "Bumpeq" / "bumpy equal" in math.
import { openAuditPop } from './proseergo.js';
import { maskedOf, topRegions, bounds, inside, insertCore, row, bodyStartOf } from './notate71.js';
import { missingPackages, preambleEndOf } from './tikzergo.js';
import { addPackagesEdit } from './econpower.js';

const SYM_RE = /\\(doteq|bumpeq|Bumpeq)(?![A-Za-z])/g;
const RING = ['doteq', 'bumpeq', 'Bumpeq'];
const AMS_NEEDED = new Set(['bumpeq', 'Bumpeq']);

// An \usepackage{amssymb} edit when the preamble lacks amssymb (and does not load a package
// that already provides the bumpy equality symbols).
export function amssymbEdit(src) {
  const masked = maskedOf(src);
  if (/\\(?:usepackage|RequirePackage)\s*(?:\[[^\]]*\])?\s*\{[^}]*\b(?:amssymb|MnSymbol|mathabx|unicode-math)\b/.test(masked)) return null;
  if (!missingPackages(src, ['amssymb']).length) return null;
  return preambleEndOf(masked) < 0 ? null : addPackagesEdit(src, ['amssymb']);
}

export function findSymbols(masked) {
  const out = [];
  SYM_RE.lastIndex = 0;
  for (let m; (m = SYM_RE.exec(masked));) out.push({ s: m.index, e: m.index + m[0].length, kind: m[1] });
  return out;
}

// ---- 1. Insert Doteq ------------------------------------------------------------------

export function insertDoteqEdits(src, selA, selB) {
  // \doteq is a LaTeX kernel symbol: never add amssymb for it.
  const [a, b] = bounds(selA, selB);
  src = String(src || '');
  const core = '\\doteq';
  return { ...insertCore(src, a, b, core, core.length, 0, false), addedAmssymb: false };
}

// ---- 2. Cycle Dotted & Bumpy Equality at Caret ---------------------------------------------------------------

export function cycleBumpeqEdits(src, selA, selB) {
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
  const pk = AMS_NEEDED.has(nk) ? amssymbEdit(src) : null;
  if (pk) {
    edits.push({ s: pk.s, e: pk.e, t: pk.t });
    if (pk.s <= hit.s) shift = pk.t.length;
  }
  return { ok: true, from: '\\' + hit.kind, to: t, edits, pos: hit.s + shift + t.length, addedAmssymb: !!pk };
}

// ---- 3. Audit Dotted & Bumpy Equality Notation (read-only) ---------------------------------------------------

export function auditBumpeq(src) {
  src = String(src || '');
  const masked = maskedOf(src);
  const bStart = bodyStartOf(src, masked);
  const rows = [];
  const counts = { unicode: 0, spelled: 0 };
  const uniFix = { '\u2250': '\\doteq', '\u224F': '\\bumpeq', '\u224E': '\\Bumpeq' };
  for (const r of topRegions(masked, bStart)) {
    const seg = masked.slice(r.s, r.e);
    const reU = /[\u2250\u224F\u224E]/g;
    for (let m; (m = reU.exec(seg));) {
      counts.unicode++;
      rows.push(row(src, r.s + m.index, 'Unicode "' + m[0] + '" in math', 'Write the symbol as ' + uniFix[m[0]]));
    }
    const reS = /(?<![\\A-Za-z])(dotted equal|bumpy equals|bumpy equal|bumpeq|Bumpeq|doteq)(?![A-Za-z])/g;
    for (let m; (m = reS.exec(seg));) {
      counts.spelled++;
      const w = m[1];
      rows.push(row(src, r.s + m.index, 'Spelled-out "' + w + '" in math', 'Write the symbol as ' + (w === 'bumpeq' || w === 'bumpy equal' || w === 'bumpy equals' ? '\\bumpeq' : (w === 'Bumpeq' ? '\\Bumpeq' : '\\doteq'))));
    }
  }
  rows.sort((x, y) => x.pos - y.pos);
  return { ...counts, issues: rows.length, rows };
}

export function openBumpeqAudit(app, f) {
  if (!app || !app.files || !app.files.size) { if (app && app.toast) app.toast('Open a document first.'); return false; }
  if (!f || !app.files.has(f)) f = app.main;
  const src = app.src(f);
  if (typeof src !== 'string') return false;
  const r = auditBumpeq(src);
  if (!r.issues) { if (app && app.toast) app.toast('Dotted & bumpy equality notation looks clean in ' + f + '.'); return true; }
  const summary = 'Dotted & bumpy equality notation: ' + r.unicode + ' Unicode symbol' + (r.unicode === 1 ? '' : 's') + ' \u00b7 ' + r.spelled + ' spelled-out';
  return openAuditPop(app, f, 'pop-bumpeq90-audit', 'Audit Dotted & Bumpy Equality Notation', summary, r.rows.map((it) => ({ ...it, f })), 'No dotted & bumpy equality notation issues found.');
}
