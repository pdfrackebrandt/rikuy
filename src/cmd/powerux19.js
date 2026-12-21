// Power-user UI/UX wave 19 (Tell Me / Command Registry only — no new keyboard chords):
// 1. BibTeX Formatter, Deduplicator & Unused Entry Cleaner
//    - Format & Clean BibTeX (modal), Sort BibTeX Entries by Citation Key / Author / Year,
//      Remove Unused BibTeX Entries
// 2. Smart Math Transforms & Matrix/Cases Builder
//    - Toggle Inline / Display Math (+ one-way Convert commands), Toggle Fraction Format,
//      Insert Matrix or Cases, Add/Remove Matrix Row/Column
// 3. Manuscript Review Mode & Academic Extractors
//    - Toggle Manuscript Review Mode, Copy All Equations as LaTeX, Copy All Theorems & Claims as LaTeX

import { register } from '../commands.js';
import {
  activeCursor,
  commitCursorEdits,
  openBibCleaner,
  sortBibFile,
  removeUnusedBib,
  openMatrixBuilder,
  toggleManuscriptReview,
  manuscriptReviewOn,
  copyAllEquations,
  copyAllClaims,
} from '../ui/power19.js';
import { findMathSpanAt, inlineDisplayEdits, fractionToggleAt, findMatrixAt, matrixResizeEdits } from '../mathpower.js';

const hasFiles = (app) => !!(app && app.files && app.files.size);

function adjustPos(pos, edits) {
  let delta = 0;
  for (const ed of edits) {
    if (ed.e <= pos) delta += ed.t.length - (ed.e - ed.s);
    else if (ed.s < pos && pos < ed.e) return ed.s + delta + ed.t.length;
  }
  return Math.max(0, pos + delta);
}

function runInlineDisplay(app, at, to) {
  const cur = activeCursor(app, at);
  if (!cur) { app.toast('Put the caret in a math expression first.'); return false; }
  const src = app.src(cur.f);
  if (typeof src !== 'string') return false;
  const sp = findMathSpanAt(src, cur.a, cur.b);
  if (!sp) { app.toast('No math at the caret: put the caret inside $...$, \\(...\\), \\[...\\] or an equation.'); return false; }
  const r = inlineDisplayEdits(src, sp, to);
  if (r.why) { app.toast(r.why); return false; }
  commitCursorEdits(app, cur, r.edits, 'math-display', Math.min(r.caret, sp.s + r.edits[0].t.length));
  app.toast(r.kind === 'display' ? 'Converted to a display equation.' : 'Converted to inline math.');
  return true;
}

function runFraction(app, at) {
  const cur = activeCursor(app, at);
  if (!cur) { app.toast('Put the caret in a math expression first.'); return false; }
  const src = app.src(cur.f);
  if (typeof src !== 'string') return false;
  const r = cur.b > cur.a ? fractionToggleAt(src, cur.a, cur.b) : fractionToggleAt(src, cur.a);
  if (r.why) { app.toast(r.why); return false; }
  commitCursorEdits(app, cur, r.edits, 'math-frac', r.caret);
  app.toast(r.action === 'frac' ? 'Converted to \\frac{...}{...}.' : 'Converted to a slash fraction.');
  return true;
}

const ROWCOL = {
  'add-row': 'Added a matrix row.',
  'remove-row': 'Removed a matrix row.',
  'add-col': 'Added a matrix column.',
  'remove-col': 'Removed a matrix column.',
};

function runMatrixResize(app, at, op) {
  const cur = activeCursor(app, at);
  if (!cur) { app.toast('Put the caret inside a matrix or cases environment first.'); return false; }
  const src = app.src(cur.f);
  if (typeof src !== 'string') return false;
  const mx = findMatrixAt(src, cur.a);
  if (!mx) { app.toast('No matrix, cases or aligned environment at the caret.'); return false; }
  const r = matrixResizeEdits(src, mx, cur.a, op);
  if (r.why) { app.toast(r.why); return false; }
  commitCursorEdits(app, cur, r.edits, 'matrix-resize', adjustPos(cur.a, r.edits));
  app.toast(ROWCOL[op].replace('matrix', mx.name) + ' (' + r.rows + '×' + r.cols + ')');
  return true;
}

register([
  {
    id: 'bibtex-format-clean',
    name: 'Format & Clean BibTeX',
    title: 'Inspect the project bibliography: format entries, find duplicate and near-duplicate entries, remove unused entries, and sort',
    synonyms: ['BibTeX cleaner', 'Clean bibliography', 'Format bibliography', 'BibTeX formatter', 'Tidy BibTeX', 'Duplicate BibTeX entries'],
    dialog: true,
    when: hasFiles,
    run: (app) => openBibCleaner(app),
  },
  {
    id: 'bibtex-sort-key',
    name: 'Sort BibTeX Entries by Citation Key',
    title: 'Sort the entries of the project .bib files alphabetically by citation key',
    synonyms: ['Sort bibliography by key', 'Sort BibTeX by key', 'Order BibTeX entries'],
    when: hasFiles,
    run: (app) => sortBibFile(app, 'key', 'asc'),
  },
  {
    id: 'bibtex-sort-author',
    name: 'Sort BibTeX Entries by Author',
    title: 'Sort the entries of the project .bib files by first author surname',
    synonyms: ['Sort bibliography by author', 'Sort BibTeX by surname'],
    when: hasFiles,
    run: (app) => sortBibFile(app, 'author', 'asc'),
  },
  {
    id: 'bibtex-sort-year',
    name: 'Sort BibTeX Entries by Year',
    title: 'Sort the entries of the project .bib files by year, oldest first',
    synonyms: ['Sort bibliography by year', 'Sort BibTeX chronologically'],
    when: hasFiles,
    run: (app) => sortBibFile(app, 'year', 'asc'),
  },
  {
    id: 'bibtex-remove-unused',
    name: 'Remove Unused BibTeX Entries',
    title: 'Remove bibliography entries that no \\cite command in the project cites',
    synonyms: ['Clean unused references', 'Delete uncited BibTeX', 'Prune bibliography'],
    when: hasFiles,
    run: (app) => removeUnusedBib(app),
  },
  {
    id: 'toggle-inline-display-math',
    name: 'Toggle Inline / Display Math',
    title: 'Turn the inline math at the caret ($...$ or \\(...\\)) into \\[...\\], or a display equation back into inline math',
    synonyms: ['Toggle display math', 'Inline to display', 'Display to inline', 'Switch math mode'],
    when: hasFiles,
    run: (app, _args, at) => runInlineDisplay(app, at, undefined),
  },
  {
    id: 'inline-to-display-math',
    name: 'Convert Inline Math to Display Equation',
    title: 'Turn the inline math at the caret ($...$ or \\(...\\)) into a display equation \\[...\\]',
    synonyms: ['Inline to display equation', 'Make display math'],
    when: hasFiles,
    run: (app, _args, at) => runInlineDisplay(app, at, 'display'),
  },
  {
    id: 'display-to-inline-math',
    name: 'Convert Display Equation to Inline Math',
    title: 'Turn the display equation at the caret (\\[...\\], $$...$$, equation, align, gather, multline) into inline $...$',
    synonyms: ['Display to inline math', 'Make inline math'],
    when: hasFiles,
    run: (app, _args, at) => runInlineDisplay(app, at, 'inline'),
  },
  {
    id: 'toggle-fraction-format',
    name: 'Toggle Fraction Format',
    title: 'Switch the fraction at the caret or in the selection between a/b and \\frac{a}{b}',
    synonyms: ['Slash to frac', 'Frac to slash', 'Convert fraction', 'Toggle frac'],
    when: hasFiles,
    run: (app, _args, at) => runFraction(app, at),
  },
  {
    id: 'insert-matrix-cases',
    name: 'Insert Matrix or Cases',
    title: 'Insert a pmatrix, bmatrix, vmatrix, Bmatrix, matrix, cases or aligned block of a chosen size at the caret',
    synonyms: ['Matrix builder', 'Insert matrix', 'Insert cases', 'Cases builder', 'New matrix'],
    dialog: true,
    when: hasFiles,
    run: (app, _args, at) => openMatrixBuilder(app, at),
  },
  {
    id: 'matrix-add-row',
    name: 'Add Matrix Row',
    title: 'Add a row below the caret row of the enclosing matrix, cases or aligned environment',
    synonyms: ['Insert matrix row', 'Add row to matrix', 'Add cases row'],
    when: hasFiles,
    run: (app, _args, at) => runMatrixResize(app, at, 'add-row'),
  },
  {
    id: 'matrix-remove-row',
    name: 'Remove Matrix Row',
    title: 'Remove the caret row of the enclosing matrix, cases or aligned environment',
    synonyms: ['Delete matrix row', 'Remove row from matrix'],
    when: hasFiles,
    run: (app, _args, at) => runMatrixResize(app, at, 'remove-row'),
  },
  {
    id: 'matrix-add-column',
    name: 'Add Matrix Column',
    title: 'Add a column after the caret column of the enclosing matrix, cases or aligned environment',
    synonyms: ['Insert matrix column', 'Add column to matrix'],
    when: hasFiles,
    run: (app, _args, at) => runMatrixResize(app, at, 'add-col'),
  },
  {
    id: 'matrix-remove-column',
    name: 'Remove Matrix Column',
    title: 'Remove the caret column of the enclosing matrix, cases or aligned environment',
    synonyms: ['Delete matrix column', 'Remove column from matrix'],
    when: hasFiles,
    run: (app, _args, at) => runMatrixResize(app, at, 'remove-col'),
  },
  {
    id: 'toggle-manuscript-review-mode',
    name: 'Toggle Manuscript Review Mode',
    title: 'Add or remove \\usepackage{setspace} \\doublespacing and \\usepackage{lineno} \\linenumbers in the preamble',
    synonyms: ['Manuscript review mode', 'Double spacing and line numbers', 'Review copy', 'Referee format'],
    kind: 'toggle',
    on: (app) => manuscriptReviewOn(app),
    when: hasFiles,
    run: (app) => toggleManuscriptReview(app),
  },
  {
    id: 'copy-all-equations',
    name: 'Copy All Equations as LaTeX',
    title: 'Copy every display equation (equation, align, gather, multline, \\[...\\]) in the project, in order, to the clipboard',
    synonyms: ['Copy equations', 'Extract equations', 'All display equations'],
    when: hasFiles,
    run: (app) => copyAllEquations(app),
  },
  {
    id: 'copy-all-theorems',
    name: 'Copy All Theorems & Claims as LaTeX',
    title: 'Copy every theorem, lemma, proposition, corollary, definition, assumption, remark and proof in the project, in order, to the clipboard',
    synonyms: ['Copy theorems', 'Extract theorems', 'All claims', 'Copy proofs'],
    when: hasFiles,
    run: (app) => copyAllTheorems(app),
  },
]);

function copyAllTheorems(app) { return copyAllClaims(app); }

export const methods = {};
