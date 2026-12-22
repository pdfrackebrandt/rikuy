// Power-user UI/UX wave 58 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. Matrix, Vector & Linear-Algebra Ergonomics (src/ui/matrix58.js):
//    - Insert 2x2 bmatrix Scaffold [id: insert-bmatrix-scaffold]
//    - Cycle Matrix Bracket Delimiters (bmatrix / pmatrix / vmatrix) [id: cycle-matrix-bracket-delimiters]
//    - Transpose Matrix Rows and Columns at Caret [id: transpose-enclosing-matrix-rows-cols]
// 2. SI Units, Numbers & Ranges Hygiene (src/ui/units58.js):
//    - Wrap Number or Quantity in siunitx (\num / \qty) [id: wrap-number-in-siunitx-num]
//    - Escape Bare Percent Signs After Digits (\%) [id: convert-bare-percents-to-escaped]
//    - Audit Numbers, Units, Percents & Numeric Ranges [id: audit-numbers-units-and-ranges]
// 3. TikZ & PGFPlots Diagram & Plot Ergonomics (src/ui/tikzergo58.js):
//    - Insert TikZ Diagram Figure Scaffold [id: insert-tikzpicture-diagram-scaffold]
//    - Insert PGFPlots Line-Plot Axis Scaffold [id: insert-pgfplots-line-plot-scaffold]
//    - Audit TikZ & PGFPlots Syntax, Preamble & Captions [id: audit-tikz-pgfplots-syntax-and-preamble]
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import {
  insertBmatrixScaffoldEdits,
  cycleMatrixBracketEdits,
  transposeEnclosingMatrixEdits,
} from '../ui/matrix58.js';
import {
  wrapNumberInSiunitxEdits,
  convertBarePercentsEdits,
  openNumbersUnitsRangesAudit,
} from '../ui/units58.js';
import {
  insertTikzDiagramScaffoldEdits,
  insertPgfplotsAxisScaffoldEdits,
  openTikzPgfplotsAudit,
} from '../ui/tikzergo58.js';

const hasFiles = (app) => !!(app && app.files && app.files.size);
const OPEN_FIRST = 'Open a document first.';
function toast(app, msg) { if (app && app.toast) app.toast(msg); }

function adjustPos(pos, edits) {
  let delta = 0;
  for (const ed of edits) {
    if (ed.e <= pos) delta += ed.t.length - (ed.e - ed.s);
    else if (ed.s < pos && pos < ed.e) return ed.s + delta + ed.t.length;
  }
  return Math.max(0, pos + delta);
}

function commitEdits(app, cur, edits, kind, explicit, sel) {
  const f = cur ? cur.f : (app.cur || app.main);
  const list = edits.filter((e) => e && !(e.s === e.e && !e.t)).map((e) => ({ f: e.f || f, s: e.s, e: e.e, t: e.t }));
  if (!list.length) return false;
  list.sort((x, y) => (x.f === y.f ? x.s - y.s : String(x.f).localeCompare(String(y.f))));
  const sameFile = list.filter((e) => e.f === f);
  const pos = explicit != null ? explicit : (cur ? adjustPos(cur.a, sameFile) : null);
  let next = null;
  if (cur && !cur.fromSource) {
    if (sel) next = { f, selA: sel.a, selB: sel.b };
    else if (pos != null) next = { f, p: pos, bias: -1 };
  }
  app.closeGroup();
  app.commit(list, next, kind);
  app.closeGroup();
  if (cur && cur.fromSource && app.cm) {
    const doc = app.cm.getDoc();
    const n = doc.getValue().length;
    if (sel) doc.setSelection(doc.posFromIndex(Math.min(sel.a, n)), doc.posFromIndex(Math.min(sel.b, n)));
    else if (pos != null) doc.setCursor(doc.posFromIndex(Math.min(pos, n)));
    app.cm.focus();
  }
  return true;
}

function ctxOf(app, at) {
  const cur = activeCursor(app, at);
  if (!cur) return null;
  const src = app.src(cur.f);
  if (typeof src !== 'string') return null;
  return { f: cur.f, cur, src };
}

// ---- 1. Matrix, Vector & Linear-Algebra Ergonomics ----------------------------------------------

function runInsertBmatrix(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertBmatrixScaffoldEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  commitEdits(app, ctx.cur, res.edits, 'insert-bmatrix-scaffold', null, res.sel || null);
  toast(app, res.inMath ? 'Inserted 2x2 bmatrix scaffold.' : 'Inserted 2x2 bmatrix scaffold in display math.');
  return true;
}

function runCycleMatrixBrackets(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleMatrixBracketEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'The caret is not inside a matrix environment.'); return false; }
  commitEdits(app, ctx.cur, res.edits, 'cycle-matrix-bracket-delimiters');
  toast(app, 'Cycled matrix brackets: ' + res.from + ' -> ' + res.to + '.');
  return true;
}

function runTransposeMatrix(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = transposeEnclosingMatrixEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error === 'nomatrix') { toast(app, 'The caret is not inside a matrix environment.'); return false; }
  if (res.error === 'empty') { toast(app, 'The enclosing matrix is empty.'); return false; }
  if (res.unchanged) { toast(app, 'Matrix is already symmetric (' + res.oldRows + 'x' + res.oldCols + ').'); return true; }
  commitEdits(app, ctx.cur, res.edits, 'transpose-enclosing-matrix-rows-cols', res.caret);
  toast(app, 'Transposed ' + res.env + ' (' + res.oldRows + 'x' + res.oldCols + ' -> ' + res.newRows + 'x' + res.newCols + ').');
  return true;
}

// ---- 2. SI Units, Numbers & Ranges Hygiene ------------------------------------------------------

function runWrapSiunitxNum(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = wrapNumberInSiunitxEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error === 'already') { toast(app, 'Number is already wrapped in a siunitx macro.'); return false; }
  if (res.error) { toast(app, 'No number or quantity found at the caret or selection.'); return false; }
  commitEdits(app, ctx.cur, res.edits, 'wrap-number-in-siunitx-num', res.caret);
  toast(app, res.kind === 'qty' ? 'Wrapped quantity in \\qty{' + res.num + '}{' + res.unit + '}.' : 'Wrapped number in \\num{' + res.num + '}.');
  return true;
}

function runEscapeBarePercents(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = convertBarePercentsEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!res.count) {
    toast(app, 'No bare percent signs after digits found in ' + (res.scope === 'selection' ? 'the selection.' : 'the document body.'));
    return true;
  }
  commitEdits(app, ctx.cur, res.edits, 'convert-bare-percents-to-escaped');
  toast(app, 'Escaped ' + res.count + ' bare percent sign' + (res.count === 1 ? '' : 's') + ' as \\%.');
  return true;
}

function runAuditNumbersUnitsRanges(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx && !hasFiles(app)) { toast(app, OPEN_FIRST); return false; }
  return openNumbersUnitsRangesAudit(app, ctx ? ctx.f : null);
}

// ---- 3. TikZ & PGFPlots Diagram & Plot Ergonomics -----------------------------------------------

function runInsertTikzDiagram(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertTikzDiagramScaffoldEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  commitEdits(app, ctx.cur, res.edits, 'insert-tikzpicture-diagram-scaffold', null, res.sel || null);
  toast(app, 'Inserted TikZ figure scaffold (' + res.label + ').');
  return true;
}

function runInsertPgfplotsAxis(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertPgfplotsAxisScaffoldEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  commitEdits(app, ctx.cur, res.edits, 'insert-pgfplots-line-plot-scaffold', res.caret);
  toast(app, 'Inserted PGFPlots line-plot axis scaffold.');
  return true;
}

function runAuditTikzPgfplots(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx && !hasFiles(app)) { toast(app, OPEN_FIRST); return false; }
  return openTikzPgfplotsAudit(app, ctx ? ctx.f : null);
}

// ---- Command Registry (Tell Me only; zero keyboard chords, zero default chrome) -----------------

register([
  {
    id: 'insert-bmatrix-scaffold',
    name: 'Insert 2x2 bmatrix Scaffold',
    title: 'Insert a 2x2 \\begin{bmatrix}...\\end{bmatrix} scaffold at the caret, wrapping in \\[ ... \\] when outside math mode',
    synonyms: ['bmatrix scaffold', '2x2 matrix scaffold', 'Insert square bracket matrix'],
    when: hasFiles,
    run: (app, _args, at) => runInsertBmatrix(app, at),
  },
  {
    id: 'cycle-matrix-bracket-delimiters',
    name: 'Cycle Matrix Bracket Delimiters (bmatrix / pmatrix / vmatrix)',
    title: 'Cycle the enclosing matrix environment at the caret through bmatrix, pmatrix, vmatrix, Bmatrix, Vmatrix, and matrix',
    synonyms: ['Cycle matrix brackets', 'Switch matrix delimiter style', 'bmatrix to pmatrix'],
    when: hasFiles,
    run: (app, _args, at) => runCycleMatrixBrackets(app, at),
  },
  {
    id: 'transpose-enclosing-matrix-rows-cols',
    name: 'Transpose Matrix Rows and Columns at Caret',
    title: 'Transpose rows and columns of the enclosing matrix, pmatrix, bmatrix, vmatrix, Bmatrix, Vmatrix, or smallmatrix at the caret',
    synonyms: ['Matrix transpose at caret', 'Flip matrix rows and columns', 'Swap matrix dimensions'],
    when: hasFiles,
    run: (app, _args, at) => runTransposeMatrix(app, at),
  },
  {
    id: 'wrap-number-in-siunitx-num',
    name: 'Wrap Number or Quantity in siunitx (\\num / \\qty)',
    title: 'Wrap the number at the caret or selection in \\num{...}, or wrap a number with unit (e.g. 50 kg, 12.5 %) in \\qty{...}{...}',
    synonyms: ['siunitx num wrapper', 'Wrap quantity in qty', 'Format number with siunitx'],
    when: hasFiles,
    run: (app, _args, at) => runWrapSiunitxNum(app, at),
  },
  {
    id: 'convert-bare-percents-to-escaped',
    name: 'Escape Bare Percent Signs After Digits (\\%)',
    title: 'Escape unescaped % immediately following digits (e.g. 12.5% -> 12.5\\%) in the selection or document body without touching comments or verbatim',
    synonyms: ['Escape bare percents', 'Fix unescaped percent signs', 'Convert % to \\%'],
    when: hasFiles,
    run: (app, _args, at) => runEscapeBarePercents(app, at),
  },
  {
    id: 'audit-numbers-units-and-ranges',
    name: 'Audit Numbers, Units, Percents & Numeric Ranges',
    title: 'Read-only audit of hyphenated numeric ranges (e.g. 10-20), unescaped digit-attached %, and siunitx macros used without \\usepackage{siunitx}, with Jump buttons',
    synonyms: ['Check numeric ranges', 'Audit bare percents', 'siunitx usage audit'],
    when: hasFiles,
    run: (app, _args, at) => runAuditNumbersUnitsRanges(app, at),
  },
  {
    id: 'insert-tikzpicture-diagram-scaffold',
    name: 'Insert TikZ Diagram Figure Scaffold',
    title: 'Insert a figure + tikzpicture diagram scaffold with two connected nodes, caption, and uniquified \\label{fig:diagram}',
    synonyms: ['TikZ figure scaffold', 'Insert tikzpicture node diagram', 'New TikZ diagram'],
    when: hasFiles,
    run: (app, _args, at) => runInsertTikzDiagram(app, at),
  },
  {
    id: 'insert-pgfplots-line-plot-scaffold',
    name: 'Insert PGFPlots Line-Plot Axis Scaffold',
    title: 'Insert a tikzpicture + pgfplots axis line-plot scaffold with grid, labels, sample coordinates, and legend',
    synonyms: ['PGFPlots line plot', 'Insert axis plot scaffold', 'TikZ pgfplots graph'],
    when: hasFiles,
    run: (app, _args, at) => runInsertPgfplotsAxis(app, at),
  },
  {
    id: 'audit-tikz-pgfplots-syntax-and-preamble',
    name: 'Audit TikZ & PGFPlots Syntax, Preamble & Captions',
    title: 'Read-only audit of tikzpicture and axis blocks for missing tikz/pgfplots/compat preamble setup, missing trailing semicolons, and uncaptioned diagrams, with Jump buttons',
    synonyms: ['Check TikZ semicolons', 'PGFPlots preamble audit', 'Audit tikzpicture captions'],
    when: hasFiles,
    run: (app, _args, at) => runAuditTikzPgfplots(app, at),
  },
]);
