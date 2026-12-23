// Power-user UI/UX wave 86: Complement Symbol Notation Ergonomics (Tell Me only).
//   - Insert Complement (\complement, in $...$ outside math); adds \usepackage{amssymb} when the
//     preamble lacks it, in the same Undo step.
//   - Cycle Complement Style at Caret (\complement <-> \boldsymbol{\complement}); a \complement inside
//     \boldsymbol / \bm / \mathbf is cycled back to plain \complement. Adds \usepackage{amsmath} when
//     neither amsmath nor bm is loaded, in the same Undo step.
//   - Audit Complement Notation (read-only): pasted Unicode ∁, spelled-out "complement" and a
//     superscript ^c / ^{c} right after a capital letter (A^c) in math.
import { openAuditPop } from './proseergo.js';
import { maskedOf, topRegions, bounds, inside, insertCore, row, bodyStartOf, inMathAt, amsEdit } from './notate71.js';
import { missingPackages, preambleEndOf } from './tikzergo.js';
import { addPackagesEdit } from './econpower.js';

const SYM_RE = /\\complement(?![A-Za-z])/g;
const BOLD_OPEN = /\\(boldsymbol|bm|mathbf)\s*\{\s*$/;

function amssymbEdit(src) {
  const masked = maskedOf(src);
  if (/\\(?:usepackage|RequirePackage)\s*(?:\[[^\]]*\])?\s*\{[^}]*\b(?:amssymb|MnSymbol|mathabx|unicode-math)\b/.test(masked)) return null;
  if (!missingPackages(src, ['amssymb']).length) return null;
  return preambleEndOf(masked) < 0 ? null : addPackagesEdit(src, ['amssymb']);
}

export function findSymbols(masked) {
  const out = [];
  SYM_RE.lastIndex = 0;
  for (let m; (m = SYM_RE.exec(masked));) {
    const s = m.index, e = s + m[0].length;
    let bold = null;
    const pre = BOLD_OPEN.exec(masked.slice(Math.max(0, s - 40), s));
    if (pre) {
      const close = /^\s*\}/.exec(masked.slice(e, e + 20));
      if (close) bold = { s: s - pre[0].length, e: e + close[0].length, cmd: pre[1] };
    }
    out.push({ s, e, bold });
  }
  return out;
}

// ---- 1. Insert Complement ------------------------------------------------------------------------

export function insertComplementEdits(src, selA, selB) {
  const [a, b] = bounds(selA, selB);
  src = String(src || '');
  const core = '\\complement';
  const masked = maskedOf(src);
  const inMath = inMathAt(masked, a, b);
  const text = inMath ? core : '$' + core + '$';
  const edits = [{ s: a, e: b, t: text }];
  const pk = amssymbEdit(src);
  let shift = 0;
  if (pk) { edits.push({ s: pk.s, e: pk.e, t: pk.t }); if (pk.s <= a) shift = pk.t.length; }
  const pos = a + shift + core.length + (inMath ? 0 : 1);
  return { ok: true, inMath, edits, sel: { a: pos, b: pos }, addedAmssymb: !!pk };
}

// ---- 2. Cycle Complement Style at Caret ----------------------------------------------------------

export function cycleComplementEdits(src, selA, selB) {
  src = String(src || '');
  const [a, b] = bounds(selA, selB);
  const masked = maskedOf(src);
  const inSel = (x) => inside(a, b)(x) || (x.bold && inside(a, b)(x.bold));
  const hits = findSymbols(masked).filter(inSel);
  if (!hits.length) return { error: 'none' };
  const hit = hits[0];
  if (hit.bold) {
    const t = '\\complement';
    return { ok: true, from: '\\' + hit.bold.cmd + '{\\complement}', to: t, edits: [{ s: hit.bold.s, e: hit.bold.e, t }], pos: hit.bold.s + t.length };
  }
  const t = '\\boldsymbol{\\complement}';
  const edits = [{ s: hit.s, e: hit.e, t }];
  let shift = 0, pk = null;
  if (!/\\(?:usepackage|RequirePackage)\s*(?:\[[^\]]*\])?\s*\{[^}]*\bbm\b/.test(masked)) pk = amsEdit(src);
  if (pk) {
    edits.push({ s: pk.s, e: pk.e, t: pk.t });
    if (pk.s <= hit.s) shift = pk.t.length;
  }
  return { ok: true, from: '\\complement', to: t, edits, pos: hit.s + shift + t.length, addedAms: !!pk };
}

// ---- 3. Audit Complement Notation (read-only) ----------------------------------------------------

export function auditComplement(src) {
  src = String(src || '');
  const masked = maskedOf(src);
  const bStart = bodyStartOf(src, masked);
  const rows = [];
  const counts = { unicode: 0, spelled: 0, superc: 0 };
  for (const r of topRegions(masked, bStart)) {
    const seg = masked.slice(r.s, r.e);
    const reU = /\u2201/g;
    for (let m; (m = reU.exec(seg));) {
      counts.unicode++;
      rows.push(row(src, r.s + m.index, 'Unicode "\u2201" in math', 'Write the symbol as \\complement'));
    }
    const reS = /(?<![\\A-Za-z])complement(?![A-Za-z])/g;
    for (let m; (m = reS.exec(seg));) {
      counts.spelled++;
      rows.push(row(src, r.s + m.index, 'Spelled-out "complement" in math', 'Write the symbol as \\complement (or the word in \\text{...})'));
    }
    // A superscript c right after a capital letter ("A^c", "A^{c}") is a set complement in the
    // older notation; other superscripts are left alone.
    const reC = /[A-Z]\s*\^\s*(?:\{\s*c\s*\}|c(?![A-Za-z]))/g;
    for (let m; (m = reC.exec(seg));) {
      counts.superc++;
      rows.push(row(src, r.s + m.index, 'Superscript c "' + m[0] + '" after a capital letter in math', 'For a set complement, consider ^\\complement or \\complement'));
    }
  }
  rows.sort((x, y) => x.pos - y.pos);
  return { ...counts, issues: rows.length, rows };
}

export function openComplementAudit(app, f) {
  if (!app || !app.files || !app.files.size) { if (app && app.toast) app.toast('Open a document first.'); return false; }
  if (!f || !app.files.has(f)) f = app.main;
  const src = app.src(f);
  if (typeof src !== 'string') return false;
  const r = auditComplement(src);
  if (!r.issues) { if (app.toast) app.toast('Complement symbol notation looks clean in ' + f + '.'); return true; }
  const summary = 'Complement notation: ' + r.unicode + ' Unicode symbol' + (r.unicode === 1 ? '' : 's') + ' \u00b7 ' + r.superc + ' superscript c \u00b7 ' + r.spelled + ' spelled-out';
  return openAuditPop(app, f, 'pop-compl86-audit', 'Audit Complement Notation', summary, r.rows.map((it) => ({ ...it, f })), 'No complement symbol notation issues found.');
}
