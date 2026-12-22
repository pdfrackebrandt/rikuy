// Power-user UI/UX wave 82: Real & Imaginary Part Notation Ergonomics (Tell Me only).
//   - Insert Real Part (\Re, in $...$ outside math)
//   - Cycle Real / Imaginary Part at Caret (\Re -> \operatorname{Re} -> \mathrm{Re} -> \Re, and
//     \Im -> \operatorname{Im} -> \mathrm{Im} -> \Im); \operatorname adds \usepackage{amsmath} when the
//     preamble lacks it, in the same Undo step.
//   - Audit Real & Imaginary Part Notation (read-only): italic "Re" / "Im" used as an operator in math,
//     pasted Unicode ℜ ℑ, and spelled-out "real part" / "imaginary part" in math.
import { openAuditPop } from './proseergo.js';
import { maskedOf, topRegions, bounds, inside, insertCore, row, bodyStartOf, amsEdit } from './notate71.js';

const RI_RE = /\\(operatorname|mathrm)\s*\{\s*(Re|Im)\s*\}|\\(Re|Im)(?![A-Za-z])/g;
const RING = ['sym', 'op', 'rm'];

export function findReIm(masked) {
  const out = [];
  RI_RE.lastIndex = 0;
  for (let m; (m = RI_RE.exec(masked));) {
    const kind = m[1] ? (m[1] === 'operatorname' ? 'op' : 'rm') : 'sym';
    out.push({ s: m.index, e: m.index + m[0].length, kind, part: m[2] || m[3], text: m[0] });
  }
  return out;
}

function textOf(kind, part) {
  return kind === 'sym' ? '\\' + part : (kind === 'op' ? '\\operatorname{' + part + '}' : '\\mathrm{' + part + '}');
}

// ---- 1. Insert Real Part -------------------------------------------------------------------------

export function insertReImEdits(src, selA, selB) {
  const [a, b] = bounds(selA, selB);
  src = String(src || '');
  const core = '\\Re';
  const r = insertCore(src, a, b, core, core.length, 0, false);
  return { ...r, sel: { a: r.sel.a, b: r.sel.a } };
}

// ---- 2. Cycle Real / Imaginary Part at Caret -----------------------------------------------------

export function cycleReImEdits(src, selA, selB) {
  src = String(src || '');
  const [a, b] = bounds(selA, selB);
  const masked = maskedOf(src);
  const hits = findReIm(masked).filter(inside(a, b)).sort((x, y) => (x.e - x.s) - (y.e - y.s));
  if (!hits.length) return { error: 'none' };
  const hit = hits[0];
  const nk = RING[(RING.indexOf(hit.kind) + 1) % RING.length];
  const t = textOf(nk, hit.part);
  const edits = [{ s: hit.s, e: hit.e, t }];
  let shift = 0, pk = null;
  if (nk === 'op') pk = amsEdit(src);
  if (pk) {
    edits.push({ s: pk.s, e: pk.e, t: pk.t });
    if (pk.s <= hit.s) shift = pk.t.length;
  }
  return { ok: true, from: hit.text, to: t, edits, pos: hit.s + shift + t.length, addedAms: !!pk };
}

// ---- 3. Audit Real & Imaginary Part Notation (read-only) -----------------------------------------

export function auditReIm(src) {
  src = String(src || '');
  const masked = maskedOf(src);
  const bStart = bodyStartOf(src, masked);
  const rows = [];
  const counts = { italic: 0, unicode: 0, spelled: 0 };
  for (const r of topRegions(masked, bStart)) {
    const seg = masked.slice(r.s, r.e);
    // An italic "Re" / "Im" standing right before "(" or "[" ("Re(z)", "Im [w]") is the operator
    // typed as letters; \mathrm{Re}, \operatorname{Re} and words such as "Real" are left alone.
    const reA = /(?<![\\A-Za-z{])(Re|Im)(?=\s*[([]|\s*\\left)/g;
    for (let m; (m = reA.exec(seg));) {
      counts.italic++;
      rows.push(row(src, r.s + m.index, 'Italic "' + m[1] + '" used as an operator in math', 'Write the operator upright as \\' + m[1] + ' or \\operatorname{' + m[1] + '}'));
    }
    const uniFix = { '\u211c': '\\Re', '\u2111': '\\Im' };
    const reU = /[\u211c\u2111]/g;
    for (let m; (m = reU.exec(seg));) {
      counts.unicode++;
      rows.push(row(src, r.s + m.index, 'Unicode "' + m[0] + '" in math', 'Write the operator as ' + uniFix[m[0]]));
    }
    const reS = /(?<![\\A-Za-z])(real part|imaginary part)(?![A-Za-z])/g;
    for (let m; (m = reS.exec(seg));) {
      counts.spelled++;
      rows.push(row(src, r.s + m.index, 'Spelled-out "' + m[1] + '" in math', 'Write the operator as ' + (m[1] === 'real part' ? '\\Re' : '\\Im')));
    }
  }
  rows.sort((x, y) => x.pos - y.pos);
  return { ...counts, issues: rows.length, rows };
}

export function openReImAudit(app, f) {
  if (!app || !app.files || !app.files.size) { if (app && app.toast) app.toast('Open a document first.'); return false; }
  if (!f || !app.files.has(f)) f = app.main;
  const src = app.src(f);
  if (typeof src !== 'string') return false;
  const r = auditReIm(src);
  if (!r.issues) { if (app.toast) app.toast('Real and imaginary part notation looks clean in ' + f + '.'); return true; }
  const summary = 'Real & imaginary part notation: ' + r.italic + ' italic · ' + r.unicode + ' Unicode symbol' + (r.unicode === 1 ? '' : 's') + ' · ' + r.spelled + ' spelled-out';
  return openAuditPop(app, f, 'pop-reim82-audit', 'Audit Real & Imaginary Part Notation', summary, r.rows.map((it) => ({ ...it, f })), 'No real or imaginary part notation issues found.');
}
