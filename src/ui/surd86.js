// Power-user UI/UX wave 86: Surd (Radical Sign) Symbol Notation Ergonomics (Tell Me only).
//   - Insert Surd (\surd, in $...$ outside math)
//   - Cycle Surd Style at Caret (\surd <-> \boldsymbol{\surd}); a \surd inside \boldsymbol / \bm /
//     \mathbf is cycled back to plain \surd. Adds \usepackage{amsmath} when neither amsmath nor bm is
//     loaded, in the same Undo step. \sqrt (wave 70 root notation) is never touched.
//   - Audit Surd Notation (read-only): pasted Unicode √ that is not followed by a radicand
//     (a letter, digit, "(" or "{"), spelled-out "surd", and \textsurd inside math.
import { openAuditPop } from './proseergo.js';
import { maskedOf, topRegions, bounds, inside, insertCore, row, bodyStartOf, amsEdit } from './notate71.js';

const SYM_RE = /\\surd(?![A-Za-z])/g;
const BOLD_OPEN = /\\(boldsymbol|bm|mathbf)\s*\{\s*$/;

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

// ---- 1. Insert Surd ------------------------------------------------------------------------------

export function insertSurdEdits(src, selA, selB) {
  const [a, b] = bounds(selA, selB);
  src = String(src || '');
  const core = '\\surd';
  const r = insertCore(src, a, b, core, core.length, 0, false);
  return { ...r, sel: { a: r.sel.a, b: r.sel.a } };
}

// ---- 2. Cycle Surd Style at Caret ----------------------------------------------------------------

export function cycleSurdEdits(src, selA, selB) {
  src = String(src || '');
  const [a, b] = bounds(selA, selB);
  const masked = maskedOf(src);
  const inSel = (x) => inside(a, b)(x) || (x.bold && inside(a, b)(x.bold));
  const hits = findSymbols(masked).filter(inSel);
  if (!hits.length) return { error: 'none' };
  const hit = hits[0];
  if (hit.bold) {
    const t = '\\surd';
    return { ok: true, from: '\\' + hit.bold.cmd + '{\\surd}', to: t, edits: [{ s: hit.bold.s, e: hit.bold.e, t }], pos: hit.bold.s + t.length };
  }
  const t = '\\boldsymbol{\\surd}';
  const edits = [{ s: hit.s, e: hit.e, t }];
  let shift = 0, pk = null;
  if (!/\\(?:usepackage|RequirePackage)\s*(?:\[[^\]]*\])?\s*\{[^}]*\bbm\b/.test(masked)) pk = amsEdit(src);
  if (pk) {
    edits.push({ s: pk.s, e: pk.e, t: pk.t });
    if (pk.s <= hit.s) shift = pk.t.length;
  }
  return { ok: true, from: '\\surd', to: t, edits, pos: hit.s + shift + t.length, addedAms: !!pk };
}

// ---- 3. Audit Surd Notation (read-only) ----------------------------------------------------------

export function auditSurd(src) {
  src = String(src || '');
  const masked = maskedOf(src);
  const bStart = bodyStartOf(src, masked);
  const rows = [];
  const counts = { unicode: 0, spelled: 0, textcmd: 0 };
  for (const r of topRegions(masked, bStart)) {
    const seg = masked.slice(r.s, r.e);
    // A bare √ with no radicand after it is the radical sign itself; "√x" / "√(x)" is a square
    // root and is left to the radical notation.
    const reU = /\u221a(?!\s*[A-Za-z0-9({\\])/g;
    for (let m; (m = reU.exec(seg));) {
      counts.unicode++;
      rows.push(row(src, r.s + m.index, 'Unicode "\u221a" in math', 'Write the radical sign as \\surd'));
    }
    const reS = /(?<![\\A-Za-z])surd(?![A-Za-z])/g;
    for (let m; (m = reS.exec(seg));) {
      counts.spelled++;
      rows.push(row(src, r.s + m.index, 'Spelled-out "surd" in math', 'Write the symbol as \\surd'));
    }
    const reT = /\\textsurd(?![A-Za-z])/g;
    for (let m; (m = reT.exec(seg));) {
      counts.textcmd++;
      rows.push(row(src, r.s + m.index, '\\textsurd in math', 'Write the radical sign as \\surd'));
    }
  }
  rows.sort((x, y) => x.pos - y.pos);
  return { ...counts, issues: rows.length, rows };
}

export function openSurdAudit(app, f) {
  if (!app || !app.files || !app.files.size) { if (app && app.toast) app.toast('Open a document first.'); return false; }
  if (!f || !app.files.has(f)) f = app.main;
  const src = app.src(f);
  if (typeof src !== 'string') return false;
  const r = auditSurd(src);
  if (!r.issues) { if (app.toast) app.toast('Surd symbol notation looks clean in ' + f + '.'); return true; }
  const summary = 'Surd notation: ' + r.unicode + ' Unicode symbol' + (r.unicode === 1 ? '' : 's') + ' \u00b7 ' + r.textcmd + ' \\textsurd \u00b7 ' + r.spelled + ' spelled-out';
  return openAuditPop(app, f, 'pop-surd86-audit', 'Audit Surd Notation', summary, r.rows.map((it) => ({ ...it, f })), 'No surd symbol notation issues found.');
}
