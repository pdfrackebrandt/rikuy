// Power-user UI/UX wave 95: Curly Equivalence & Similar Precedence Relation Notation Ergonomics (Tell Me only).
//   - Insert Curly Equivalence Precedence (\curlyeqprec, in $...$ outside math); adds \usepackage{amssymb}
//     when the preamble lacks it, in the same Undo step.
//   - Cycle Curly Precedence Relation at Caret (\curlyeqprec -> \curlyeqsucc -> \precsim -> \succsim ->
//     \curlyeqprec); adds
//     \usepackage{amssymb} when the preamble lacks it, in the same Undo step.
//     \prec / \preceq / \succ / \succeq (wave 78), \lesssim / \gtrsim (wave 94) and \sim /
//     \approx (wave 74) are left alone.
import { openAuditPop } from './proseergo.js';
import { maskedOf, topRegions, bounds, inside, insertCore, row, bodyStartOf } from './notate71.js';
import { missingPackages, preambleEndOf } from './tikzergo.js';
import { addPackagesEdit } from './econpower.js';

const SYM_RE = /\\(curlyeqprec|curlyeqsucc|precsim|succsim)(?![A-Za-z])/g;
const RING = ['curlyeqprec', 'curlyeqsucc', 'precsim', 'succsim'];
const AMS_NEEDED = new Set(['curlyeqprec', 'curlyeqsucc', 'precsim', 'succsim']);

// An \usepackage{amssymb} edit when the preamble lacks amssymb (and does not load a package
// that already provides the curly precedence relations).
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

// ---- 1. Insert ------------------------------------------------------------------

export function insertCurlyeqprecEdits(src, selA, selB) {
  const [a, b] = bounds(selA, selB);
  src = String(src || '');
  const core = '\\curlyeqprec';
  const r = insertCore(src, a, b, core, core.length, 0, false);
  const edits = [...r.edits];
  const pk = amssymbEdit(src);
  let shift = 0;
  if (pk) { edits.push({ s: pk.s, e: pk.e, t: pk.t }); if (pk.s <= a) shift = pk.t.length; }
  return { ...r, edits, sel: { a: r.sel.a + shift, b: r.sel.a + shift }, addedAmssymb: !!pk };
}

// ---- 2. Cycle at Caret ---------------------------------------------------------------

export function cycleCurlyprecEdits(src, selA, selB) {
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

// ---- 3. Audit curly precedence relations notation (read-only) ---------------------------------------------------

export function auditCurlyprec(src) {
  src = String(src || '');
  const masked = maskedOf(src);
  const bStart = bodyStartOf(src, masked);
  const rows = [];
  const counts = { unicode: 0, spelled: 0 };
  const uniFix = { '\u22DE': '\\curlyeqprec', '\u22DF': '\\curlyeqsucc', '\u227E': '\\precsim', '\u227F': '\\succsim' };
  for (const r of topRegions(masked, bStart)) {
    const seg = masked.slice(r.s, r.e);
    const reU = /[\u22DE\u22DF\u227E\u227F]/g;
    for (let m; (m = reU.exec(seg));) {
      counts.unicode++;
      rows.push(row(src, r.s + m.index, 'Unicode "' + m[0] + '" in math', 'Write the symbol as ' + uniFix[m[0]]));
    }
    const reS = /(?<![\\A-Za-z])(curly precedence|prec similar|succ similar|curlyeqsucc|curlyeqprec|precsim|succsim)(?![A-Za-z])/g;
    for (let m; (m = reS.exec(seg));) {
      counts.spelled++;
      const w = m[1];
      rows.push(row(src, r.s + m.index, 'Spelled-out "' + w + '" in math', 'Write the symbol as ' + ({ 'succ similar': '\\succsim', 'curlyeqsucc': '\\curlyeqsucc', 'precsim': '\\precsim', 'succsim': '\\succsim' }[w] || '\\curlyeqprec')));
    }
  }
  rows.sort((x, y) => x.pos - y.pos);
  return { ...counts, issues: rows.length, rows };
}

export function openCurlyprecAudit(app, f) {
  if (!app || !app.files || !app.files.size) { if (app && app.toast) app.toast('Open a document first.'); return false; }
  if (!f || !app.files.has(f)) f = app.main;
  const src = app.src(f);
  if (typeof src !== 'string') return false;
  const r = auditCurlyprec(src);
  if (!r.issues) { if (app && app.toast) app.toast('Curly precedence relation notation looks clean in ' + f + '.'); return true; }
  const summary = 'Curly precedence relation notation: ' + r.unicode + ' Unicode symbol' + (r.unicode === 1 ? '' : 's') + ' \u00b7 ' + r.spelled + ' spelled-out';
  return openAuditPop(app, f, 'pop-curlyprec95-audit', 'Audit Curly Precedence Relation Notation', summary, r.rows.map((it) => ({ ...it, f })), 'No curly precedence relation notation issues found.');
}
