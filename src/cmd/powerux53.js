// Power-user UI/UX wave 53 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. Econometric / Regression Specification & Identification (src/ui/regspec53.js):
//    - Insert Econometric Regression Equation Scaffold
//    - Insert IV / 2SLS First & Second Stage System
//    - Audit Numbered Equations: Labels & References (read-only)
// 2. Figures, Subfigures & Graphics Hygiene (src/ui/figergo53.js):
//    - Insert Two-Panel Subfigure Layout
//    - Cycle \includegraphics Width Preset
//    - Audit Figures: Graphics Paths, Captions & Labels (read-only)
// 3. List, Enumerate & Itemize Ergonomics (src/ui/listergo53.js):
//    - Cycle List Environment (itemize / enumerate / description)
//    - Sort Enclosing List Items Alphabetically
//    - Toggle Selected Lines vs. itemize List
// Every document mutation is one atomic Undo step.
//
// Collision renames (the proposed IDs were already registered by earlier waves):
//    cycle-includegraphics-width      -> cycle-includegraphics-width-presets (wave 35 owns the former)
//    cycle-list-environment-type      -> cycle-list-environment-kind (wave 42 owns the former)
//    sort-list-items-alphabetically   -> sort-enclosing-list-items-alphabetically (wave 42 owns the former)

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertRegressionSpecEdits, insertIvFirstStageEdits, openEquationLabelAudit } from '../ui/regspec53.js';
import { insertTwoPanelSubfigureEdits, cycleIncludegraphicsWidth53Edit, openFiguresGraphicsAudit } from '../ui/figergo53.js';
import { cycleListEnvironment53Edit, sortListItems53Edit, convertLinesToItemize53Edit } from '../ui/listergo53.js';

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
  const list = edits
    .filter((e) => e && !(e.s === e.e && !e.t))
    .map((e) => ({ f: e.main ? app.main : (e.f || f), s: e.s, e: e.e, t: e.t }));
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

function range(ctx) { return [Math.min(ctx.cur.a, ctx.cur.b), Math.max(ctx.cur.a, ctx.cur.b)]; }

// ---- 1. Regression specifications ----------------------------------------------------------------

function runInsertRegressionSpec(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const mainSrc = app.src(app.main);
  if (typeof mainSrc !== 'string') { toast(app, OPEN_FIRST); return false; }
  const [a, b] = range(ctx);
  const r = insertRegressionSpecEdits(mainSrc, ctx.src, ctx.f === app.main, a, b);
  if (r.error === 'in-preamble') { toast(app, 'Place the caret in the document body to insert a regression equation.'); return false; }
  commitEdits(app, ctx.cur, r.edits, 'insert-regression-spec-equation', r.pos);
  toast(app, 'Inserted regression equation scaffold (' + r.labels[0] + ').');
  return true;
}

function runInsertIvFirstStage(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const mainSrc = app.src(app.main);
  if (typeof mainSrc !== 'string') { toast(app, OPEN_FIRST); return false; }
  const [a, b] = range(ctx);
  const r = insertIvFirstStageEdits(mainSrc, ctx.src, ctx.f === app.main, a, b);
  if (r.error === 'in-preamble') { toast(app, 'Place the caret in the document body to insert an IV system.'); return false; }
  commitEdits(app, ctx.cur, r.edits, 'insert-iv-first-stage-system', r.pos);
  toast(app, 'Inserted IV first/second stage system (' + r.first + ', ' + r.second + ')' + (r.added.length ? ' and added amsmath.' : '.'));
  return true;
}

function runAuditEquations(app, at) {
  const cur = activeCursor(app, at);
  return openEquationLabelAudit(app, cur ? cur.f : app.main);
}

// ---- 2. Figures ----------------------------------------------------------------------------------

function runInsertTwoPanel(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const mainSrc = app.src(app.main);
  if (typeof mainSrc !== 'string') { toast(app, OPEN_FIRST); return false; }
  const [a, b] = range(ctx);
  const r = insertTwoPanelSubfigureEdits(mainSrc, ctx.src, ctx.f === app.main, a, b);
  if (r.error === 'in-preamble') { toast(app, 'Place the caret in the document body to insert a two-panel figure.'); return false; }
  commitEdits(app, ctx.cur, r.edits, 'insert-two-panel-subfigure-scaffold', null, r.sel);
  toast(app, 'Inserted two-panel subfigure layout (' + r.label + ')' + (r.added.length ? ' and added ' + r.added.join(' + ') + '.' : '.'));
  return true;
}

function runCycleGraphicsWidth(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const [a, b] = range(ctx);
  const r = cycleIncludegraphicsWidth53Edit(ctx.src, a, b);
  if (r.error) { toast(app, r.error); return false; }
  commitEdits(app, ctx.cur, r.edits, 'cycle-includegraphics-width-presets', r.caret);
  toast(app, 'Set \\includegraphics width to ' + r.nextWidth + '.');
  return true;
}

function runAuditFigures(app, at) {
  const cur = activeCursor(app, at);
  return openFiguresGraphicsAudit(app, cur ? cur.f : app.main);
}

// ---- 3. Lists ------------------------------------------------------------------------------------

function runCycleList(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const r = cycleListEnvironment53Edit(ctx.src, ctx.cur.a);
  if (r.error) { toast(app, r.error); return false; }
  commitEdits(app, ctx.cur, r.edits, 'cycle-list-environment-kind');
  toast(app, 'Switched ' + r.from + ' to ' + r.to + '.');
  return true;
}

function runSortList(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const r = sortListItems53Edit(ctx.src, ctx.cur.a);
  if (r.error) { toast(app, r.error); return false; }
  commitEdits(app, ctx.cur, r.edits, 'sort-enclosing-list-items-alphabetically');
  toast(app, 'Sorted ' + r.count + ' list items alphabetically.');
  return true;
}

function runLinesItemize(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const [a, b] = range(ctx);
  const r = convertLinesToItemize53Edit(ctx.src, a, b);
  if (r.error) { toast(app, r.error); return false; }
  commitEdits(app, ctx.cur, r.edits, 'convert-lines-to-itemize-list', r.pos);
  toast(app, r.mode === 'wrapped' ? 'Turned ' + r.count + ' line' + (r.count === 1 ? '' : 's') + ' into an itemize list.' : 'Unwrapped ' + r.env + ' back to plain lines.');
  return true;
}

register([
  {
    id: 'insert-regression-spec-equation',
    name: 'Insert Econometric Regression Equation Scaffold',
    title: 'Insert a numbered equation with a two-way fixed-effects regression specification and a unique eq:spec label',
    synonyms: ['Regression Equation', 'Econometric Specification', 'Fixed Effects Equation', 'TWFE Specification'],
    when: hasFiles,
    run: (app, _args, at) => runInsertRegressionSpec(app, at),
  },
  {
    id: 'insert-iv-first-stage-system',
    name: 'Insert IV / 2SLS First & Second Stage System',
    title: 'Insert an align block with first-stage and second-stage IV equations, unique eq:firststage / eq:secondstage labels, adding amsmath if missing',
    synonyms: ['IV System', '2SLS Stages', 'Instrumental Variables Equations', 'First Stage Second Stage'],
    when: hasFiles,
    run: (app, _args, at) => runInsertIvFirstStage(app, at),
  },
  {
    id: 'audit-equation-labels-and-refs',
    name: 'Audit Numbered Equations: Labels & References',
    title: 'Scan numbered equation, align, gather and multline environments for missing \\label and labels never referenced (read-only)',
    synonyms: ['Equation Label Audit', 'Unreferenced Equations', 'Missing Equation Labels', 'Check Equation References'],
    when: hasFiles,
    run: (app, _args, at) => runAuditEquations(app, at),
  },
  {
    id: 'insert-two-panel-subfigure-scaffold',
    name: 'Insert Two-Panel Subfigure Layout',
    title: 'Insert a figure float with two side-by-side 0.48\\textwidth subfigure panels and unique labels, adding graphicx and subcaption if missing',
    synonyms: ['Two Panel Figure', 'Side by Side Panels', 'Subfigure Layout', 'Panel Figure Scaffold'],
    when: hasFiles,
    run: (app, _args, at) => runInsertTwoPanel(app, at),
  },
  {
    id: 'cycle-includegraphics-width-presets',
    name: 'Cycle \\includegraphics Width Preset',
    title: 'Cycle the \\includegraphics at the caret or in the enclosing figure through 0.5, 0.75, 0.9\\textwidth, \\linewidth and \\textwidth, keeping other options',
    synonyms: ['Graphics Width Preset', 'Cycle Image Width', 'Resize Graphic', 'Includegraphics Width Cycle'],
    when: hasFiles,
    run: (app, _args, at) => runCycleGraphicsWidth(app, at),
  },
  {
    id: 'audit-figures-graphics-and-captions',
    name: 'Audit Figures: Graphics Paths, Captions & Labels',
    title: 'Scan figure, figure* and wrapfigure floats for missing graphics, captions, fig: labels, unreferenced labels and absolute graphics paths (read-only)',
    synonyms: ['Figure Graphics Audit', 'Missing Figure Caption', 'Absolute Graphics Path', 'Unreferenced Figures'],
    when: hasFiles,
    run: (app, _args, at) => runAuditFigures(app, at),
  },
  {
    id: 'cycle-list-environment-kind',
    name: 'Cycle List Environment (itemize / enumerate / description)',
    title: 'Cycle the enclosing list environment from itemize to enumerate to description and back, updating \\begin and \\end together',
    synonyms: ['Cycle List Kind', 'Rotate List Environment', 'Itemize Enumerate Description', 'Switch List Kind'],
    when: hasFiles,
    run: (app, _args, at) => runCycleList(app, at),
  },
  {
    id: 'sort-enclosing-list-items-alphabetically',
    name: 'Sort Enclosing List Items Alphabetically',
    title: 'Sort the top-level \\item blocks of the enclosing list alphabetically by visible text, keeping multi-line items and nested lists intact',
    synonyms: ['Alphabetize Enclosing List', 'Sort Enclosing List A to Z', 'Order List Items'],
    when: hasFiles,
    run: (app, _args, at) => runSortList(app, at),
  },
  {
    id: 'convert-lines-to-itemize-list',
    name: 'Toggle Selected Lines vs. itemize List',
    title: 'Turn the selected lines into an itemize list, or unwrap the enclosing itemize / enumerate back to plain lines',
    synonyms: ['Lines to Itemize List', 'Toggle Itemize', 'Unwrap Itemize to Lines', 'Selected Lines to List'],
    when: hasFiles,
    run: (app, _args, at) => runLinesItemize(app, at),
  },
]);

export const methods = {};
