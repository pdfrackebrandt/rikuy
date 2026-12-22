// Power-user UI/UX wave 81: Nabla (Gradient / Del) Notation Ergonomics (Tell Me only).
//   - Insert Nabla (\nabla, in $...$ outside math)
//   - Cycle Nabla Style at Caret (\nabla <-> \boldsymbol{\nabla}); a \nabla inside \boldsymbol / \bm /
//     \mathbf is cycled back to plain \nabla. Adds \usepackage{amsmath} when neither amsmath nor bm is loaded, in the same Undo step.
//   - Audit Nabla Notation (read-only): the spelled-out word "grad" used as a gradient in math, pasted
//     Unicode ∇, and spelled-out "nabla" in math.
import { openAuditPop } from './proseergo.js';
import { maskedOf, topRegions, bounds, inside, insertCore, row, bodyStartOf, amsEdit } from './notate71.js';

const NB_RE = /\\nabla(?![A-Za-z])/g;
const BOLD_OPEN = /\\(boldsymbol|bm|mathbf)\s*\{\s*$/;
// All \nabla in masked: [{ s, e, bold: { s, e, cmd } | null }] (bold = the enclosing \boldsymbol{...} span)
export function findNabla(masked) {
  const out = [];
  NB_RE.lastIndex = 0;
  for (let m; (m = NB_RE.exec(masked));) {
    const s = m.index, e = s + m[0].length;
    let bold = null;
    const pre = BOLD_OPEN.exec(masked.slice(Math.max(0, s - 40), s));
    if (pre) {
      const close = /^\s*\}/.exec(masked.slice(e, e + 20));
      if (close) {
        const bs = s - pre[0].length;
        bold = { s: bs, e: e + close[0].length, cmd: pre[1] };
      }
    }
    out.push({ s, e, bold });
  }
  return out;
}

// ---- 1. Insert Nabla -----------------------------------------------------------------------------

export function insertNablaEdits(src, selA, selB) {
  const [a, b] = bounds(selA, selB);
  src = String(src || '');
  const core = '\\nabla';
  const r = insertCore(src, a, b, core, core.length, 0, false);
  return { ...r, sel: { a: r.sel.a, b: r.sel.a } };
}

// ---- 2. Cycle Nabla Style at Caret ---------------------------------------------------------------

export function cycleNablaEdits(src, selA, selB) {
  src = String(src || '');
  const [a, b] = bounds(selA, selB);
  const masked = maskedOf(src);
  const inSel = (x) => inside(a, b)(x) || (x.bold && inside(a, b)(x.bold));
  const hits = findNabla(masked).filter(inSel);
  if (!hits.length) return { error: 'none' };
  const hit = hits[0];
  if (hit.bold) {
    const t = '\\nabla';
    return { ok: true, from: '\\' + hit.bold.cmd + '{\\nabla}', to: t, edits: [{ s: hit.bold.s, e: hit.bold.e, t }], pos: hit.bold.s + t.length };
  }
  const t = '\\boldsymbol{\\nabla}';
  const edits = [{ s: hit.s, e: hit.e, t }];
  // \boldsymbol needs amsmath (or bm); add \usepackage{amsmath} in the same Undo step when missing.
  let shift = 0, pk = null;
  if (!/\\(?:usepackage|RequirePackage)\s*(?:\[[^\]]*\])?\s*\{[^}]*\bbm\b/.test(masked)) pk = amsEdit(src);
  if (pk) {
    edits.push({ s: pk.s, e: pk.e, t: pk.t });
    if (pk.s <= hit.s) shift = pk.t.length;
  }
  return { ok: true, from: '\\nabla', to: t, edits, pos: hit.s + shift + t.length, addedAms: !!pk };
}

// ---- 3. Audit Nabla Notation (read-only) ---------------------------------------------------------

export function auditNabla(src) {
  src = String(src || '');
  const masked = maskedOf(src);
  const bStart = bodyStartOf(src, masked);
  const rows = [];
  const counts = { ascii: 0, unicode: 0, spelled: 0 };
  for (const r of topRegions(masked, bStart)) {
    const seg = masked.slice(r.s, r.e);
    // A bare italic "grad" standing before an operand ("grad f", "grad u") is the gradient written
    // out; \operatorname{grad}, \mathrm{grad} and words such as "gradient" are left alone.
    const reA = /(?<![\\A-Za-z{])grad(?![A-Za-z])/g;
    for (let m; (m = reA.exec(seg));) {
      counts.ascii++;
      rows.push(row(src, r.s + m.index, 'Spelled-out italic "grad" used as a gradient in math', 'Write the gradient as \\nabla, or set the operator upright as \\operatorname{grad}'));
    }
    const reU = /∇/g;
    for (let m; (m = reU.exec(seg));) {
      counts.unicode++;
      rows.push(row(src, r.s + m.index, 'Unicode "∇" in math', 'Write the gradient as \\nabla'));
    }
    const reS = /(?<![\\A-Za-z])nabla(?![A-Za-z])/g;
    for (let m; (m = reS.exec(seg));) {
      counts.spelled++;
      rows.push(row(src, r.s + m.index, 'Spelled-out "nabla" in math', 'Write the gradient as \\nabla'));
    }
  }
  rows.sort((x, y) => x.pos - y.pos);
  return { ...counts, issues: rows.length, rows };
}

export function openNablaAudit(app, f) {
  if (!app || !app.files || !app.files.size) { if (app && app.toast) app.toast('Open a document first.'); return false; }
  if (!f || !app.files.has(f)) f = app.main;
  const src = app.src(f);
  if (typeof src !== 'string') return false;
  const r = auditNabla(src);
  if (!r.issues) { if (app.toast) app.toast('Nabla notation looks clean in ' + f + '.'); return true; }
  const summary = 'Nabla notation: ' + r.ascii + ' italic "grad" · ' + r.unicode + ' Unicode symbol' + (r.unicode === 1 ? '' : 's') + ' · ' + r.spelled + ' spelled-out';
  return openAuditPop(app, f, 'pop-nabla81-audit', 'Audit Nabla Notation', summary, r.rows.map((it) => ({ ...it, f })), 'No nabla notation issues found.');
}
