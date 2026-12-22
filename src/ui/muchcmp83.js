// Power-user UI/UX wave 83: Much Less & Much Greater Notation Ergonomics (Tell Me only).
//   - Insert Much-Less-Than (\ll, in $...$ outside math)
//   - Cycle Much Less / Much Greater at Caret (\ll -> \lll -> \gg -> \ggg -> \ll); \lll and \ggg add
//     \usepackage{amssymb} when the preamble lacks amssymb, in the same Undo step.
//   - Audit Much Less & Much Greater Notation (read-only): ASCII "<<" / ">>" in math, pasted Unicode
//     ≪ ≫ ⋘ ⋙, and spelled-out "much less" / "much greater" / "much smaller" / "much larger" in math.
import { openAuditPop } from './proseergo.js';
import { maskedOf, topRegions, bounds, inside, insertCore, row, bodyStartOf } from './notate71.js';
import { missingPackages, preambleEndOf } from './tikzergo.js';
import { addPackagesEdit } from './econpower.js';

const MC_RE = /\\(lll|ggg|ll|gg)(?![A-Za-z])/g;
const RING = ['ll', 'lll', 'gg', 'ggg'];
const AMS = new Set(['lll', 'ggg']);

export function findMuchCmp(masked) {
  const out = [];
  MC_RE.lastIndex = 0;
  for (let m; (m = MC_RE.exec(masked));) out.push({ s: m.index, e: m.index + m[0].length, kind: m[1] });
  return out;
}

// An \usepackage{amssymb} edit when the preamble lacks amssymb (and does not load a package
// that already provides \lll / \ggg).
function amssymbEdit(src) {
  const masked = maskedOf(src);
  if (/\\(?:usepackage|RequirePackage)\s*(?:\[[^\]]*\])?\s*\{[^}]*\b(?:amssymb|MnSymbol|mathabx)\b/.test(masked)) return null;
  if (!missingPackages(src, ['amssymb']).length) return null;
  return preambleEndOf(masked) < 0 ? null : addPackagesEdit(src, ['amssymb']);
}

// ---- 1. Insert Much-Less-Than --------------------------------------------------------------------

export function insertMuchLessEdits(src, selA, selB) {
  const [a, b] = bounds(selA, selB);
  src = String(src || '');
  const core = '\\ll';
  const r = insertCore(src, a, b, core, core.length, 0, false);
  return { ...r, sel: { a: r.sel.a, b: r.sel.a } };
}

// ---- 2. Cycle Much Less / Much Greater at Caret --------------------------------------------------

export function cycleMuchCmpEdits(src, selA, selB) {
  src = String(src || '');
  const [a, b] = bounds(selA, selB);
  const masked = maskedOf(src);
  const hits = findMuchCmp(masked).filter(inside(a, b)).sort((x, y) => (x.e - x.s) - (y.e - y.s));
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

// ---- 3. Audit Much Less & Much Greater Notation (read-only) --------------------------------------

export function auditMuchCmp(src) {
  src = String(src || '');
  const masked = maskedOf(src);
  const bStart = bodyStartOf(src, masked);
  const rows = [];
  const counts = { ascii: 0, unicode: 0, spelled: 0 };
  const uniFix = { '≪': '\\ll', '≫': '\\gg', '⋘': '\\lll', '⋙': '\\ggg' };
  for (const r of topRegions(masked, bStart)) {
    const seg = masked.slice(r.s, r.e);
    // "<<" / ">>" between operands; "<<<" / ">>>" and the arrow "<<" of a shift are left alone when
    // they are part of a longer run.
    const reB = /(?<![<>])(<<|>>)(?![<>])/g;
    for (let m; (m = reB.exec(seg));) {
      counts.ascii++;
      rows.push(row(src, r.s + m.index, 'ASCII "' + m[1] + '" in math', 'Write the relation as ' + (m[1] === '<<' ? '\\ll' : '\\gg')));
    }
    const reU = /[≪≫⋘⋙]/g;
    for (let m; (m = reU.exec(seg));) {
      counts.unicode++;
      rows.push(row(src, r.s + m.index, 'Unicode "' + m[0] + '" in math', 'Write the relation as ' + uniFix[m[0]]));
    }
    const reS = /(?<![\\A-Za-z])(much less|much greater|much smaller|much larger)(?![A-Za-z])/g;
    for (let m; (m = reS.exec(seg));) {
      counts.spelled++;
      const fix = (m[1] === 'much less' || m[1] === 'much smaller') ? '\\ll' : '\\gg';
      rows.push(row(src, r.s + m.index, 'Spelled-out "' + m[1] + '" in math', 'Write the relation as ' + fix));
    }
  }
  rows.sort((x, y) => x.pos - y.pos);
  return { ...counts, issues: rows.length, rows };
}

export function openMuchCmpAudit(app, f) {
  if (!app || !app.files || !app.files.size) { if (app && app.toast) app.toast('Open a document first.'); return false; }
  if (!f || !app.files.has(f)) f = app.main;
  const src = app.src(f);
  if (typeof src !== 'string') return false;
  const r = auditMuchCmp(src);
  if (!r.issues) { if (app.toast) app.toast('Much less and much greater notation looks clean in ' + f + '.'); return true; }
  const summary = 'Much less & much greater notation: ' + r.ascii + ' ASCII "<<" / ">>" \u00b7 ' + r.unicode + ' Unicode symbol' + (r.unicode === 1 ? '' : 's') + ' \u00b7 ' + r.spelled + ' spelled-out';
  return openAuditPop(app, f, 'pop-muchcmp83-audit', 'Audit Much Less & Much Greater Notation', summary, r.rows.map((it) => ({ ...it, f })), 'No much less or much greater notation issues found.');
}
