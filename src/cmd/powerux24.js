// Power-user UI/UX wave 24 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. Table CSV/TSV & Markdown I/O:
//    - Import CSV / TSV as LaTeX Table
//    - Copy Enclosing Table as CSV
//    - Copy Enclosing Table as Markdown
// 2. Modern Math Delimiter & Inline Math Helpers:
//    - Convert $$...$$ to \[...\] (Document)
//    - Convert $...$ to \(...\) (Document)
//    - Convert \(...\) to $...$ (Document)
//    - Toggle \displaystyle in Enclosing Inline Math
// 3. Journal-Ready LaTeX Modernizers:
//    - Convert eqnarray to align (Document)
//    - Wrap Bare URLs in \url{...} (Document)
//    - Sort Preamble Packages (Safe Order)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import {
  activeCursor, openImportCsvModal, copyTableAsCsv, copyTableAsMarkdown,
} from '../ui/tableio.js';
import {
  doubleDollarToBracketEdits, dollarToParenEdits, parenToDollarEdits, toggleDisplaystyleEdit,
} from '../ui/mathclean.js';
import {
  eqnarrayToAlignEdits, wrapBareUrlEdits, sortPreamblePackagesEdits,
  hasPackage, usePackage, preambleEnd,
} from '../ui/modernize.js';

const hasFiles = (app) => !!(app && app.files && app.files.size);

function adjustPos(pos, edits) {
  let delta = 0;
  for (const ed of edits) {
    if (ed.e <= pos) delta += ed.t.length - (ed.e - ed.s);
    else if (ed.s < pos && pos < ed.e) return ed.s + delta + ed.t.length;
  }
  return Math.max(0, pos + delta);
}

function commitFileEdits(app, cur, fileEdits, kind) {
  const f = cur ? cur.f : (app.cur || app.main);
  const sameFile = fileEdits.filter((e) => e.f === f).map((e) => ({ s: e.s, e: e.e, t: e.t }));
  const pos = cur ? adjustPos(cur.a, sameFile) : null;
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

// ---- 2. Math Delimiter & Inline Math Commands --------------------------------------------------

function runDoubleDollarToBracket(app, at) {
  const ctx = activeFileAndCursor(app, at);
  if (!ctx) { app.toast('Open a document first.'); return false; }
  const { edits, count } = doubleDollarToBracketEdits(ctx.src);
  if (!count) { app.toast('No $$...$$ display math found.'); return false; }
  commitFileEdits(app, ctx.cur, edits.map((e) => ({ f: ctx.f, ...e })), 'math-dd-to-bracket');
  app.toast('Converted ' + count + ' display math block' + (count === 1 ? '' : 's') + ' from $$...$$ to \\[...\\].');
  return true;
}

function runDollarToParen(app, at) {
  const ctx = activeFileAndCursor(app, at);
  if (!ctx) { app.toast('Open a document first.'); return false; }
  const { edits, count } = dollarToParenEdits(ctx.src);
  if (!count) { app.toast('No inline $...$ math found.'); return false; }
  commitFileEdits(app, ctx.cur, edits.map((e) => ({ f: ctx.f, ...e })), 'math-dollar-to-paren');
  app.toast('Converted ' + count + ' inline math span' + (count === 1 ? '' : 's') + ' from $...$ to \\(...\\).');
  return true;
}

function runParenToDollar(app, at) {
  const ctx = activeFileAndCursor(app, at);
  if (!ctx) { app.toast('Open a document first.'); return false; }
  const { edits, count } = parenToDollarEdits(ctx.src);
  if (!count) { app.toast('No inline \\(...\\) math found.'); return false; }
  commitFileEdits(app, ctx.cur, edits.map((e) => ({ f: ctx.f, ...e })), 'math-paren-to-dollar');
  app.toast('Converted ' + count + ' inline math span' + (count === 1 ? '' : 's') + ' from \\(...\\) to $...$.');
  return true;
}

function runToggleDisplaystyle(app, at) {
  const cur = activeCursor(app, at);
  if (!cur) { app.toast('Place the caret inside inline math ($...$ or \\(...\\)).'); return false; }
  const src = app.src(cur.f) || '';
  const res = toggleDisplaystyleEdit(src, cur.a);
  if (!res) { app.toast('Place the caret inside inline math ($...$ or \\(...\\)).'); return false; }
  commitFileEdits(app, cur, [{ f: cur.f, ...res.edit }], 'toggle-displaystyle');
  app.toast(res.added ? 'Added \\displaystyle to inline math.' : 'Removed \\displaystyle from inline math.');
  return true;
}

// ---- 3. Journal-Ready LaTeX Modernizers --------------------------------------------------------

function runEqnarrayToAlign(app, at) {
  const ctx = activeFileAndCursor(app, at);
  if (!ctx) { app.toast('Open a document first.'); return false; }
  const { edits, count } = eqnarrayToAlignEdits(ctx.src);
  if (!count) { app.toast('No eqnarray environments found.'); return false; }
  const fileEdits = [];
  const mainF = app.main;
  const mainSrc = mainF ? (app.src(mainF) || '') : '';
  if (mainF && preambleEnd(mainSrc) >= 0 && !hasPackage(mainSrc, 'amsmath')) {
    for (const ed of usePackage(mainSrc, 'amsmath')) fileEdits.push({ f: mainF, ...ed });
  }
  for (const ed of edits) fileEdits.push({ f: ctx.f, ...ed });
  commitFileEdits(app, ctx.cur, fileEdits, 'eqnarray-to-align');
  app.toast('Converted ' + count + ' eqnarray environment' + (count === 1 ? '' : 's') + ' to align.');
  return true;
}

function runWrapBareUrls(app, at) {
  const ctx = activeFileAndCursor(app, at);
  if (!ctx) { app.toast('Open a document first.'); return false; }
  const { edits, count } = wrapBareUrlEdits(ctx.src);
  if (!count) { app.toast('No bare URLs found in the document body.'); return false; }
  const fileEdits = [];
  const mainF = app.main;
  const mainSrc = mainF ? (app.src(mainF) || '') : '';
  if (mainF && preambleEnd(mainSrc) >= 0 && !hasPackage(mainSrc, 'hyperref') && !hasPackage(mainSrc, 'url')) {
    for (const ed of usePackage(mainSrc, 'hyperref')) fileEdits.push({ f: mainF, ...ed });
  }
  for (const ed of edits) fileEdits.push({ f: ctx.f, ...ed });
  commitFileEdits(app, ctx.cur, fileEdits, 'wrap-bare-urls');
  app.toast('Wrapped ' + count + ' bare URL' + (count === 1 ? '' : 's') + ' in \\url{...}.');
  return true;
}

function runSortPreamblePackages(app, at) {
  const ctx = activeFileAndCursor(app, at);
  if (!ctx) { app.toast('Open a document first.'); return false; }
  // Prefer active file if it has a preamble, otherwise fall back to main.tex
  const targetF = preambleEnd(ctx.src) >= 0 ? ctx.f : app.main;
  const targetSrc = targetF ? (app.src(targetF) || '') : '';
  const res = sortPreamblePackagesEdits(targetSrc);
  if (res.noPreamble) { app.toast('No preamble found in this document.'); return false; }
  if (res.alreadySorted || !res.edits.length) {
    app.toast('Preamble packages are already in safe sorted order.');
    return false;
  }
  const curForTarget = ctx.cur && ctx.cur.f === targetF ? ctx.cur : null;
  commitFileEdits(app, curForTarget, res.edits.map((e) => ({ f: targetF, ...e })), 'sort-preamble-packages');
  app.toast('Sorted ' + res.count + ' preamble packages (safe load order).');
  return true;
}

// ---- Command Registry (Tell Me only, zero global keyboard shortcuts) ---------------------------

register([
  {
    id: 'import-csv-table',
    name: 'Import CSV / TSV as LaTeX Table',
    title: 'Paste CSV or TSV data and insert a clean LaTeX tabular (with delimiter auto-detect, booktabs, numeric right-align, and optional table float)',
    synonyms: ['Paste CSV Table', 'CSV to LaTeX Table', 'TSV to Table', 'Import Spreadsheet Table', 'CSV Table'],
    dialog: true,
    when: hasFiles,
    run: (app, _args, at) => openImportCsvModal(app, at),
  },
  {
    id: 'copy-table-csv',
    name: 'Copy Enclosing Table as CSV',
    title: 'Parse the enclosing tabular, tabular*, or tabularx environment and copy clean RFC-4180 CSV to the clipboard',
    synonyms: ['Export Table as CSV', 'Table to CSV', 'Copy Tabular as CSV'],
    when: hasFiles,
    run: (app, _args, at) => copyTableAsCsv(app, at),
  },
  {
    id: 'copy-table-markdown',
    name: 'Copy Enclosing Table as Markdown',
    title: 'Parse the enclosing tabular, tabular*, or tabularx environment and copy a GitHub-Flavored Markdown pipe table to the clipboard',
    synonyms: ['Export Table as Markdown', 'Table to Markdown', 'Copy Tabular as Markdown', 'GFM Table'],
    when: hasFiles,
    run: (app, _args, at) => copyTableAsMarkdown(app, at),
  },
  {
    id: 'convert-double-dollar-math',
    name: 'Convert $$...$$ to \\[...\\] (Document)',
    title: 'Replace legacy TeX $$...$$ display math with \\[...\\] across the active document, skipping comments, \\$, and verbatim blocks',
    synonyms: ['Modernize Display Math', 'Double Dollar to Brackets', 'Replace $$ with \\['],
    when: hasFiles,
    run: (app, _args, at) => runDoubleDollarToBracket(app, at),
  },
  {
    id: 'convert-dollar-to-paren-math',
    name: 'Convert $...$ to \\(...\\) (Document)',
    title: 'Convert inline $...$ math to \\(...\\) across the active document, skipping $$...$$, \\$, comments, and verbatim blocks',
    synonyms: ['Inline Dollar to Parens', 'Modernize Inline Math', 'Replace $ with \\('],
    when: hasFiles,
    run: (app, _args, at) => runDollarToParen(app, at),
  },
  {
    id: 'convert-paren-to-dollar-math',
    name: 'Convert \\(...\\) to $...$ (Document)',
    title: 'Convert inline \\(...\\) math back to $...$ across the active document, skipping comments and verbatim blocks',
    synonyms: ['Inline Parens to Dollar', 'Replace \\( with $'],
    when: hasFiles,
    run: (app, _args, at) => runParenToDollar(app, at),
  },
  {
    id: 'toggle-displaystyle',
    name: 'Toggle \\displaystyle in Enclosing Inline Math',
    title: 'Add or remove \\displaystyle right after the opening delimiter of the enclosing $...$ or \\(...\\) inline math',
    synonyms: ['Displaystyle Toggle', 'Inline Math Displaystyle', 'Add Displaystyle', 'Remove Displaystyle'],
    when: hasFiles,
    run: (app, _args, at) => runToggleDisplaystyle(app, at),
  },
  {
    id: 'convert-eqnarray-to-align',
    name: 'Convert Legacy Equation Array to align (Document)',
    title: 'Replace deprecated eqnarray / eqnarray* environments with align / align*, normalize &=& relation patterns, and load amsmath if missing',
    synonyms: ['Convert deprecated eqnarray environment to align', 'Modernize legacy eqnarray blocks to align', 'Replace old eqnarray with align math'],
    when: hasFiles,
    run: (app, _args, at) => runEqnarrayToAlign(app, at),
  },
  {
    id: 'wrap-bare-urls',
    name: 'Wrap Bare URLs in \\url{...} (Document)',
    title: 'Wrap bare http:// and https:// URLs in the document body with \\url{...} (skipping comments, verbatim, and existing \\url/\\href) and load hyperref if needed',
    synonyms: ['Linkify URLs', 'Auto Wrap URLs', 'Convert Bare URLs', 'Add \\url'],
    when: hasFiles,
    run: (app, _args, at) => runWrapBareUrls(app, at),
  },
  {
    id: 'sort-preamble-packages',
    name: 'Sort Preamble Packages (Safe Order)',
    title: 'Alphabetically sort \\usepackage lines in the preamble while pinning hyperref, bookmark, cleveref, and glossaries in safe load order',
    synonyms: ['Organize Preamble Packages', 'Order usepackage', 'Sort usepackage', 'Clean Preamble Order'],
    when: hasFiles,
    run: (app, _args, at) => runSortPreamblePackages(app, at),
  },
]);

export const methods = {};
