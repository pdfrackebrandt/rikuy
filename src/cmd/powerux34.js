// Power-user UI/UX wave 34 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. Citation & Bibliography Workflow (src/ui/bibergo.js):
//    - Cycle Citation Command at Caret (\cite / \citep / \citet / \citeauthor / \citeyear)
//    - Sort & Deduplicate Citation Keys in \cite{...} at Caret
//    - List All Cited Keys in Document (Modal + Copy)
// 2. Table & Column Precision (src/ui/tableedit.js):
//    - Duplicate Current LaTeX Table Row
//    - Delete Current LaTeX Table Column at Caret
//    - Insert Blank LaTeX Table Column to the Right
// 3. Document Structure & Publishing Polish (src/ui/pubpolish.js):
//    - Split Selection into Side-by-Side minipages
//    - Strip LaTeX Comments (arXiv / Camera-Ready Clean)
//    - Insert Acknowledgments / Funding / Ethics Block
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { cycleCiteCommandEdit, sortCitationKeysEdit, openCitedKeysModal } from '../ui/bibergo.js';
import { duplicateTableRowEdit, deleteTableColumnEdit, insertTableColumnRightEdit } from '../ui/tableedit.js';
import { wrapSelectionInMinipagesEdit, stripAllCommentsEdit, insertAcknowledgmentsBlockEdit } from '../ui/pubpolish.js';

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

// ---- 1. Citation & Bibliography Workflow --------------------------------------------------------

function runCycleCiteCommand(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, 'Open a document and place the caret inside a \\cite{...} command.'); return false; }
  const res = cycleCiteCommandEdit(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, res.error); return false; }
  commitEdits(app, ctx.cur, res.edits, 'cycle-cite-command', res.caret);
  toast(app, 'Cycled citation command: \\' + res.oldName + ' \u2192 \\' + res.nextName + '.');
  return true;
}

function runSortCitationKeys(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, 'Open a document and place the caret inside a \\cite{...} command.'); return false; }
  const res = sortCitationKeysEdit(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, res.error); return false; }
  if (res.alreadySorted) { toast(app, 'Citation keys are already sorted and unique (' + res.count + ').'); return true; }
  commitEdits(app, ctx.cur, res.edits, 'sort-citation-keys-in-cite', res.caret);
  const dedup = res.removed ? ' (removed ' + res.removed + ' duplicate' + (res.removed === 1 ? '' : 's') + ')' : '';
  toast(app, 'Sorted ' + res.count + ' citation key' + (res.count === 1 ? '' : 's') + dedup + '.');
  return true;
}

function runExtractAllCitedKeys(app) {
  return openCitedKeysModal(app);
}

// ---- 2. Table & Column Precision ----------------------------------------------------------------

function runDuplicateTableRow(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, 'Open a document and place the caret on a table row.'); return false; }
  const res = duplicateTableRowEdit(ctx.src, ctx.cur.a);
  if (res.error) { toast(app, res.error); return false; }
  commitEdits(app, ctx.cur, res.edits, 'duplicate-table-row', res.caret);
  toast(app, 'Duplicated table row.');
  return true;
}

function runDeleteTableColumn(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, 'Open a document and place the caret inside a table column.'); return false; }
  const res = deleteTableColumnEdit(ctx.src, ctx.cur.a);
  if (res.error) { toast(app, res.error); return false; }
  commitEdits(app, ctx.cur, res.edits, 'delete-latex-table-column', res.caret);
  toast(app, 'Deleted table column ' + (res.colIdx + 1) + '.');
  return true;
}

function runInsertTableColumnRight(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, 'Open a document and place the caret inside a table column.'); return false; }
  const res = insertTableColumnRightEdit(ctx.src, ctx.cur.a);
  if (res.error) { toast(app, res.error); return false; }
  commitEdits(app, ctx.cur, res.edits, 'insert-table-column-right', res.caret);
  toast(app, 'Inserted blank column to the right of column ' + (res.colIdx + 1) + '.');
  return true;
}

// ---- 3. Document Structure & Publishing Polish --------------------------------------------------

function runWrapSelectionInMinipages(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, 'Open a document first.'); return false; }
  const res = wrapSelectionInMinipagesEdit(ctx.src, ctx.cur.a, ctx.cur.b);
  commitEdits(app, ctx.cur, res.edits, 'wrap-selection-in-minipages', res.caret);
  toast(app, res.hadSelection ? 'Split selection into side-by-side minipages.' : 'Inserted side-by-side minipage template.');
  return true;
}

function runStripAllComments(app, at) {
  const ctx = ctxOf(app, at);
  const f = ctx ? ctx.cur.f : (app.cur || app.main);
  const src = ctx ? ctx.src : app.src(f);
  if (typeof src !== 'string') { toast(app, 'Open a document first.'); return false; }
  const a = ctx ? ctx.cur.a : 0;
  const b = ctx ? ctx.cur.b : 0;
  const res = stripAllCommentsEdit(src, a, b);
  if (!res.count) { toast(app, 'No LaTeX comments found in ' + res.scope + '.'); return false; }
  commitEdits(app, ctx ? ctx.cur : { f, a: 0, b: 0, fromSource: false }, res.edits, 'strip-all-comments', res.caret);
  toast(app, 'Stripped ' + res.count + ' comment segment' + (res.count === 1 ? '' : 's') + ' from ' + res.scope + '.');
  return true;
}

function runInsertAcknowledgmentsBlock(app, at) {
  const ctx = ctxOf(app, at);
  const f = ctx ? ctx.cur.f : (app.cur || app.main);
  const src = ctx ? ctx.src : app.src(f);
  if (typeof src !== 'string') { toast(app, 'Open a document first.'); return false; }
  const caret = ctx ? ctx.cur.a : null;
  const res = insertAcknowledgmentsBlockEdit(src, caret);
  commitEdits(app, ctx ? ctx.cur : { f, a: 0, b: 0, fromSource: false }, res.edits, 'insert-acknowledgments-and-ethics-block', res.caret);
  toast(app, res.isAcmart ? 'Inserted ACM acks / funding / ethics block.' : 'Inserted Acknowledgments / Funding / Ethics block.');
  return true;
}

register([
  {
    id: 'cycle-cite-command',
    name: 'Cycle Citation Command at Caret (\cite / \citep / \citet / \citeauthor / \citeyear)',
    title: 'Cycle the citation command under the caret through \cite, \citep, \citet, \citeauthor, and \citeyear while preserving optional arguments and keys',
    synonyms: ['Cycle Cite Command', 'Switch Cite Style', 'Cite to Citep Citet', 'Rotate Citation Command'],
    when: hasFiles,
    run: (app, _args, at) => runCycleCiteCommand(app, at),
  },
  {
    id: 'sort-citation-keys-in-cite',
    name: 'Sort & Deduplicate Citation Keys in \cite{...} at Caret',
    title: 'Sort comma-separated citation keys alphabetically and remove duplicate keys inside the citation command at the caret',
    synonyms: ['Sort Citation Keys', 'Deduplicate Cite Keys', 'Alphabetize Citations', 'Clean Citation Keys'],
    when: hasFiles,
    run: (app, _args, at) => runSortCitationKeys(app, at),
  },
  {
    id: 'extract-all-cited-keys',
    name: 'List All Cited Keys in Document (Modal + Copy)',
    title: 'Scan the document body for all \cite* commands and list unique keys with citation counts, Copy All Keys, and Jump buttons',
    synonyms: ['Extract Cited Keys', 'All Cited Keys', 'List Citations', 'Copy Cited Keys'],
    dialog: true,
    when: hasFiles,
    run: (app) => runExtractAllCitedKeys(app),
  },
  {
    id: 'duplicate-table-row',
    name: 'Duplicate Current LaTeX Table Row',
    title: 'Duplicate the current table data row immediately below it, preserving trailing \\ and optional spacing',
    synonyms: ['Duplicate Row', 'Clone Table Row', 'Copy Table Row Down', 'Repeat Table Row'],
    when: hasFiles,
    run: (app, _args, at) => runDuplicateTableRow(app, at),
  },
  {
    id: 'delete-latex-table-column',
    name: 'Delete Current LaTeX Table Column at Caret',
    title: 'Remove the current column from every data row and the column specifier in the enclosing LaTeX table',
    synonyms: ['Delete Column', 'Remove Table Column', 'Drop Table Column'],
    when: hasFiles,
    run: (app, _args, at) => runDeleteTableColumn(app, at),
  },
  {
    id: 'insert-table-column-right',
    name: 'Insert Blank LaTeX Table Column to the Right',
    title: 'Insert a blank column immediately to the right of the current column on every data row and add an l specifier',
    synonyms: ['Insert Column Right', 'Add Table Column', 'New Table Column Right'],
    when: hasFiles,
    run: (app, _args, at) => runInsertTableColumnRight(app, at),
  },
  {
    id: 'wrap-selection-in-minipages',
    name: 'Split Selection into Side-by-Side minipages',
    title: 'Wrap the selection into two side-by-side 0.48\textwidth minipage blocks (splitting on the first blank line if present)',
    synonyms: ['Side by Side Minipage', 'Two Column Minipage', 'Wrap in Minipages', 'Split into Minipages'],
    when: hasFiles,
    run: (app, _args, at) => runWrapSelectionInMinipages(app, at),
  },
  {
    id: 'strip-all-comments',
    name: 'Strip LaTeX Comments (arXiv / Camera-Ready Clean)',
    title: 'Strip % comments from the selection or entire document while preserving \% and top-of-file %! magic TeX directives',
    synonyms: ['arXiv Strip Comments', 'Camera Ready Strip Comments', 'Remove All Comments', 'Clean arXiv Comments'],
    when: hasFiles,
    run: (app, _args, at) => runStripAllComments(app, at),
  },
  {
    id: 'insert-acknowledgments-and-ethics-block',
    name: 'Insert Acknowledgments / Funding / Ethics Block',
    title: 'Insert an Acknowledgments (or acmart acks), Funding, and Ethics Statement template at the caret or before the bibliography',
    synonyms: ['Insert Acknowledgments', 'Funding and Ethics Block', 'Insert Acks', 'Acknowledgments Template'],
    when: hasFiles,
    run: (app, _args, at) => runInsertAcknowledgmentsBlock(app, at),
  },
]);

export const methods = {};
