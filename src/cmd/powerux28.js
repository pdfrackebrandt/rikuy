// Power-user UI/UX wave 28 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. Table Ergonomics:
//    - Transpose Enclosing LaTeX Table
//    - Sort Table Rows by Current Column
//    - Convert Enclosing Table to Booktabs Rules
// 2. Environment & Math Refactoring:
//    - Unwrap Enclosing LaTeX Environment
//    - Rename Enclosing LaTeX Environment
//    - Toggle \left/\right Delimiters in Enclosing Math
// 3. Academic Writing Polish:
//    - Toggle Footnote at Caret (Inline ↔ \footnote{...})
//    - Extract Selection to Custom Preamble Macro
//    - Copy Document Section Outline as Markdown
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { hasPackage, usePackage, preambleEnd } from '../preamble.js';
import { activeCursor } from '../ui/tableio.js';
import {
  transposeTableEdit, sortTableByColumnEdit, convertTableToBooktabsEdits,
} from '../ui/tableergo.js';
import {
  unwrapEnclosingEnvironmentEdit, openRenameEnclosingEnvironmentModal, toggleLeftRightDelimitersEdits,
} from '../ui/envpower.js';
import {
  toggleFootnoteInlineEdit, openExtractMacroModal, extractMacroEdits,
  sectionOutlineMarkdown, writeClipboard,
} from '../ui/writepolish.js';

const hasFiles = (app) => !!(app && app.files && app.files.size);
const TABLE_MSG = 'Place the caret inside a tabular, tabular*, or tabularx table.';

function adjustPos(pos, edits) {
  let delta = 0;
  for (const ed of edits) {
    if (ed.e <= pos) delta += ed.t.length - (ed.e - ed.s);
    else if (ed.s < pos && pos < ed.e) return ed.s + delta + ed.t.length;
  }
  return Math.max(0, pos + delta);
}

function commitFileEdits(app, cur, fileEdits, kind, explicitPos) {
  const f = cur ? cur.f : (app.cur || app.main);
  const sameFile = fileEdits.filter((e) => e.f === f).map((e) => ({ s: e.s, e: e.e, t: e.t }));
  const pos = explicitPos != null ? explicitPos : (cur ? adjustPos(cur.a, sameFile) : null);
  const nextCaret = cur && !cur.fromSource && pos != null ? { f, p: pos, bias: 1 } : null;
  app.closeGroup();
  app.commit(fileEdits, nextCaret, kind);
  app.closeGroup();
  if (cur && cur.fromSource && app.cm && pos != null) {
    const doc = app.cm.getDoc();
    doc.setCursor(doc.posFromIndex(Math.min(pos, doc.getValue().length)));
    app.cm.focus();
  }
}

function activeFileAndCursor(app, at) {
  const cur = activeCursor(app, at);
  const f = cur ? cur.f : (app.cur || app.main);
  if (!f || typeof app.src(f) !== 'string') return null;
  return { f, cur, src: app.src(f) };
}

// ---- 1. Table Ergonomics -----------------------------------------------------------------------

function runTransposeTable(app, at) {
  const ctx = activeFileAndCursor(app, at);
  if (!ctx || !ctx.cur) { app.toast(TABLE_MSG); return false; }
  const res = transposeTableEdit(ctx.src, ctx.cur.a);
  if (res.error === 'no-table') { app.toast(TABLE_MSG); return false; }
  if (res.error === 'spans') { app.toast('Cannot transpose a table with \\multicolumn or \\multirow spans.'); return false; }
  if (res.error) { app.toast('The enclosing table has nothing to transpose.'); return false; }
  commitFileEdits(app, ctx.cur, res.edits.map((e) => ({ f: ctx.f, ...e })), 'transpose-latex-table');
  app.toast('Transposed table (' + res.oldRows + '×' + res.oldCols + ' → ' + res.oldCols + '×' + res.oldRows + ').');
  return true;
}

function runSortTableByColumn(app, at) {
  const ctx = activeFileAndCursor(app, at);
  if (!ctx || !ctx.cur) { app.toast(TABLE_MSG); return false; }
  const res = sortTableByColumnEdit(ctx.src, ctx.cur.a);
  if (res.error === 'no-table') { app.toast(TABLE_MSG); return false; }
  if (res.error === 'spans') { app.toast('Cannot sort a table with \\multicolumn or \\multirow spans.'); return false; }
  if (res.error === 'too-few') { app.toast('Table has fewer than 2 data rows to sort.'); return false; }
  if (res.error === 'already-sorted') { app.toast('Table rows are already sorted by column ' + (res.col + 1) + '.'); return false; }
  if (res.error) { app.toast('The enclosing table has no rows to sort.'); return false; }
  commitFileEdits(app, ctx.cur, [{ f: ctx.f, ...res.edit }], 'sort-table-by-column');
  app.toast('Sorted ' + res.count + ' table rows by column ' + (res.col + 1) + (res.numeric ? ' (numeric).' : ' (A→Z).'));
  return true;
}

function runConvertTableToBooktabs(app, at) {
  const ctx = activeFileAndCursor(app, at);
  if (!ctx || !ctx.cur) { app.toast(TABLE_MSG); return false; }
  const res = convertTableToBooktabsEdits(ctx.src, ctx.cur.a);
  if (res.error === 'no-table') { app.toast(TABLE_MSG); return false; }
  if (res.error) { app.toast('The enclosing table already uses booktabs rules.'); return false; }
  const fileEdits = res.edits.map((e) => ({ f: ctx.f, ...e }));
  const mainF = preambleEnd(ctx.src) >= 0 ? ctx.f : app.main;
  const mainSrc = mainF ? (app.src(mainF) || '') : '';
  let added = false;
  if (mainF && preambleEnd(mainSrc) >= 0 && !hasPackage(mainSrc, 'booktabs')) {
    for (const ed of usePackage(mainSrc, 'booktabs')) { fileEdits.push({ f: mainF, ...ed }); added = true; }
  }
  commitFileEdits(app, ctx.cur, fileEdits, 'convert-table-to-booktabs');
  app.toast('Converted table to booktabs rules' + (res.bars ? ' and removed ' + res.bars + ' vertical bar' + (res.bars === 1 ? '' : 's') : '') + (added ? '; added \\usepackage{booktabs}.' : '.'));
  return true;
}

// ---- 2. Environment & Math Refactoring ---------------------------------------------------------

function runUnwrapEnclosingEnvironment(app, at) {
  const ctx = activeFileAndCursor(app, at);
  if (!ctx || !ctx.cur) { app.toast('Place the caret inside a LaTeX environment first.'); return false; }
  const res = unwrapEnclosingEnvironmentEdit(ctx.src, ctx.cur.a);
  if (res.error === 'document') { app.toast('Cannot unwrap \\begin{document}: it delimits the whole document body.'); return false; }
  if (res.error) { app.toast('No enclosing LaTeX environment at the caret.'); return false; }
  commitFileEdits(app, ctx.cur, res.edits.map((e) => ({ f: ctx.f, ...e })), 'unwrap-enclosing-environment');
  app.toast('Unwrapped \\begin{' + res.name + '} environment.');
  return true;
}

function runRenameEnclosingEnvironment(app, at) {
  const cur = activeCursor(app, at);
  if (!cur) { app.toast('Place the caret inside a LaTeX environment first.'); return false; }
  return openRenameEnclosingEnvironmentModal(app, cur);
}

function runToggleLeftRightDelimiters(app, at) {
  const ctx = activeFileAndCursor(app, at);
  if (!ctx || !ctx.cur) { app.toast('Place the caret inside a math expression first.'); return false; }
  const res = toggleLeftRightDelimitersEdits(ctx.src, ctx.cur.a);
  if (res.error === 'no-math') { app.toast('Place the caret inside a math expression first.'); return false; }
  if (res.error) { app.toast('No matched (...), [...] or \\{...\\} delimiter pairs in the enclosing math.'); return false; }
  commitFileEdits(app, ctx.cur, res.edits.map((e) => ({ f: ctx.f, ...e })), 'toggle-left-right-delimiters');
  app.toast((res.action === 'added' ? 'Added' : 'Removed') + ' \\left/\\right on ' + res.count + ' delimiter pair' + (res.count === 1 ? '' : 's') + '.');
  return true;
}

// ---- 3. Academic Writing Polish ----------------------------------------------------------------

function runToggleFootnoteInline(app, at) {
  const ctx = activeFileAndCursor(app, at);
  if (!ctx || !ctx.cur) { app.toast('Place the caret in the document first.'); return false; }
  const res = toggleFootnoteInlineEdit(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { app.toast('Select text, or place the caret inside a (...) or \\footnote{...}, first.'); return false; }
  commitFileEdits(app, ctx.cur, [{ f: ctx.f, ...res.edit }], 'toggle-footnote-inline', res.caret);
  app.toast(res.action === 'unwrap' ? 'Turned footnote into inline parenthetical text.' : 'Turned text into \\footnote{...}.');
  return true;
}

function runExtractSelectionToMacro(app, at) {
  const cur = activeCursor(app, at);
  if (!cur) { app.toast('Select the text to extract into a macro first.'); return false; }
  return openExtractMacroModal(app, cur, (name, replaceAll) => {
    const src = app.src(cur.f) || '';
    const res = extractMacroEdits(src, cur.a, cur.b, name, replaceAll);
    if (res.error === 'defined') { app.toast('\\' + name + ' is already defined in the preamble.'); return; }
    if (res.error) { app.toast('Could not extract the selection into a macro.'); return; }
    commitFileEdits(app, cur, res.edits.map((e) => ({ f: cur.f, ...e })), 'extract-selection-to-macro');
    if (!cur.fromSource && app.root) app.root.focus({ preventScroll: true });
    app.toast('Defined \\' + name + ' and replaced ' + res.count + ' occurrence' + (res.count === 1 ? '' : 's') + '.');
  });
}

function runCopySectionOutline(app, at) {
  const ctx = activeFileAndCursor(app, at);
  if (!ctx) { app.toast('Open a document first.'); return false; }
  const res = sectionOutlineMarkdown(ctx.src);
  if (!res.count) { app.toast('No section headings to copy.'); return false; }
  writeClipboard(res.md, () => {
    app.toast('Copied section outline (' + res.count + ' heading' + (res.count === 1 ? '' : 's') + ') as Markdown.');
  });
  return true;
}

// ---- Command Registry (Tell Me only, zero global keyboard shortcuts) ---------------------------

register([
  {
    id: 'transpose-latex-table',
    name: 'Transpose Enclosing LaTeX Table',
    title: 'Transpose rows and columns of the enclosing tabular, tabular* or tabularx, keeping its rule framing and updating the column spec',
    synonyms: ['Transpose Table', 'Flip Table Rows Columns', 'Swap Table Rows and Columns'],
    when: hasFiles,
    run: (app, _args, at) => runTransposeTable(app, at),
  },
  {
    id: 'sort-table-by-column',
    name: 'Sort Table Rows by Current Column',
    title: 'Sort the data rows of the enclosing table ascending by the column the caret is in (numeric-aware, header kept)',
    synonyms: ['Sort Table by Column', 'Sort Current Table Column', 'Order Table Rows'],
    when: hasFiles,
    run: (app, _args, at) => runSortTableByColumn(app, at),
  },
  {
    id: 'convert-table-to-booktabs',
    name: 'Convert Enclosing Table to Booktabs Rules',
    title: 'Upgrade \\hline rules of the enclosing table to \\toprule, \\midrule and \\bottomrule, strip vertical bars, and add \\usepackage{booktabs}',
    synonyms: ['Table to Booktabs', 'Booktabs Rules', 'Replace hline with toprule'],
    when: hasFiles,
    run: (app, _args, at) => runConvertTableToBooktabs(app, at),
  },
  {
    id: 'unwrap-enclosing-environment',
    name: 'Unwrap Enclosing LaTeX Environment',
    title: 'Remove the innermost enclosing \\begin{env}...\\end{env} (with its arguments) around the caret, keeping its content',
    synonyms: ['Unwrap LaTeX Environment', 'Remove Enclosing Environment', 'Strip Environment Tags'],
    when: hasFiles,
    run: (app, _args, at) => runUnwrapEnclosingEnvironment(app, at),
  },
  {
    id: 'rename-enclosing-environment',
    name: 'Rename Enclosing LaTeX Environment',
    title: 'Rename the innermost enclosing \\begin{env} and its matching \\end{env} together in one Undo step',
    synonyms: ['Rename LaTeX Environment', 'Change Enclosing Environment', 'Retag Environment'],
    dialog: true,
    when: hasFiles,
    run: (app, _args, at) => runRenameEnclosingEnvironment(app, at),
  },
  {
    id: 'toggle-left-right-delimiters',
    name: 'Toggle \\left/\\right Delimiters in Enclosing Math',
    title: 'Toggle matched (...), [...] and \\{...\\} pairs in the enclosing math between \\left...\\right and plain delimiters',
    synonyms: ['Toggle Left Right in Math', 'Auto Size All Delimiters', 'Plain or Left Right Delimiters'],
    when: hasFiles,
    run: (app, _args, at) => runToggleLeftRightDelimiters(app, at),
  },
  {
    id: 'toggle-footnote-inline',
    name: 'Toggle Footnote at Caret (Inline ↔ \\footnote{...})',
    title: 'Unwrap the \\footnote{...} at the caret into inline parenthetical prose, or wrap the selection or enclosing (...) into \\footnote{...}',
    synonyms: ['Footnote Inline Toggle', 'Inline Footnote Toggle', 'Parenthetical to Footnote'],
    when: hasFiles,
    run: (app, _args, at) => runToggleFootnoteInline(app, at),
  },
  {
    id: 'extract-selection-to-macro',
    name: 'Extract Selection to Custom Preamble Macro',
    title: 'Define \\newcommand for the selected text in the preamble and replace the selection (or all identical body occurrences) with the macro',
    synonyms: ['Extract Macro', 'Selection to Macro', 'Make Macro from Selection'],
    dialog: true,
    when: hasFiles,
    run: (app, _args, at) => runExtractSelectionToMacro(app, at),
  },
  {
    id: 'copy-section-outline',
    name: 'Copy Document Section Outline as Markdown',
    title: 'Copy the document\'s parts, chapters, sections and subsections as an indented Markdown bullet list with section numbers',
    synonyms: ['Section Outline Markdown', 'Copy Section Tree', 'Outline as Bullet List'],
    when: hasFiles,
    run: (app, _args, at) => runCopySectionOutline(app, at),
  },
]);

export const methods = {};
