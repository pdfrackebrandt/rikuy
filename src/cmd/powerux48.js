// Power-user UI/UX wave 48 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. Matrices & Linear Algebra (src/ui/matrixlinalg.js):
//    - Insert Matrix Scaffold (3x3 bmatrix or convert selected rows, ensuring amsmath)
//    - Cycle Matrix Bracket Style (bmatrix -> pmatrix -> vmatrix -> Bmatrix -> Vmatrix -> matrix -> smallmatrix)
//    - Transpose Enclosing Matrix
// 2. Numbers, Units & siunitx Formatting (src/ui/numergo.js):
//    - Wrap Selected Numbers in \num{...}
//    - Convert Numeric Columns to siunitx S Columns
//    - Audit Numbers, Percentages & Units Consistency (read-only)
// 3. Glossaries & arXiv / Journal Export Prep (src/ui/exportprep.js):
//    - Insert Glossary Entry Scaffold
//    - Strip LaTeX Comments (Selection or Body)
//    - Audit arXiv & Journal Submission Readiness (read-only)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertMatrixScaffoldEdit, cycleMatrixBracketStyleEdit, transposeEnclosingMatrixEdit } from '../ui/matrixlinalg.js';
import { wrapNumbersInSiunitxEdit, formatTableNumbersSiunitxEdit, openNumbersUnitsAudit } from '../ui/numergo.js';
import { insertGlossaryEntryScaffoldEdit, stripLatexCommentsEdit, openArxivReadinessAudit } from '../ui/exportprep.js';

const hasFiles = (app) => !!(app && app.files && app.files.size);
const OPEN_FIRST = 'Open a document first.';
function toast(app, msg) { if (app && app.toast) app.toast(msg); }
const plural = (n, one, many) => n + ' ' + (n === 1 ? one : many);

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

function mapEdits(app, f, edits) {
  return edits.map((e) => (e.main ? { f: app.main, s: e.s, e: e.e, t: e.t } : { f, s: e.s, e: e.e, t: e.t }));
}

// ---- 1. Matrices & Linear Algebra -------------------------------------------------------------

function runInsertMatrixScaffold(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const mainSrc = app.src(app.main);
  const res = insertMatrixScaffoldEdit(ctx.src, ctx.cur.a, ctx.cur.b, typeof mainSrc === 'string' ? mainSrc : ctx.src);
  commitEdits(app, ctx.cur, mapEdits(app, ctx.f, res.edits), 'insert-matrix-scaffold');
  toast(app, (res.converted ? 'Converted selection into ' : 'Inserted ')
    + res.rows + '\u00d7' + res.cols + ' bmatrix'
    + (res.addedPkg ? ' (added amsmath).' : '.'));
  return true;
}

function runCycleMatrixBracketStyle(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleMatrixBracketStyleEdit(ctx.src, ctx.cur.a);
  if (res.error) { toast(app, 'Place the caret inside a LaTeX matrix environment first.'); return false; }
  commitEdits(app, ctx.cur, mapEdits(app, ctx.f, res.edits), 'cycle-matrix-bracket-style');
  toast(app, 'Cycled matrix brackets: ' + res.from + ' \u2192 ' + res.to + '.');
  return true;
}

function runTransposeEnclosingMatrix(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = transposeEnclosingMatrixEdit(ctx.src, ctx.cur.a);
  if (res.error === 'not-in-matrix') { toast(app, 'Place the caret inside a LaTeX matrix environment first.'); return false; }
  if (res.error === 'empty-matrix') { toast(app, 'The enclosing ' + res.env + ' has no cells to transpose.'); return false; }
  commitEdits(app, ctx.cur, mapEdits(app, ctx.f, res.edits), 'transpose-enclosing-matrix');
  toast(app, 'Transposed ' + res.env + ' (' + res.oldRows + '\u00d7' + res.oldCols + ' \u2192 ' + res.oldCols + '\u00d7' + res.oldRows + ').');
  return true;
}

// ---- 2. Numbers, Units & siunitx Formatting ---------------------------------------------------

function runWrapNumbersSiunitx(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const mainSrc = app.src(app.main);
  const res = wrapNumbersInSiunitxEdit(ctx.src, ctx.cur.a, ctx.cur.b, typeof mainSrc === 'string' ? mainSrc : ctx.src);
  if (res.error) {
    toast(app, res.inSel ? 'No unwrapped numeric literals found in the selection.' : 'Place the caret on a number or select text containing numbers.');
    return false;
  }
  commitEdits(app, ctx.cur, mapEdits(app, ctx.f, res.edits), 'wrap-numbers-in-siunitx-num');
  toast(app, 'Wrapped ' + plural(res.count, 'number', 'numbers') + ' in \\num{...}' + (res.addedPkg ? ' (added siunitx).' : '.'));
  return true;
}

function runFormatTableNumbersSiunitx(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const mainSrc = app.src(app.main);
  const res = formatTableNumbersSiunitxEdit(ctx.src, ctx.cur.a, typeof mainSrc === 'string' ? mainSrc : ctx.src);
  if (res.error === 'not-in-tabular') { toast(app, 'Place the caret inside a tabular environment first.'); return false; }
  if (res.error === 'no-numeric-cols') { toast(app, 'No convertible numeric columns found in this tabular environment.'); return false; }
  commitEdits(app, ctx.cur, mapEdits(app, ctx.f, res.edits), 'format-table-numbers-siunitx');
  toast(app, 'Converted ' + plural(res.colsConverted, 'numeric column', 'numeric columns') + ' to siunitx S'
    + (res.headersWrapped ? ', wrapped ' + plural(res.headersWrapped, 'header cell', 'header cells') : '')
    + (res.addedPkg ? ' (added siunitx).' : '.'));
  return true;
}

function runAuditNumbersUnits(app, at) {
  const ctx = ctxOf(app, at);
  return openNumbersUnitsAudit(app, ctx ? ctx.f : null);
}

// ---- 3. Glossaries & arXiv / Journal Export Prep ----------------------------------------------

function runInsertGlossaryEntry(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const mainSrc = app.src(app.main);
  const res = insertGlossaryEntryScaffoldEdit(ctx.src, ctx.cur.a, ctx.cur.b, typeof mainSrc === 'string' ? mainSrc : ctx.src);
  if (res.error === 'no-preamble') { toast(app, 'The main file has no preamble (no \\begin{document}) for \\newglossaryentry.'); return false; }
  commitEdits(app, ctx.cur, mapEdits(app, ctx.f, res.edits), 'insert-glossary-entry-scaffold');
  const notes = [];
  if (res.addedPkg) notes.push('added glossaries');
  if (res.addedMake) notes.push('added \\makeglossaries');
  toast(app, 'Inserted glossary entry “' + res.key + '” and \\gls{' + res.key + '}' + (notes.length ? ' (' + notes.join(', ') + ').' : '.'));
  return true;
}

function runStripLatexComments(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = stripLatexCommentsEdit(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!res.count) { toast(app, 'Already clean — no LaTeX comments to strip' + (res.inSel ? ' in the selection.' : ' in the document body.')); return false; }
  commitEdits(app, ctx.cur, mapEdits(app, ctx.f, res.edits), 'strip-latex-comments-in-selection');
  toast(app, 'Stripped ' + plural(res.count, 'LaTeX comment', 'LaTeX comments') + (res.inSel ? ' in the selection.' : ' in the document body.'));
  return true;
}

function runAuditArxivReadiness(app, at) {
  const ctx = ctxOf(app, at);
  return openArxivReadinessAudit(app, ctx ? ctx.f : null);
}

register([
  {
    id: 'insert-matrix-scaffold',
    name: 'Insert Matrix Scaffold',
    title: 'Insert a 3x3 bmatrix scaffold at the caret or convert selected rows into a bmatrix, loading amsmath if missing',
    synonyms: ['Matrix Scaffold', 'New Matrix', 'Selection to Matrix', 'Insert bmatrix'],
    when: hasFiles,
    run: (app, _args, at) => runInsertMatrixScaffold(app, at),
  },
  {
    id: 'cycle-matrix-bracket-style',
    name: 'Cycle Matrix Bracket Style',
    title: 'Cycle the enclosing matrix environment through bmatrix, pmatrix, vmatrix, Bmatrix, Vmatrix, matrix and smallmatrix',
    synonyms: ['Matrix Bracket Style', 'Switch Matrix Delimiters', 'Rotate Matrix Brackets', 'smallmatrix Cycle'],
    when: hasFiles,
    run: (app, _args, at) => runCycleMatrixBracketStyle(app, at),
  },
  {
    id: 'transpose-enclosing-matrix',
    name: 'Transpose Enclosing Matrix',
    title: 'Swap rows and columns of the enclosing LaTeX matrix environment while keeping indentation and line breaks',
    synonyms: ['Matrix Transpose', 'Swap Matrix Rows Columns', 'Flip Enclosing Matrix'],
    when: hasFiles,
    run: (app, _args, at) => runTransposeEnclosingMatrix(app, at),
  },
  {
    id: 'wrap-numbers-in-siunitx-num',
    name: 'Wrap Selected Numbers in \\num{...}',
    title: 'Wrap numeric literals (decimals, signs, scientific notation) in the selection or at the caret with \\num{...} and load siunitx if missing',
    synonyms: ['Wrap Numbers siunitx', 'Format Numbers with num', 'Scientific Notation num', 'siunitx Number Wrap'],
    when: hasFiles,
    run: (app, _args, at) => runWrapNumbersSiunitx(app, at),
  },
  {
    id: 'format-table-numbers-siunitx',
    name: 'Convert Numeric Columns to siunitx S Columns',
    title: 'Detect numeric columns in the enclosing grid, switch r/c/l specs to S, brace non-numeric headers, and load siunitx if missing',
    synonyms: ['siunitx S Columns', 'Align Decimal Columns', 'Numeric Grid to S Column'],
    when: hasFiles,
    run: (app, _args, at) => runFormatTableNumbersSiunitx(app, at),
  },
  {
    id: 'audit-numbers-and-units-consistency',
    name: 'Audit Numbers, Percentages & Units Consistency',
    title: 'Scan the document body for bare scientific notation, mixed percentage styles, and inconsistent decimal precision across numeric columns (read-only)',
    synonyms: ['Units Consistency Audit', 'Decimal Precision Check', 'Percentage Style Audit', 'siunitx Audit'],
    when: hasFiles,
    run: (app, _args, at) => runAuditNumbersUnits(app, at),
  },
  {
    id: 'insert-glossary-entry-scaffold',
    name: 'Insert Glossary Entry Scaffold',
    title: 'Add a \\newglossaryentry in the preamble, insert \\gls{...} at the caret or selection, and ensure glossaries and \\makeglossaries',
    synonyms: ['New Glossary Entry', 'Add Glossary Term', 'Glossary Scaffold', 'newglossaryentry'],
    when: hasFiles,
    run: (app, _args, at) => runInsertGlossaryEntry(app, at),
  },
  {
    id: 'strip-latex-comments-in-selection',
    name: 'Strip LaTeX Comments (Selection or Body)',
    title: 'Remove % comment lines and trailing inline comments in the selection or document body while preserving \\% and verbatim blocks',
    synonyms: ['Remove Comments Selection', 'Clean LaTeX Comments', 'Strip Inline Comments', 'Decomment TeX'],
    when: hasFiles,
    run: (app, _args, at) => runStripLatexComments(app, at),
  },
  {
    id: 'audit-arxiv-submission-readiness',
    name: 'Audit arXiv & Journal Submission Readiness',
    title: 'Check for draft class option, TODO/FIXME notes, absolute file paths, minted -shell-escape, missing \\pdfoutput=1, and remaining comments (read-only)',
    synonyms: ['arXiv Readiness', 'Journal Submission Check', 'Preprint Audit', 'Submission Pitfalls'],
    when: hasFiles,
    run: (app, _args, at) => runAuditArxivReadiness(app, at),
  },
]);

export const methods = {};
