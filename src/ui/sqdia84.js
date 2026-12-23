// Power-user UI/UX wave 84: Square & Diamond Symbol Notation Ergonomics (Tell Me only).
//   - Insert Diamond Operator (\diamond, in $...$ outside math)
//   - Cycle Square / Diamond Symbol at Caret (\diamond -> \square -> \Diamond -> \lozenge -> \diamond);
//     \square, \Diamond and \lozenge add \usepackage{amssymb} when the preamble lacks amssymb (or a
//     package that provides them), in the same Undo step.
//   - Audit Square & Diamond Notation (read-only): pasted Unicode ⋄ □ ◊ ♦, and spelled-out
//     "diamond operator" / "diamond symbol" / "square symbol" / "lozenge" in math.
import { openAuditPop } from './proseergo.js';
import { maskedOf, topRegions, bounds, inside, insertCore, row, bodyStartOf } from './notate71.js';
import { missingPackages, preambleEndOf } from './tikzergo.js';
import { addPackagesEdit } from './econpower.js';

const SQ_RE = /\\(diamond|square|Diamond|lozenge)(?![A-Za-z])/g;
const RING = ['diamond', 'square', 'Diamond', 'lozenge'];
const AMS = new Set(['square', 'Diamond', 'lozenge']);

export function findSquareDiamond(masked) {
  const out = [];
  SQ_RE.lastIndex = 0;
  for (let m; (m = SQ_RE.exec(masked));) out.push({ s: m.index, e: m.index + m[0].length, kind: m[1] });
  return out;
}

// An \usepackage{amssymb} edit when the preamble lacks amssymb (and does not load a package
// that already provides \square / \Diamond / \lozenge).
function amssymbEdit(src) {
  const masked = maskedOf(src);
  if (/\\(?:usepackage|RequirePackage)\s*(?:\[[^\]]*\])?\s*\{[^}]*\b(?:amssymb|latexsym|MnSymbol|mathabx)\b/.test(masked)) return null;
  if (!missingPackages(src, ['amssymb']).length) return null;
  return preambleEndOf(masked) < 0 ? null : addPackagesEdit(src, ['amssymb']);
}

// ---- 1. Insert Diamond Operator ------------------------------------------------------------------

export function insertDiamondEdits(src, selA, selB) {
  const [a, b] = bounds(selA, selB);
  src = String(src || '');
  const core = '\\diamond';
  const r = insertCore(src, a, b, core, core.length, 0, false);
  return { ...r, sel: { a: r.sel.a, b: r.sel.a } };
}

// ---- 2. Cycle Square / Diamond Symbol at Caret ---------------------------------------------------

export function cycleSquareDiamondEdits(src, selA, selB) {
  src = String(src || '');
  const [a, b] = bounds(selA, selB);
  const masked = maskedOf(src);
  const hits = findSquareDiamond(masked).filter(inside(a, b)).sort((x, y) => (x.e - x.s) - (y.e - y.s));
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

// ---- 3. Audit Square & Diamond Notation (read-only) ----------------------------------------------

export function auditSquareDiamond(src) {
  src = String(src || '');
  const masked = maskedOf(src);
  const bStart = bodyStartOf(src, masked);
  const rows = [];
  const counts = { unicode: 0, spelled: 0 };
  const uniFix = { '\u22c4': '\\diamond', '\u25a1': '\\square', '\u25ca': '\\lozenge', '\u2666': '\\Diamond' };
  for (const r of topRegions(masked, bStart)) {
    const seg = masked.slice(r.s, r.e);
    const reU = /[\u22c4\u25a1\u25ca\u2666]/g;
    for (let m; (m = reU.exec(seg));) {
      counts.unicode++;
      rows.push(row(src, r.s + m.index, 'Unicode "' + m[0] + '" in math', 'Write the symbol as ' + uniFix[m[0]]));
    }
    const reS = /(?<![\\A-Za-z])(diamond operator|diamond symbol|square symbol|lozenge)(?![A-Za-z])/g;
    for (let m; (m = reS.exec(seg));) {
      counts.spelled++;
      const fix = m[1] === 'lozenge' ? '\\lozenge' : (m[1] === 'square symbol' ? '\\square' : '\\diamond');
      rows.push(row(src, r.s + m.index, 'Spelled-out "' + m[1] + '" in math', 'Write the symbol as ' + fix));
    }
  }
  rows.sort((x, y) => x.pos - y.pos);
  return { ...counts, issues: rows.length, rows };
}

export function openSquareDiamondAudit(app, f) {
  if (!app || !app.files || !app.files.size) { if (app && app.toast) app.toast('Open a document first.'); return false; }
  if (!f || !app.files.has(f)) f = app.main;
  const src = app.src(f);
  if (typeof src !== 'string') return false;
  const r = auditSquareDiamond(src);
  if (!r.issues) { if (app.toast) app.toast('Square and diamond symbol notation looks clean in ' + f + '.'); return true; }
  const summary = 'Square & diamond notation: ' + r.unicode + ' Unicode symbol' + (r.unicode === 1 ? '' : 's') + ' \u00b7 ' + r.spelled + ' spelled-out';
  return openAuditPop(app, f, 'pop-sqdia84-audit', 'Audit Square & Diamond Notation', summary, r.rows.map((it) => ({ ...it, f })), 'No square or diamond symbol notation issues found.');
}
