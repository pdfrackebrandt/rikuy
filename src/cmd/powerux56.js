// Power-user UI/UX wave 56 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. Appendix & Robustness Scaffolds (src/ui/appendix56.js):
//    - Insert Online Appendix Divider
//    - Insert Robustness Checks Skeleton
//    - Audit Appendix Numbering & References (read-only)
// 2. Preamble Macro & Package Hygiene (src/ui/preamble56.js):
//    - Insert Common Econ & Math Macros
//    - Sort \usepackage Declarations (Hyperref-Safe)
//    - Audit Preamble Packages & Load Order (read-only)
// 3. Manuscript Submission Readiness (src/ui/submit56.js):
//    - Insert Abstract & Title Block Scaffold
//    - Strip LaTeX Comments to Clean Copy
//    - Audit Submission Readiness Checklist (read-only)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import {
  insertOnlineAppendixDividerEdits,
  insertRobustnessChecksSkeletonEdits,
  openAppendixAudit,
} from '../ui/appendix56.js';
import {
  insertCommonEconMathMacrosEdits,
  sortUsepackageDeclarationsEdits,
  openPreambleAudit,
} from '../ui/preamble56.js';
import {
  insertAbstractAndTitleBlockEdits,
  stripLatexCommentsEdits,
  openSubmissionReadinessAudit,
} from '../ui/submit56.js';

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

// ---- 1. Appendix & Robustness --------------------------------------------------------------------

function runOnlineAppendixDivider(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertOnlineAppendixDividerEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  commitEdits(app, ctx.cur, mapEdits(ctx.f, res.edits), 'insert-online-appendix-divider', null, res.sel);
  toast(app, res.hadAppendix
    ? 'Inserted appendix counter resets & section (kept existing \\appendix above).'
    : 'Inserted online appendix divider with A1-style table/figure counters.');
  return true;
}

function runRobustnessSkeleton(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertRobustnessChecksSkeletonEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  commitEdits(app, ctx.cur, mapEdits(ctx.f, res.edits), 'insert-robustness-checks-skeleton', null, res.sel);
  toast(app, 'Inserted Robustness Checks skeleton (Alternative Specifications, Subsample Stability, Placebo Tests).');
  return true;
}

function runAuditAppendix(app, at) {
  const ctx = ctxOf(app, at);
  return openAppendixAudit(app, ctx ? ctx.f : null);
}

// ---- 2. Preamble Macro & Package Hygiene ---------------------------------------------------------

function runInsertEconMacros(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertCommonEconMathMacrosEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!res.edits.length) {
    toast(app, 'All 8 common econ/math macros are already defined.');
    return true;
  }
  commitEdits(app, ctx.cur, mapEdits(ctx.f, res.edits), 'insert-common-econ-math-macros', res.caret);
  const skipNote = res.skipped.length ? ' (skipped ' + res.skipped.length + ' already defined)' : '';
  toast(app, 'Added ' + res.added.length + ' econ/math macro' + (res.added.length === 1 ? '' : 's') + skipNote + '.');
  return true;
}

function runSortUsepackage(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = sortUsepackageDeclarationsEdits(ctx.src);
  if (!res.changed) {
    toast(app, 'Preamble \\usepackage declarations are already sorted.');
    return true;
  }
  commitEdits(app, ctx.cur, mapEdits(ctx.f, res.edits), 'sort-usepackage-declarations');
  toast(app, 'Sorted ' + res.count + ' \\usepackage declarations (hyperref -> cleveref pinned at end).');
  return true;
}

function runAuditPreamble(app, at) {
  const ctx = ctxOf(app, at);
  return openPreambleAudit(app, ctx ? ctx.f : null);
}

// ---- 3. Manuscript Submission Readiness ----------------------------------------------------------

function runInsertAbstractTitle(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertAbstractAndTitleBlockEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.skippedAll) {
    toast(app, 'Title block, \\maketitle, and abstract are already present.');
    return true;
  }
  commitEdits(app, ctx.cur, mapEdits(ctx.f, res.edits), 'insert-abstract-and-title-block', null, res.sel);
  toast(app, res.movedToBody
    ? 'Inserted title & abstract scaffold right after \\begin{document}.'
    : 'Inserted title & abstract scaffold.');
  return true;
}

function runStripComments(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = stripLatexCommentsEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!res.stripped) {
    toast(app, 'No LaTeX comments to strip in ' + res.scope + '.');
    return true;
  }
  commitEdits(app, ctx.cur, mapEdits(ctx.f, res.edits), 'strip-latex-comments-to-clean-copy', res.caret);
  toast(app, 'Stripped ' + res.stripped + ' comment' + (res.stripped === 1 ? '' : 's')
    + ' (' + res.linesRemoved + ' line' + (res.linesRemoved === 1 ? '' : 's')
    + ', ' + res.inlineRemoved + ' inline) from ' + res.scope + '.');
  return true;
}

function runAuditSubmission(app, at) {
  const ctx = ctxOf(app, at);
  return openSubmissionReadinessAudit(app, ctx ? ctx.f : null);
}

register([
  {
    id: 'insert-online-appendix-divider',
    name: 'Insert Online Appendix Divider',
    title: 'Insert \\clearpage, \\appendix (unless already above caret), A1-style table/figure counter resets, and \\section{Online Appendix}',
    synonyms: ['Online Appendix Divider', 'Appendix Counter Reset', 'Start Online Appendix'],
    when: hasFiles,
    run: (app, _args, at) => runOnlineAppendixDivider(app, at),
  },
  {
    id: 'insert-robustness-checks-skeleton',
    name: 'Insert Robustness Checks Skeleton',
    title: 'Insert a Robustness Checks subsection with Alternative Specifications, Subsample Stability, and Placebo Tests subsubsections',
    synonyms: ['Robustness Checks Scaffold', 'Placebo and Subsample Section', 'Empirical Robustness Section'],
    when: hasFiles,
    run: (app, _args, at) => runRobustnessSkeleton(app, at),
  },
  {
    id: 'audit-appendix-numbering-and-refs',
    name: 'Audit Appendix Numbering & References',
    title: 'Audit \\appendix presence, table/figure counter resets, unreferenced appendix labels, and broken references with Jump buttons',
    synonyms: ['Appendix Numbering Audit', 'Check Appendix Labels and Refs', 'Appendix Counter Check'],
    when: hasFiles,
    run: (app, _args, at) => runAuditAppendix(app, at),
  },
  {
    id: 'insert-common-econ-math-macros',
    name: 'Insert Common Econ & Math Macros',
    title: 'Insert standard economics/math macros (\\E, \\Var, \\Cov, \\R, \\N, \\ind, \\argmin, \\argmax) before \\begin{document}, skipping already-defined macros',
    synonyms: ['Econ Math Macros', 'Expectation Variance Macros', 'Insert Standard Math Operators'],
    when: hasFiles,
    run: (app, _args, at) => runInsertEconMacros(app, at),
  },
  {
    id: 'sort-usepackage-declarations',
    name: 'Sort \\usepackage Declarations (Hyperref-Safe)',
    title: 'Alphabetize contiguous \\usepackage lines in the preamble while keeping hyperref and cleveref pinned at the end in safe load order',
    synonyms: ['Alphabetize Usepackage Lines', 'Sort Preamble Usepackage', 'Order LaTeX Packages Safely'],
    when: hasFiles,
    run: (app, _args, at) => runSortUsepackage(app, at),
  },
  {
    id: 'audit-preamble-packages-and-order',
    name: 'Audit Preamble Packages & Load Order',
    title: 'Check the preamble for duplicate \\usepackage declarations, cleveref/hyperref load-order errors, and math environments used without amsmath/mathtools',
    synonyms: ['Preamble Load Order Audit', 'Check Hyperref Cleveref Order', 'Duplicate Usepackage Audit'],
    when: hasFiles,
    run: (app, _args, at) => runAuditPreamble(app, at),
  },
  {
    id: 'insert-abstract-and-title-block',
    name: 'Insert Abstract & Title Block Scaffold',
    title: 'Insert \\title, \\author, \\date{\\today}, \\maketitle, and \\begin{abstract} scaffold at caret (or after \\begin{document} if in preamble), skipping existing pieces',
    synonyms: ['Title and Abstract Scaffold', 'Insert Title Maketitle Abstract', 'Manuscript Front Matter'],
    when: hasFiles,
    run: (app, _args, at) => runInsertAbstractTitle(app, at),
  },
  {
    id: 'strip-latex-comments-to-clean-copy',
    name: 'Strip LaTeX Comments to Clean Copy',
    title: 'Strip % comments from the selection (or whole document), preserving escaped \\% and % !TeX / % !BIB magic directives without leaving blank-line runs',
    synonyms: ['Clean Copy Strip Comments', 'Remove Percent Comments Safely', 'Strip TeX Comments'],
    when: hasFiles,
    run: (app, _args, at) => runStripComments(app, at),
  },
  {
    id: 'audit-submission-readiness-checklist',
    name: 'Audit Submission Readiness Checklist',
    title: 'Run a 5-point manuscript readiness checklist: TODO/FIXME/XXX markers, empty \\cite/\\ref, environment balance, abstract word count (>150w), and [draft] options',
    synonyms: ['Manuscript Readiness Checklist', 'Submission Pre-Flight Audit', 'Check Abstract Words and TODOs'],
    when: hasFiles,
    run: (app, _args, at) => runAuditSubmission(app, at),
  },
]);

export const methods = {};
