// Power-user UI/UX wave 37 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. Matrix Power (src/ui/matrixergo.js):
//    - Insert LaTeX Matrix Template (rows x cols, bracket type) modal
//    - Cycle Matrix Bracket Type (pmatrix -> bmatrix -> vmatrix -> Bmatrix -> Vmatrix -> matrix)
//    - Transpose Enclosing LaTeX Matrix
// 2. Footnotes & Editorial Notes (src/ui/noteergo.js):
//    - Move Selection to Footnote / Unwrap Footnote at Caret (selection-to-footnote-or-unwrap;
//      'convert-selection-to-footnote' is already wave 18's id)
//    - Audit All Footnotes in Document (modal)
//    - Toggle Footnote <-> Margin Note (\footnote <-> \marginpar)
// 3. BibTeX Hygiene (src/ui/bibhygiene.js):
//    - Audit Unused BibTeX Entries (modal)
//    - Sort BibTeX Entries Alphabetically by Key
//    - Format BibTeX Entry Fields (aligned '=')
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertMatrixTemplateEdit, cycleMatrixBracketEdit, transposeLatexMatrixEdit, openMatrixTemplateModal } from '../ui/matrixergo.js';
import { selectionToFootnoteOrUnwrapEdit, toggleMarginparFootnoteEdit, openFootnoteAuditModal } from '../ui/noteergo.js';
import { openUnusedBibAuditModal, sortBibEntriesEdit, formatBibEntriesEdit, projectBibFiles } from '../ui/bibhygiene.js';

const hasFiles = (app) => !!(app && app.files && app.files.size);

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
  return { cur, src };
}

function toast(app, msg) { if (app && app.toast) app.toast(msg); }

// ---- 1. Matrix Power ------------------------------------------------------------------------------

function applyMatrixTemplate(app, cur, opts) {
  const src = app.src(cur.f);
  if (typeof src !== 'string') return false;
  const res = insertMatrixTemplateEdit(src, cur.a, cur.b, opts);
  if (res.error) { toast(app, res.error); return false; }
  commitEdits(app, cur, res.edits, 'insert-matrix-template', res.caret);
  toast(app, 'Inserted ' + res.rows + '\u00d7' + res.cols + ' ' + res.env + (res.inMath ? '' : ' in an equation')
    + (res.addedAmsmath ? ' and added \\usepackage{amsmath}.' : '.'));
  return true;
}

function runInsertMatrixTemplate(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, 'Open a document and place the caret where the matrix should go.'); return false; }
  if (/\.bib$/i.test(ctx.cur.f)) { toast(app, 'Matrices go in a .tex file, not a .bib file.'); return false; }
  return openMatrixTemplateModal(app, ctx.cur, (cur, opts) => applyMatrixTemplate(app, cur, opts));
}

function runCycleMatrixBracket(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, 'Open a document and place the caret inside a matrix environment.'); return false; }
  const res = cycleMatrixBracketEdit(ctx.src, ctx.cur.a);
  if (res.error) { toast(app, res.error); return false; }
  commitEdits(app, ctx.cur, res.edits, 'cycle-matrix-bracket-type');
  toast(app, 'Cycled matrix brackets: ' + res.oldEnv + ' \u2192 ' + res.nextEnv + '.');
  return true;
}

function runTransposeLatexMatrix(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, 'Open a document and place the caret inside a matrix environment.'); return false; }
  const res = transposeLatexMatrixEdit(ctx.src, ctx.cur.a);
  if (res.error) { toast(app, res.error); return false; }
  commitEdits(app, ctx.cur, res.edits, 'transpose-latex-matrix');
  toast(app, 'Transposed ' + res.env + ' (' + res.oldRows + '\u00d7' + res.oldCols + ' \u2192 ' + res.oldCols + '\u00d7' + res.oldRows + ').');
  return true;
}

// ---- 2. Footnotes & Editorial Notes -------------------------------------------------------------

function runSelectionToFootnoteOrUnwrap(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, 'Open a document first.'); return false; }
  const res = selectionToFootnoteOrUnwrapEdit(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, res.error); return false; }
  commitEdits(app, ctx.cur, res.edits, 'selection-to-footnote-or-unwrap', res.caret);
  toast(app, res.mode === 'wrap' ? 'Moved the selection into a \\footnote{...}.' : 'Unwrapped the \\footnote{...} into inline text.');
  return true;
}

function runToggleMarginparFootnote(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, 'Open a document and place the caret inside a \\footnote{...} or \\marginpar{...}.'); return false; }
  const res = toggleMarginparFootnoteEdit(ctx.src, ctx.cur.a);
  if (res.error) { toast(app, res.error); return false; }
  commitEdits(app, ctx.cur, res.edits, 'toggle-marginpar-footnote');
  toast(app, 'Switched \\' + res.oldName + ' to \\' + res.nextName + '.');
  return true;
}

// ---- 3. BibTeX Hygiene ----------------------------------------------------------------------------

function activeBibFile(app, at) {
  const cur = activeCursor(app, at);
  const f = cur ? cur.f : (app.srcFile || app.cur || app.main);
  if (f && /\.bib$/i.test(f) && typeof app.src(f) === 'string') return { f, cur: cur && cur.f === f ? cur : null };
  const bibs = projectBibFiles(app);
  if (!bibs.length) return null;
  return { f: bibs[0], cur: null };
}

function runSortBibEntries(app, at) {
  const t = activeBibFile(app, at);
  if (!t) { toast(app, 'No .bib file in the project to sort.'); return false; }
  const text = app.src(t.f);
  const res = sortBibEntriesEdit(text);
  if (res.error) { toast(app, t.f + ': ' + res.error); return false; }
  const cur = t.cur || { f: t.f, a: 0, b: 0, fromSource: false };
  commitEdits(app, { ...cur, f: t.f }, res.edits.map((e) => ({ ...e, f: t.f })), 'sort-bib-entries-by-key', t.cur ? undefined : null);
  toast(app, 'Sorted ' + res.count + ' BibTeX entries in ' + t.f + ' alphabetically by key.');
  return true;
}

function runFormatBibEntries(app, at) {
  const t = activeBibFile(app, at);
  if (!t) { toast(app, 'No .bib file in the project to format.'); return false; }
  const text = app.src(t.f);
  const caret = t.cur ? t.cur.a : -1;
  const res = formatBibEntriesEdit(text, caret);
  if (res.error) { toast(app, t.f + ': ' + res.error); return false; }
  const cur = t.cur || { f: t.f, a: 0, b: 0, fromSource: false };
  commitEdits(app, { ...cur, f: t.f }, res.edits.map((e) => ({ ...e, f: t.f })), 'format-bib-entry-alignment');
  toast(app, res.scope === 'entry'
    ? 'Formatted BibTeX entry ' + res.key + ' with aligned = signs.'
    : 'Formatted ' + res.count + ' BibTeX entr' + (res.count === 1 ? 'y' : 'ies') + ' in ' + t.f + ' with aligned = signs.');
  return true;
}

// ---- Command Registry (Tell Me / Alt+Q only: zero new keyboard shortcuts) -----------------------

register([
  {
    id: 'insert-matrix-template',
    name: 'Insert LaTeX Matrix Template (Rows \u00d7 Columns, Bracket Type)',
    title: 'Insert a matrix of chosen size and bracket type (pmatrix, bmatrix, vmatrix, Bmatrix, Vmatrix, matrix) at the caret, in an equation outside math, adding \\usepackage{amsmath} if missing',
    synonyms: ['Insert Matrix Template', 'Matrix Builder', 'New Matrix', 'Insert pmatrix'],
    when: hasFiles,
    run: (app, _args, at) => runInsertMatrixTemplate(app, at),
  },
  {
    id: 'cycle-matrix-bracket-type',
    name: 'Cycle Matrix Bracket Type (pmatrix / bmatrix / vmatrix / Bmatrix / Vmatrix / matrix)',
    title: 'Cycle the enclosing matrix environment through pmatrix, bmatrix, vmatrix, Bmatrix, Vmatrix and matrix',
    synonyms: ['Cycle Matrix Brackets', 'Next Matrix Bracket', 'pmatrix to bmatrix', 'Switch Matrix Delimiters'],
    when: hasFiles,
    run: (app, _args, at) => runCycleMatrixBracket(app, at),
  },
  {
    id: 'transpose-latex-matrix',
    name: 'Transpose Enclosing LaTeX Matrix (Rows \u2194 Columns)',
    title: 'Transpose the matrix around the caret, swapping its rows and columns and keeping cell contents and a trailing \\\\',
    synonyms: ['Transpose LaTeX Matrix', 'Matrix Transpose', 'Swap Matrix Rows and Columns'],
    when: hasFiles,
    run: (app, _args, at) => runTransposeLatexMatrix(app, at),
  },
  {
    id: 'selection-to-footnote-or-unwrap',
    name: 'Move Selection to Footnote / Unwrap Footnote at Caret',
    title: 'Wrap the selected text in \\footnote{...}; with no selection, unwrap the \\footnote{...} at the caret back into inline text',
    synonyms: ['Selection to Footnote Toggle', 'Footnote Selection or Unwrap', 'Make Footnote or Unwrap', 'Unwrap Footnote at Caret'],
    when: hasFiles,
    run: (app, _args, at) => runSelectionToFootnoteOrUnwrap(app, at),
  },
  {
    id: 'audit-all-footnotes',
    name: 'Audit All Footnotes in Document (Index, Line, Words, Jump)',
    title: 'List every \\footnote{...} with its index, line number, word count and text, with Jump buttons',
    synonyms: ['Footnote Audit', 'List All Footnotes', 'Footnote Overview', 'Review Footnotes'],
    when: hasFiles,
    run: (app) => openFootnoteAuditModal(app),
  },
  {
    id: 'toggle-marginpar-footnote',
    name: 'Toggle Footnote \u2194 Margin Note (\\footnote \u2194 \\marginpar)',
    title: 'Swap the \\footnote{...} or \\marginpar{...} at the caret for the other command',
    synonyms: ['Footnote to Margin Note', 'Margin Note to Footnote', 'Swap Footnote Marginpar', 'Toggle Marginpar'],
    when: hasFiles,
    run: (app, _args, at) => runToggleMarginparFootnote(app, at),
  },
  {
    id: 'audit-unused-bib-entries',
    name: 'Audit Unused BibTeX Entries (Never Cited)',
    title: 'List .bib entries and \\bibitem keys that no citation command in the project uses, with file, line and Jump buttons',
    synonyms: ['Unused Bib Entries', 'Uncited References', 'Unused Bibliography Entries', 'Find Unused BibTeX'],
    when: hasFiles,
    run: (app) => openUnusedBibAuditModal(app),
  },
  {
    id: 'sort-bib-entries-by-key',
    name: 'Sort BibTeX Entries Alphabetically by Key',
    title: 'Sort the entries of the active .bib file (or the first .bib file) alphabetically by citation key, keeping leading comments, @preamble and @string',
    synonyms: ['Sort Bib Entries', 'Sort Bibliography by Key', 'Alphabetize BibTeX', 'Order BibTeX Entries'],
    when: hasFiles,
    run: (app, _args, at) => runSortBibEntries(app, at),
  },
  {
    id: 'format-bib-entry-alignment',
    name: 'Format BibTeX Entry Fields (Aligned = Signs)',
    title: 'Pretty-format the enclosing BibTeX entry, or every entry when the caret is outside one, with 2-space indentation and aligned = signs',
    synonyms: ['Format Bib Entry', 'Align BibTeX Fields', 'Pretty Print BibTeX', 'BibTeX Alignment'],
    when: hasFiles,
    run: (app, _args, at) => runFormatBibEntries(app, at),
  },
]);

export const methods = {};
