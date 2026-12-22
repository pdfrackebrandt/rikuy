// Power-user UI/UX wave 62 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. Econometrics & Statistical Notation Ergonomics (src/ui/statnot62.js):
//    - Insert Expectation or Variance Operator
//    - Insert Hypothesis Test Pair
//    - Audit Math Operators & Roman Text (read-only)
// 2. Page Geometry, Spacing & Break Control Ergonomics (src/ui/layout62.js):
//    - Insert Landscape Wide Float Block
//    - Insert \clearpage or Toggle \newpage Divider
//    - Audit Manual Spacing & Page Breaks (read-only)
// 3. Paths & Bibliography Setup Hygiene (src/ui/buildhyg62.js):
//    - Insert \graphicspath Preamble Directive
//    - Insert BibLaTeX or natbib Print Block
//    - Audit Bibliography Setup & Paths (read-only)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import {
  insertExpectationOperatorEdits,
  insertHypothesisTestPairEdits,
  openMathOperatorsAudit,
} from '../ui/statnot62.js';
import {
  insertLandscapeBlockEdits,
  insertOrTogglePageDividerEdits,
  openSpacingPagebreaksAudit,
} from '../ui/layout62.js';
import {
  insertGraphicspathEdits,
  insertBibliographyPrintEdits,
  openBibliographySetupAudit,
} from '../ui/buildhyg62.js';

const hasFiles = (app) => !!(app && app.files && app.files.size);
const OPEN_FIRST = 'Open a document first.';
function toast(app, msg) { if (app && app.toast) app.toast(msg); }

function commitEdits(app, cur, edits, kind, explicit, sel) {
  const f = cur ? cur.f : (app.cur || app.main);
  const list = edits.filter((e) => e && !(e.s === e.e && !e.t)).map((e) => ({ f: e.f || f, s: e.s, e: e.e, t: e.t }));
  if (!list.length) return false;
  list.sort((x, y) => (x.f === y.f ? x.s - y.s : String(x.f).localeCompare(String(y.f))));
  const pos = explicit != null ? explicit : null;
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

function mapEdits(f, edits) {
  return edits.map((e) => ({ f, s: e.s, e: e.e, t: e.t }));
}

// ---- 1. Econometrics & Statistical Notation Ergonomics -------------------------------------------

function runInsertExpectation(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertExpectationOperatorEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  commitEdits(app, ctx.cur, mapEdits(ctx.f, res.edits), 'insert-expectation-or-variance-operator', null, res.sel);
  toast(app, 'Inserted conditional expectation \\mathbb{E}[' + res.target + ' \\mid X]' + (res.inMath ? '.' : ' in inline math.'));
  return true;
}

function runInsertHypothesisPair(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertHypothesisTestPairEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  commitEdits(app, ctx.cur, mapEdits(ctx.f, res.edits), 'insert-hypothesis-test-pair', null, res.sel);
  toast(app, res.inMath ? 'Inserted inline hypothesis test pair H_0 / H_1.' : 'Inserted hypothesis test pair H_0 / H_1 in align*.');
  return true;
}

function runAuditMathOperators(app, at) {
  const ctx = ctxOf(app, at);
  return openMathOperatorsAudit(app, ctx ? ctx.f : null);
}

// ---- 2. Page Geometry, Spacing & Break Control Ergonomics ----------------------------------------

function runInsertLandscape(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertLandscapeBlockEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  commitEdits(app, ctx.cur, mapEdits(ctx.f, res.edits), 'insert-landscape-wide-float-block', null, res.sel);
  toast(app, res.wrapped ? 'Wrapped the selection in a landscape block.' : 'Inserted a landscape block (needs \\usepackage{pdflscape}).');
  return true;
}

function runPageDivider(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertOrTogglePageDividerEdits(ctx.src, ctx.cur.a);
  commitEdits(app, ctx.cur, mapEdits(ctx.f, res.edits), 'insert-clearpage-or-newpage-divider', res.caret);
  toast(app, res.toggled ? 'Toggled \\' + res.from + ' to \\' + res.to + '.' : 'Inserted \\clearpage divider.');
  return true;
}

function runAuditSpacing(app, at) {
  const ctx = ctxOf(app, at);
  return openSpacingPagebreaksAudit(app, ctx ? ctx.f : null);
}

// ---- 3. Paths & Bibliography Setup Hygiene -------------------------------------------------------

function runInsertGraphicspath(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertGraphicspathEdits(ctx.src, ctx.cur.a);
  if (res.skipped) {
    toast(app, '\\graphicspath is already set (line ' + res.existingLine + ').');
    return true;
  }
  commitEdits(app, ctx.cur, mapEdits(ctx.f, res.edits), 'insert-graphicspath-preamble-directive', res.caret);
  toast(app, res.inPreamble ? 'Inserted \\graphicspath{{figures/}{tables/}} before \\begin{document}.' : 'Inserted \\graphicspath{{figures/}{tables/}} at the caret.');
  return true;
}

function runInsertBibPrint(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertBibliographyPrintEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  commitEdits(app, ctx.cur, mapEdits(ctx.f, res.edits), 'insert-biblatex-or-natbib-print-block', res.sel ? null : res.caret, res.sel);
  toast(app, res.biblatex ? 'Inserted \\printbibliography (biblatex).' : 'Inserted \\bibliographystyle{aer} and \\bibliography{references}.');
  return true;
}

function runAuditBibSetup(app, at) {
  const ctx = ctxOf(app, at);
  return openBibliographySetupAudit(app, ctx ? ctx.f : null);
}

register([
  {
    id: 'insert-expectation-or-variance-operator',
    name: 'Insert Expectation or Variance Operator',
    title: 'Insert a conditional expectation \\mathbb{E}\\left[ Y \\mid X \\right] at the caret (a selection becomes the target), wrapped in $...$ outside math mode',
    synonyms: ['Conditional Expectation Scaffold', 'Insert E[Y|X] Operator', 'Expectation Operator'],
    when: hasFiles,
    run: (app, _args, at) => runInsertExpectation(app, at),
  },
  {
    id: 'insert-hypothesis-test-pair',
    name: 'Insert Hypothesis Test Pair',
    title: 'Insert a null/alternative hypothesis pair H_0: \\beta = 0 vs. H_1: \\beta \\neq 0 (in align* outside math mode, inline inside math)',
    synonyms: ['Null and Alternative Hypothesis', 'H0 H1 Test Scaffold', 'Hypothesis Pair'],
    when: hasFiles,
    run: (app, _args, at) => runInsertHypothesisPair(app, at),
  },
  {
    id: 'audit-math-operators-and-roman-text',
    name: 'Audit Math Operators & Roman Text',
    title: 'Audit math mode for bare multi-letter identifiers (Var, Cov, Corr, plim, argmin, OLS, IV, ATE, ...) written without \\operatorname, \\text or \\mathrm, with Jump buttons',
    synonyms: ['Bare Math Operator Audit', 'Check Upright Operators in Math', 'Roman Text in Math Audit'],
    when: hasFiles,
    run: (app, _args, at) => runAuditMathOperators(app, at),
  },
  {
    id: 'insert-landscape-wide-float-block',
    name: 'Insert Landscape Wide Float Block',
    title: 'Insert a pdflscape \\begin{landscape} ... \\end{landscape} wrapper for a wide table or figure at the caret, wrapping the selection if there is one',
    synonyms: ['Landscape Wrapper', 'Wide Float Landscape Block', 'pdflscape Landscape Block'],
    when: hasFiles,
    run: (app, _args, at) => runInsertLandscape(app, at),
  },
  {
    id: 'insert-clearpage-or-newpage-divider',
    name: 'Insert \\clearpage or Toggle \\newpage Divider',
    title: 'Toggle \\newpage on the caret line to \\clearpage (and back), or insert a \\clearpage divider at the caret',
    synonyms: ['Page Break Divider', 'Toggle Newpage Clearpage', 'Insert Clearpage'],
    when: hasFiles,
    run: (app, _args, at) => runPageDivider(app, at),
  },
  {
    id: 'audit-manual-spacing-and-pagebreaks',
    name: 'Audit Manual Spacing & Page Breaks',
    title: 'Audit negative \\vspace, stacked or prose \\\\, excessive \\newpage/\\pagebreak, and whether geometry or setspace is loaded, with Jump buttons',
    synonyms: ['Spacing Hack Audit', 'Manual Page Break Audit', 'Check Vspace and Line Breaks'],
    when: hasFiles,
    run: (app, _args, at) => runAuditSpacing(app, at),
  },
  {
    id: 'insert-graphicspath-preamble-directive',
    name: 'Insert \\graphicspath Preamble Directive',
    title: 'Insert \\graphicspath{{figures/}{tables/}} right before \\begin{document} (at the caret if there is none), skipping if \\graphicspath already exists',
    synonyms: ['Graphics Path Directive', 'Set Figure Folders Path', 'Add graphicspath'],
    when: hasFiles,
    run: (app, _args, at) => runInsertGraphicspath(app, at),
  },
  {
    id: 'insert-biblatex-or-natbib-print-block',
    name: 'Insert BibLaTeX or natbib Print Block',
    title: 'Insert \\printbibliography when biblatex is loaded, otherwise \\bibliographystyle{aer} + \\bibliography{references}, at the caret',
    synonyms: ['Print Bibliography Block', 'Insert References List Block', 'Bibliography Print Commands'],
    when: hasFiles,
    run: (app, _args, at) => runInsertBibPrint(app, at),
  },
  {
    id: 'audit-bibliography-setup-and-paths',
    name: 'Audit Bibliography Setup & Paths',
    title: 'Audit natbib + biblatex conflicts, citations without a bibliography print command, .bib extensions in \\bibliography{...}, and duplicate \\graphicspath, with Jump buttons',
    synonyms: ['Bibliography Setup Audit', 'Check Citation Setup', 'Graphics Path Duplicate Audit'],
    when: hasFiles,
    run: (app, _args, at) => runAuditBibSetup(app, at),
  },
]);

export const methods = {};
