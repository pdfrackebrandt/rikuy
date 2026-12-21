// Power-user UI/UX wave 27 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. Matrix & Delimiter Sizing:
//    - Transpose Enclosing Matrix
//    - Cycle Matrix Bracket Type
//    - Cycle Delimiter Size at Caret
// 2. Smart List Manipulation:
//    - Sort Items in Enclosing List (A→Z)
//    - Reverse Items in Enclosing List
//    - Flatten Enclosing List to Inline Prose
// 3. Citations, Figures & Block Quotes:
//    - Merge Adjacent Citations (Document)
//    - Jump to Next Missing Figure File
//    - Toggle Block Quote (quote) Environment
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { hasPackage, usePackage, preambleEnd } from '../preamble.js';
import { activeCursor } from '../ui/tableio.js';
import {
  transposeMatrixEdit, cycleMatrixTypeEdit, cycleDelimiterSizeEdit,
} from '../ui/mathergo.js';
import {
  sortListItemsEdit, reverseListItemsEdit, flattenListToProseEdit,
} from '../ui/listergo.js';
import {
  mergeAdjacentCitationsEdits, findMissingFigures, pickNextMissingFigure,
  toggleBlockquoteEdit,
} from '../ui/paperergo.js';

const hasFiles = (app) => !!(app && app.files && app.files.size);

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

// ---- 1. Matrix & Delimiter Sizing --------------------------------------------------------------

function runTransposeMatrix(app, at) {
  const ctx = activeFileAndCursor(app, at);
  if (!ctx || !ctx.cur) {
    app.toast('Place the caret inside a matrix environment.');
    return false;
  }
  const res = transposeMatrixEdit(ctx.src, ctx.cur.a);
  if (res.error === 'no-matrix') {
    app.toast('Place the caret inside a matrix environment.');
    return false;
  }
  commitFileEdits(app, ctx.cur, [{ f: ctx.f, ...res.edit }], 'transpose-matrix', res.edit.s + 1);
  app.toast('Transposed ' + res.env + ' (' + res.oldRows + '×' + res.oldCols + ' → ' + res.newRows + '×' + res.newCols + ').');
  return true;
}

function runCycleMatrixType(app, at) {
  const ctx = activeFileAndCursor(app, at);
  if (!ctx || !ctx.cur) {
    app.toast('Place the caret inside a matrix environment.');
    return false;
  }
  const res = cycleMatrixTypeEdit(ctx.src, ctx.cur.a);
  if (res.error === 'no-matrix') {
    app.toast('Place the caret inside a matrix environment.');
    return false;
  }
  const fileEdits = [];
  const mainF = preambleEnd(ctx.src) >= 0 ? ctx.f : app.main;
  const mainSrc = mainF ? (app.src(mainF) || '') : '';
  if (mainF && preambleEnd(mainSrc) >= 0 && !hasPackage(mainSrc, 'amsmath')) {
    for (const ed of usePackage(mainSrc, 'amsmath')) fileEdits.push({ f: mainF, ...ed });
  }
  for (const ed of res.edits) fileEdits.push({ f: ctx.f, ...ed });
  commitFileEdits(app, ctx.cur, fileEdits, 'cycle-matrix-type');
  app.toast('Changed matrix to \\begin{' + res.nextEnv + '}.');
  return true;
}

function runCycleDelimiterSize(app, at) {
  const ctx = activeFileAndCursor(app, at);
  if (!ctx || !ctx.cur) {
    app.toast('Place the caret inside a delimiter pair.');
    return false;
  }
  const res = cycleDelimiterSizeEdit(ctx.src, ctx.cur.a);
  if (res.error === 'no-delimiter') {
    app.toast('Place the caret inside a delimiter pair.');
    return false;
  }
  commitFileEdits(app, ctx.cur, res.edits.map((e) => ({ f: ctx.f, ...e })), 'cycle-delimiter-size');
  app.toast('Delimiter size: ' + res.nextStage + '.');
  return true;
}

// ---- 2. Smart List Manipulation ----------------------------------------------------------------

function runSortListItemsAsc(app, at) {
  const ctx = activeFileAndCursor(app, at);
  if (!ctx || !ctx.cur) {
    app.toast('Place the caret inside an itemize, enumerate, or description list.');
    return false;
  }
  const res = sortListItemsEdit(ctx.src, ctx.cur.a);
  if (res.error === 'no-list') {
    app.toast('Place the caret inside an itemize, enumerate, or description list.');
    return false;
  }
  if (res.error === 'too-few') {
    app.toast('List has fewer than 2 items to sort.');
    return false;
  }
  if (res.error === 'already-sorted') {
    app.toast('List items are already sorted A→Z.');
    return false;
  }
  commitFileEdits(app, ctx.cur, [{ f: ctx.f, ...res.edit }], 'sort-list-items-asc', res.edit.s + 1);
  app.toast('Sorted ' + res.count + ' list items (A→Z).');
  return true;
}

function runReverseListItems(app, at) {
  const ctx = activeFileAndCursor(app, at);
  if (!ctx || !ctx.cur) {
    app.toast('Place the caret inside an itemize, enumerate, or description list.');
    return false;
  }
  const res = reverseListItemsEdit(ctx.src, ctx.cur.a);
  if (res.error === 'no-list') {
    app.toast('Place the caret inside an itemize, enumerate, or description list.');
    return false;
  }
  if (res.error === 'too-few') {
    app.toast('List has fewer than 2 items to reverse.');
    return false;
  }
  commitFileEdits(app, ctx.cur, [{ f: ctx.f, ...res.edit }], 'reverse-list-items', res.edit.s + 1);
  app.toast('Reversed ' + res.count + ' list items.');
  return true;
}

function runFlattenListToProse(app, at) {
  const ctx = activeFileAndCursor(app, at);
  if (!ctx || !ctx.cur) {
    app.toast('Place the caret inside an itemize or enumerate list.');
    return false;
  }
  const res = flattenListToProseEdit(ctx.src, ctx.cur.a);
  if (res.error === 'no-list') {
    app.toast('Place the caret inside an itemize or enumerate list.');
    return false;
  }
  if (res.error === 'empty') {
    app.toast('List has no items to flatten.');
    return false;
  }
  commitFileEdits(app, ctx.cur, [{ f: ctx.f, ...res.edit }], 'flatten-list-to-prose', res.edit.s + res.edit.t.length);
  app.toast('Flattened ' + res.count + ' list item' + (res.count === 1 ? '' : 's') + ' to inline prose.');
  return true;
}

// ---- 3. Citations, Figures & Block Quotes ------------------------------------------------------

function runMergeAdjacentCitations(app, at) {
  const ctx = activeFileAndCursor(app, at);
  if (!ctx) { app.toast('Open a document first.'); return false; }
  const res = mergeAdjacentCitationsEdits(ctx.src);
  if (!res.edits.length) {
    app.toast('No adjacent same-command citations to merge.');
    return false;
  }
  commitFileEdits(app, ctx.cur, res.edits.map((e) => ({ f: ctx.f, ...e })), 'merge-adjacent-citations');
  app.toast(
    'Merged ' + res.groupCount + ' adjacent citation group' + (res.groupCount === 1 ? '' : 's') +
    ' (' + res.mergedCount + ' citations combined).'
  );
  return true;
}

function runJumpNextMissingFigure(app, at) {
  const ctx = activeFileAndCursor(app, at);
  if (!ctx) { app.toast('Open a document first.'); return false; }
  const missing = findMissingFigures(ctx.src, app, ctx.f);
  if (!missing.length) {
    app.toast('All figure paths resolved.');
    return false;
  }
  const caretPos = ctx.cur ? ctx.cur.a : -1;
  const pick = pickNextMissingFigure(missing, caretPos);
  if (!pick) {
    app.toast('All figure paths resolved.');
    return false;
  }
  const target = pick.item;
  if (app.jumpHistory && ctx.cur) {
    app.jumpHistory.record({ f: ctx.cur.f, p: ctx.cur.a });
  }
  if (ctx.cur && ctx.cur.fromSource && app.cm) {
    if (ctx.f !== app.srcFile && app.showSrcFile) app.showSrcFile(ctx.f);
    const doc = app.cm.getDoc();
    doc.setCursor(doc.posFromIndex(Math.min(target.s, doc.getValue().length)));
    app.cm.focus();
  }
  app.restoreCaret({ f: ctx.f, p: target.s, bias: 1 }, true);
  app.goTo(ctx.f, target.s);
  if (app.scrollToCaret) app.scrollToCaret();
  app.toast('Missing figure (' + pick.index + ' of ' + pick.total + '): ' + target.path);
  return true;
}

function runToggleBlockquote(app, at) {
  const ctx = activeFileAndCursor(app, at);
  if (!ctx || !ctx.cur) {
    app.toast('Place the caret in the document first.');
    return false;
  }
  const res = toggleBlockquoteEdit(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) {
    app.toast('Place the caret in the document first.');
    return false;
  }
  commitFileEdits(app, ctx.cur, [{ f: ctx.f, ...res.edit }], 'toggle-blockquote', res.caretPos);
  if (res.action === 'unwrap') {
    app.toast('Unwrapped ' + res.env + ' environment.');
  } else {
    app.toast('Wrapped in \\begin{quote}.');
  }
  return true;
}

// ---- Command Registry (Tell Me only, zero global keyboard shortcuts) ---------------------------

register([
  {
    id: 'transpose-matrix',
    name: 'Transpose Enclosing Matrix',
    title: 'Transpose rows and columns of the enclosing LaTeX matrix environment at the caret',
    synonyms: ['Matrix Transpose', 'Flip Matrix Rows Columns', 'Swap Matrix Axes'],
    when: hasFiles,
    run: (app, _args, at) => runTransposeMatrix(app, at),
  },
  {
    id: 'cycle-matrix-type',
    name: 'Cycle Matrix Bracket Type',
    title: 'Cycle enclosing matrix through pmatrix, bmatrix, Bmatrix, vmatrix, Vmatrix, and matrix (auto-adding amsmath)',
    synonyms: ['Switch Matrix Brackets', 'Change Matrix Delimiters', 'Cycle pmatrix bmatrix'],
    when: hasFiles,
    run: (app, _args, at) => runCycleMatrixType(app, at),
  },
  {
    id: 'cycle-delimiter-size',
    name: 'Cycle Delimiter Size at Caret',
    title: 'Cycle the innermost enclosing delimiter pair through plain, \\big, \\Big, \\bigg, \\Bigg, and \\left/\\right',
    synonyms: ['Resize Math Delimiters', 'Cycle Big Delimiters', 'Toggle Left Right Delimiters'],
    when: hasFiles,
    run: (app, _args, at) => runCycleDelimiterSize(app, at),
  },
  {
    id: 'sort-list-items-asc',
    name: 'Sort Items in Enclosing List (A→Z)',
    title: 'Sort top-level \\item blocks A→Z inside the enclosing itemize, enumerate, or description list while preserving nested sublists',
    synonyms: ['Sort List Alphabetically', 'Alphabetize List Items', 'Order List A to Z'],
    when: hasFiles,
    run: (app, _args, at) => runSortListItemsAsc(app, at),
  },
  {
    id: 'reverse-list-items',
    name: 'Reverse Items in Enclosing List',
    title: 'Reverse the order of top-level \\item blocks inside the enclosing itemize, enumerate, or description list',
    synonyms: ['Invert List Order', 'Flip List Items', 'Reverse Bullet Points'],
    when: hasFiles,
    run: (app, _args, at) => runReverseListItems(app, at),
  },
  {
    id: 'flatten-list-to-prose',
    name: 'Flatten Enclosing List to Inline Prose',
    title: 'Convert an enclosing itemize or enumerate list into an inline (i), (ii), and (iii) paragraph',
    synonyms: ['Inline List', 'Convert List to Paragraph', 'List to Roman Inline Prose'],
    when: hasFiles,
    run: (app, _args, at) => runFlattenListToProse(app, at),
  },
  {
    id: 'merge-adjacent-citations',
    name: 'Merge Adjacent Citations (Document)',
    title: 'Combine adjacent same-command citations without optional notes into a single comma-separated citation across the document body',
    synonyms: ['Combine Adjacent Cites', 'Collapse Citations', 'Merge Consecutive Citations'],
    when: hasFiles,
    run: (app, _args, at) => runMergeAdjacentCitations(app, at),
  },
  {
    id: 'jump-next-missing-figure',
    name: 'Jump to Next Missing Figure File',
    title: 'Jump the caret to the next unresolved \\includegraphics file path in the active file, pushing caret jump history',
    synonyms: ['Next Broken Figure', 'Find Missing Image', 'Next Unresolved Graphic'],
    when: hasFiles,
    run: (app, _args, at) => runJumpNextMissingFigure(app, at),
  },
  {
    id: 'toggle-blockquote',
    name: 'Toggle Block Quote (quote) Environment',
    title: 'Wrap the selection or current paragraph in \\begin{quote}...\\end{quote}, or unwrap an enclosing quote/quotation environment',
    synonyms: ['Wrap in Quote', 'Unwrap Quote Environment', 'Blockquote Toggle'],
    when: hasFiles,
    run: (app, _args, at) => runToggleBlockquote(app, at),
  },
]);

export const methods = {};
