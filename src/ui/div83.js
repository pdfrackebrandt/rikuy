// Power-user UI/UX wave 83: Division Sign Notation Ergonomics (Tell Me only).
//   - Insert Division Sign (\div, in $...$ outside math)
//   - Cycle Division Sign Style at Caret (\div -> \boldsymbol{\div} -> \mathbf{\div} -> \div); the bold
//     styles add \usepackage{amsmath} when neither amsmath nor bm is loaded, in the same Undo step.
//     A \div inside \boldsymbol / \bm / \mathbf counts as one bold division sign.
//   - Audit Division Sign Notation (read-only): pasted Unicode ÷, and spelled-out "divided by" /
//     "division sign" in math. A plain "/" is left alone (it is the usual way to write a quotient).
import { openAuditPop } from './proseergo.js';
import { maskedOf, topRegions, bounds, inside, insertCore, row, bodyStartOf, amsEdit } from './notate71.js';

const DV_RE = /\\(boldsymbol|bm|mathbf)\s*\{\s*\\div\s*\}|\\div(?![A-Za-z])/g;
const RING = ['plain', 'bs', 'bf'];
const TEXT = { plain: '\\div', bs: '\\boldsymbol{\\div}', bf: '\\mathbf{\\div}' };

export function findDiv(masked) {
  const out = [];
  DV_RE.lastIndex = 0;
  for (let m; (m = DV_RE.exec(masked));) {
    const kind = !m[1] ? 'plain' : (m[1] === 'mathbf' ? 'bf' : 'bs');
    out.push({ s: m.index, e: m.index + m[0].length, kind, text: m[0] });
  }
  return out;
}

// An \usepackage{amsmath} edit when the preamble loads neither amsmath (nor mathtools) nor bm.
function boldEdit(src) {
  if (/\\(?:usepackage|RequirePackage)\s*(?:\[[^\]]*\])?\s*\{[^}]*\bbm\b/.test(maskedOf(src))) return null;
  return amsEdit(src);
}

// ---- 1. Insert Division Sign ---------------------------------------------------------------------

export function insertDivEdits(src, selA, selB) {
  const [a, b] = bounds(selA, selB);
  src = String(src || '');
  const core = '\\div';
  const r = insertCore(src, a, b, core, core.length, 0, false);
  return { ...r, sel: { a: r.sel.a, b: r.sel.a } };
}

// ---- 2. Cycle Division Sign Style at Caret -------------------------------------------------------

export function cycleDivEdits(src, selA, selB) {
  src = String(src || '');
  const [a, b] = bounds(selA, selB);
  const masked = maskedOf(src);
  const hits = findDiv(masked).filter(inside(a, b)).sort((x, y) => (x.e - x.s) - (y.e - y.s));
  if (!hits.length) return { error: 'none' };
  const hit = hits[0];
  const nk = RING[(RING.indexOf(hit.kind) + 1) % RING.length];
  const t = TEXT[nk];
  const edits = [{ s: hit.s, e: hit.e, t }];
  let shift = 0, pk = null;
  if (nk === 'bs') pk = boldEdit(src);
  if (pk) {
    edits.push({ s: pk.s, e: pk.e, t: pk.t });
    if (pk.s <= hit.s) shift = pk.t.length;
  }
  return { ok: true, from: hit.text, to: t, edits, pos: hit.s + shift + t.length, addedAms: !!pk };
}

// ---- 3. Audit Division Sign Notation (read-only) -------------------------------------------------

export function auditDiv(src) {
  src = String(src || '');
  const masked = maskedOf(src);
  const bStart = bodyStartOf(src, masked);
  const rows = [];
  const counts = { unicode: 0, spelled: 0 };
  for (const r of topRegions(masked, bStart)) {
    const seg = masked.slice(r.s, r.e);
    const reU = /÷/g;
    for (let m; (m = reU.exec(seg));) {
      counts.unicode++;
      rows.push(row(src, r.s + m.index, 'Unicode "÷" in math', 'Write the division sign as \\div'));
    }
    const reS = /(?<![\\A-Za-z])(divided by|division sign)(?![A-Za-z])/g;
    for (let m; (m = reS.exec(seg));) {
      counts.spelled++;
      rows.push(row(src, r.s + m.index, 'Spelled-out "' + m[1] + '" in math', 'Write the division sign as \\div, or set the words upright with \\text{' + m[1] + '}'));
    }
  }
  rows.sort((x, y) => x.pos - y.pos);
  return { ...counts, issues: rows.length, rows };
}

export function openDivAudit(app, f) {
  if (!app || !app.files || !app.files.size) { if (app && app.toast) app.toast('Open a document first.'); return false; }
  if (!f || !app.files.has(f)) f = app.main;
  const src = app.src(f);
  if (typeof src !== 'string') return false;
  const r = auditDiv(src);
  if (!r.issues) { if (app.toast) app.toast('Division sign notation looks clean in ' + f + '.'); return true; }
  const summary = 'Division sign notation: ' + r.unicode + ' Unicode symbol' + (r.unicode === 1 ? '' : 's') + ' \u00b7 ' + r.spelled + ' spelled-out';
  return openAuditPop(app, f, 'pop-div83-audit', 'Audit Division Sign Notation', summary, r.rows.map((it) => ({ ...it, f })), 'No division sign notation issues found.');
}
