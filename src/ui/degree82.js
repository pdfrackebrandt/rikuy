// Power-user UI/UX wave 82: Degree Symbol Notation Ergonomics (Tell Me only).
//   - Insert Degree Symbol (^{\circ}, in $...$ outside math)
//   - Cycle Degree Symbol at Caret (^{\circ} -> ^\circ -> \degree -> ^{\circ}); \degree adds
//     \usepackage{gensymb} when the preamble lacks it, in the same Undo step. A plain \circ
//     (composition) is never touched: only a superscript \circ counts as a degree sign.
//   - Audit Degree Notation (read-only): a superscript "o" / "O" / "0" used as a degree sign
//     (90^o, 45^{o}), pasted Unicode °, and spelled-out "degree" / "degrees" in math.
import { openAuditPop } from './proseergo.js';
import { maskedOf, topRegions, bounds, inside, insertCore, row, bodyStartOf } from './notate71.js';
import { missingPackages, preambleEndOf } from './tikzergo.js';
import { addPackagesEdit } from './econpower.js';

const DG_RE = /\^\s*(?:\{\s*\\circ\s*\}|\\circ(?![A-Za-z]))|\\degree(?![A-Za-z])/g;
const RING = ['braced', 'bare', 'degree'];
const TEXT = { braced: '^{\\circ}', bare: '^\\circ', degree: '\\degree' };

export function findDegree(masked) {
  const out = [];
  DG_RE.lastIndex = 0;
  for (let m; (m = DG_RE.exec(masked));) {
    const kind = m[0][0] !== '^' ? 'degree' : (m[0].includes('{') ? 'braced' : 'bare');
    out.push({ s: m.index, e: m.index + m[0].length, kind });
  }
  return out;
}

// A \usepackage{gensymb} edit when the preamble lacks gensymb.
function gensymbEdit(src) {
  if (!missingPackages(src, ['gensymb']).length) return null;
  const masked = maskedOf(src);
  return preambleEndOf(masked) < 0 ? null : addPackagesEdit(src, ['gensymb']);
}

// ---- 1. Insert Degree Symbol ---------------------------------------------------------------------

export function insertDegreeEdits(src, selA, selB) {
  const [a, b] = bounds(selA, selB);
  src = String(src || '');
  const core = '^{\\circ}';
  const r = insertCore(src, a, b, core, core.length, 0, false);
  return { ...r, sel: { a: r.sel.a, b: r.sel.a } };
}

// ---- 2. Cycle Degree Symbol at Caret -------------------------------------------------------------

export function cycleDegreeEdits(src, selA, selB) {
  src = String(src || '');
  const [a, b] = bounds(selA, selB);
  const masked = maskedOf(src);
  const hits = findDegree(masked).filter(inside(a, b)).sort((x, y) => (x.e - x.s) - (y.e - y.s));
  if (!hits.length) return { error: 'none' };
  const hit = hits[0];
  const nk = RING[(RING.indexOf(hit.kind) + 1) % RING.length];
  const t = TEXT[nk];
  const edits = [{ s: hit.s, e: hit.e, t }];
  let shift = 0, pk = null;
  if (nk === 'degree') pk = gensymbEdit(src);
  if (pk) {
    edits.push({ s: pk.s, e: pk.e, t: pk.t });
    if (pk.s <= hit.s) shift = pk.t.length;
  }
  return { ok: true, from: TEXT[hit.kind], to: t, edits, pos: hit.s + shift + t.length, addedGensymb: !!pk };
}

// ---- 3. Audit Degree Notation (read-only) --------------------------------------------------------

export function auditDegree(src) {
  src = String(src || '');
  const masked = maskedOf(src);
  const bStart = bodyStartOf(src, masked);
  const rows = [];
  const counts = { letter: 0, unicode: 0, spelled: 0 };
  for (const r of topRegions(masked, bStart)) {
    const seg = masked.slice(r.s, r.e);
    // A superscript letter "o" / "O" or digit "0" right after a number ("90^o", "45^{o}") is a
    // degree sign typed with a letter; x^o after a variable and primes are left alone.
    const reA = /[0-9]\s*\^\s*(?:\{\s*[oO0]\s*\}|[oO0](?![A-Za-z0-9]))/g;
    for (let m; (m = reA.exec(seg));) {
      counts.letter++;
      rows.push(row(src, r.s + m.index, 'Superscript "' + m[0].replace(/^[0-9]\s*/, '') + '" used as a degree sign in math', 'Write the degree sign as ^{\\circ}'));
    }
    const reU = /°/g;
    for (let m; (m = reU.exec(seg));) {
      counts.unicode++;
      rows.push(row(src, r.s + m.index, 'Unicode "°" in math', 'Write the degree sign as ^{\\circ}'));
    }
    const reS = /(?<![\\A-Za-z])degrees?(?![A-Za-z])/g;
    for (let m; (m = reS.exec(seg));) {
      counts.spelled++;
      rows.push(row(src, r.s + m.index, 'Spelled-out "' + m[0] + '" in math', 'Write the degree sign as ^{\\circ}, or set the word upright with \\text{' + m[0] + '}'));
    }
  }
  rows.sort((x, y) => x.pos - y.pos);
  return { ...counts, issues: rows.length, rows };
}

export function openDegreeAudit(app, f) {
  if (!app || !app.files || !app.files.size) { if (app && app.toast) app.toast('Open a document first.'); return false; }
  if (!f || !app.files.has(f)) f = app.main;
  const src = app.src(f);
  if (typeof src !== 'string') return false;
  const r = auditDegree(src);
  if (!r.issues) { if (app.toast) app.toast('Degree notation looks clean in ' + f + '.'); return true; }
  const summary = 'Degree notation: ' + r.letter + ' superscript letter · ' + r.unicode + ' Unicode symbol' + (r.unicode === 1 ? '' : 's') + ' · ' + r.spelled + ' spelled-out';
  return openAuditPop(app, f, 'pop-degree82-audit', 'Audit Degree Notation', summary, r.rows.map((it) => ({ ...it, f })), 'No degree notation issues found.');
}
