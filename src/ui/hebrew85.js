// Power-user UI/UX wave 85: Hebrew Letter Symbol Notation Ergonomics (Tell Me only).
//   - Insert Aleph (\aleph, in $...$ outside math)
//   - Cycle Hebrew Letter at Caret (\aleph -> \beth -> \gimel -> \daleth -> \aleph); \beth, \gimel and
//     \daleth add \usepackage{amssymb} when the preamble lacks it, in the same Undo step.
//   - Audit Hebrew Letter Notation (read-only): pasted Unicode ℵ ℶ ℷ ℸ, and spelled-out
//     "aleph" / "beth" / "gimel" / "daleth" in math.
import { openAuditPop } from './proseergo.js';
import { maskedOf, topRegions, bounds, inside, insertCore, row, bodyStartOf } from './notate71.js';
import { missingPackages, preambleEndOf } from './tikzergo.js';
import { addPackagesEdit } from './econpower.js';

const SYM_RE = /\\(aleph|beth|gimel|daleth)(?![A-Za-z])/g;
const RING = ['aleph', 'beth', 'gimel', 'daleth'];

const AMS = new Set(['beth', 'gimel', 'daleth']);

// An \usepackage{amssymb} edit when the preamble lacks amssymb (and does not load a package
// that already provides \beth / \gimel / \daleth).
function amssymbEdit(src) {
  const masked = maskedOf(src);
  if (/\\(?:usepackage|RequirePackage)\s*(?:\[[^\]]*\])?\s*\{[^}]*\b(?:amssymb|MnSymbol|mathabx)\b/.test(masked)) return null;
  if (!missingPackages(src, ['amssymb']).length) return null;
  return preambleEndOf(masked) < 0 ? null : addPackagesEdit(src, ['amssymb']);
}

export function findSymbols(masked) {
  const out = [];
  SYM_RE.lastIndex = 0;
  for (let m; (m = SYM_RE.exec(masked));) out.push({ s: m.index, e: m.index + m[0].length, kind: m[1] });
  return out;
}

// ---- 1. Insert Aleph ---------------------------------------------------------------------

export function insertAlephEdits(src, selA, selB) {
  const [a, b] = bounds(selA, selB);
  src = String(src || '');
  const core = '\\aleph';
  const r = insertCore(src, a, b, core, core.length, 0, false);
  return { ...r, sel: { a: r.sel.a, b: r.sel.a } };
}

// ---- 2. Cycle Hebrew Letter at Caret ----------------------------------------------------------------

export function cycleHebrewLetterEdits(src, selA, selB) {
  src = String(src || '');
  const [a, b] = bounds(selA, selB);
  const masked = maskedOf(src);
  const hits = findSymbols(masked).filter(inside(a, b)).sort((x, y) => (x.e - x.s) - (y.e - y.s));
  if (!hits.length) return { error: 'none' };
  const hit = hits[0];
  const nk = RING[(RING.indexOf(hit.kind) + 1) % RING.length];
  const t = '\\' + nk;
  const edits = [{ s: hit.s, e: hit.e, t }];
  let shift = 0, pk = null;
  if (AMS.has(nk)) pk = amssymbEdit(src);
  if (pk) {
    edits.push({ s: pk.s, e: pk.e, t: pk.t });
    if (pk.s <= hit.s) shift = pk.t.length;
  }
  return { ok: true, from: '\\' + hit.kind, to: t, edits, pos: hit.s + shift + t.length, addedAmssymb: !!pk };
}

// ---- 3. Audit Hebrew Letter Notation (read-only) ----------------------------------------------------

export function auditHebrewLetters(src) {
  src = String(src || '');
  const masked = maskedOf(src);
  const bStart = bodyStartOf(src, masked);
  const rows = [];
  const counts = { unicode: 0, spelled: 0 };
  const uniFix = { '\u2135': '\\aleph', '\u2136': '\\beth', '\u2137': '\\gimel', '\u2138': '\\daleth' };
  for (const r of topRegions(masked, bStart)) {
    const seg = masked.slice(r.s, r.e);
    const reU = /[\u2135-\u2138]/g;
    for (let m; (m = reU.exec(seg));) {
      counts.unicode++;
      rows.push(row(src, r.s + m.index, 'Unicode "' + m[0] + '" in math', 'Write the symbol as ' + uniFix[m[0]]));
    }
    const reS = /(?<![\\A-Za-z])(aleph|beth|gimel|daleth)(?![A-Za-z])/g;
    for (let m; (m = reS.exec(seg));) {
      counts.spelled++;
      rows.push(row(src, r.s + m.index, 'Spelled-out "' + m[1] + '" in math', 'Write the symbol as ' + ('\\' + m[1])));
    }

  }
  rows.sort((x, y) => x.pos - y.pos);
  return { ...counts, issues: rows.length, rows };
}

export function openHebrewLetterAudit(app, f) {
  if (!app || !app.files || !app.files.size) { if (app && app.toast) app.toast('Open a document first.'); return false; }
  if (!f || !app.files.has(f)) f = app.main;
  const src = app.src(f);
  if (typeof src !== 'string') return false;
  const r = auditHebrewLetters(src);
  if (!r.issues) { if (app.toast) app.toast('Hebrew letter symbol notation looks clean in ' + f + '.'); return true; }
  const summary = 'Hebrew letter notation: ' + r.unicode + ' Unicode symbol' + (r.unicode === 1 ? '' : 's') + ' \u00b7 ' + r.spelled + ' spelled-out';
  return openAuditPop(app, f, 'pop-hebrew85-audit', 'Audit Hebrew Letter Notation', summary, r.rows.map((it) => ({ ...it, f })), 'No Hebrew letter symbol notation issues found.');
}
