// Power-user UI/UX wave 68 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. Probability & distribution notation (src/ui/prob68.js)
// 2. tcolorbox callouts (src/ui/box68.js)
// 3. subfiles / standalone structure (src/ui/subf68.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertProbabilityExpressionEdits, insertDistributionNotationEdits, openProbabilityNotationAudit } from '../ui/prob68.js';
import { insertTcolorboxCalloutEdits, cycleTcolorboxStyleEdits, openTcolorboxAudit } from '../ui/box68.js';
import { insertSubfilesChildPreambleEdits, insertSubfileIncludeEdits, openSubfilesAudit } from '../ui/subf68.js';

const hasFiles = (app) => !!(app && app.files && app.files.size);
const OPEN_FIRST = 'Open a document first.';
function toast(app, msg) { if (app && app.toast) app.toast(msg); }

function commitEdits(app, cur, edits, kind, explicit, sel) {
  const f = cur ? cur.f : (app.cur || app.main);
  const list = edits
    .filter((e) => e && !(e.s === e.e && !e.t))
    .map((e) => ({ f: e.main ? app.main : (e.f || f), s: e.s, e: e.e, t: e.t }));
  if (!list.length) return false;
  list.sort((x, y) => (x.f === y.f ? x.s - y.s : String(x.f).localeCompare(String(y.f))));
  let next = null;
  if (cur && !cur.fromSource) {
    if (sel) next = { f, selA: sel.a, selB: sel.b };
    else if (explicit != null) next = { f, p: explicit, bias: -1 };
  }
  app.closeGroup();
  app.commit(list, next, kind);
  app.closeGroup();
  if (cur && cur.fromSource && app.cm) {
    const doc = app.cm.getDoc();
    const n = doc.getValue().length;
    if (sel) doc.setSelection(doc.posFromIndex(Math.min(sel.a, n)), doc.posFromIndex(Math.min(sel.b, n)));
    else if (explicit != null) doc.setCursor(doc.posFromIndex(Math.min(explicit, n)));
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

// ---- 1. Probability & distribution notation -----------------------------------------------------

function runProbability(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const [a, b] = range(ctx);
  const res = insertProbabilityExpressionEdits(ctx.src, a, b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-probability-expression', res.pos, res.sel)) return false;
  toast(app, 'Inserted \\Pr\\left( ... \\right)' + (res.wrapped ? ' in $...$.' : '.'));
  return true;
}

function runDistribution(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const [a, b] = range(ctx);
  const res = insertDistributionNotationEdits(ctx.src, a, b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-distribution-notation', res.pos, res.sel)) return false;
  toast(app, 'Inserted ' + res.variable + ' \\sim \\mathcal{N}(\\mu, \\sigma^2)' + (res.wrapped ? ' in $...$.' : '.'));
  return true;
}

function runAuditProbability(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openProbabilityNotationAudit(app, ctx.f, ctx.src);
}

// ---- 2. tcolorbox callouts ----------------------------------------------------------------------

function runCallout(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const [a, b] = range(ctx);
  const sameFile = ctx.f === app.main;
  const mainSrc = app.src(app.main);
  const res = insertTcolorboxCalloutEdits(ctx.src, a, b, typeof mainSrc === 'string' ? mainSrc : ctx.src, sameFile || typeof mainSrc !== 'string');
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-tcolorbox-callout', res.pos, res.sel)) return false;
  toast(app, 'Inserted tcolorbox callout' + (res.addedPackage ? ' and added \\usepackage[most]{tcolorbox}.' : '.'));
  return true;
}

function runCycleBox(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const [a, b] = range(ctx);
  const res = cycleTcolorboxStyleEdits(ctx.src, a, b);
  if (res.error) { toast(app, 'Place the caret inside a tcolorbox environment.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-tcolorbox-style', null)) return false;
  toast(app, 'tcolorbox style: ' + res.from + ' → ' + res.style + '.');
  return true;
}

function runAuditBoxes(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const mainSrc = app.src(app.main);
  return openTcolorboxAudit(app, ctx.f, typeof mainSrc === 'string' ? mainSrc : ctx.src, ctx.src);
}

// ---- 3. subfiles / standalone structure ---------------------------------------------------------

function runChildPreamble(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const [a, b] = range(ctx);
  const res = insertSubfilesChildPreambleEdits(ctx.src, a, b, app.main);
  if (res.error === 'hasclass') { toast(app, 'This file already has a \\documentclass.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-subfiles-child-preamble', null)) return false;
  toast(app, 'Inserted \\documentclass[' + res.main + ']{subfiles} child preamble' + (res.addedEnd ? ' and \\end{document}.' : '.'));
  return true;
}

function runSubfileInclude(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const [a, b] = range(ctx);
  const res = insertSubfileIncludeEdits(ctx.src, a, b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-subfile-include', res.pos)) return false;
  toast(app, res.target ? 'Inserted \\subfile{' + res.target + '}.' : 'Inserted \\subfile{}; type the child file name.');
  return true;
}

function runAuditSubfiles(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openSubfilesAudit(app, ctx.f);
}

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  {
    id: 'insert-probability-expression',
    name: 'Insert Probability Expression',
    title: 'Insert \\Pr\\left( ... \\right) at the caret (wrapping the selection), inside $...$ when outside math mode',
    synonyms: ['Probability Pr Scaffold', 'Pr with Sized Parentheses', 'Insert Pr Notation'],
    when: hasFiles,
    run: (app, _args, at) => runProbability(app, at),
  },
  {
    id: 'insert-distribution-notation',
    name: 'Insert Distribution Notation',
    title: 'Insert X \\sim \\mathcal{N}(\\mu, \\sigma^2) at the caret (a selected name becomes the random variable), inside $...$ when outside math mode',
    synonyms: ['Normal Distribution Statement', 'Random Variable Distributed As', 'X sim Normal Scaffold'],
    when: hasFiles,
    run: (app, _args, at) => runDistribution(app, at),
  },
  {
    id: 'audit-probability-and-distribution-notation',
    name: 'Audit Probability & Distribution Notation',
    title: 'Check for plain P( or Pr( used as a probability in math, \\Pr with unsized parentheses, \\sim outside math, and italic distribution names after \\sim, with Jump buttons (read-only)',
    synonyms: ['Plain P Probability Audit', 'Sim Outside Math Check', 'Probability Notation Check'],
    when: hasFiles,
    run: (app, _args, at) => runAuditProbability(app, at),
  },
  {
    id: 'insert-tcolorbox-callout',
    name: 'Insert tcolorbox Callout',
    title: 'Insert a tcolorbox environment at the caret (wrapping the selection), adding \\usepackage[most]{tcolorbox} to the preamble when it is missing',
    synonyms: ['Coloured Callout Environment', 'Shaded Note Callout', 'Insert tcolorbox Environment'],
    when: hasFiles,
    run: (app, _args, at) => runCallout(app, at),
  },
  {
    id: 'cycle-tcolorbox-style',
    name: 'Cycle tcolorbox Style',
    title: 'Cycle the enclosing tcolorbox options through plain → [colback=blue!5!white] → [colback=blue!5!white,breakable] → plain',
    synonyms: ['tcolorbox Options Cycle', 'Callout Style Cycle', 'Breakable Coloured Callout Cycle'],
    when: hasFiles,
    run: (app, _args, at) => runCycleBox(app, at),
  },
  {
    id: 'audit-tcolorbox-callouts',
    name: 'Audit tcolorbox Callouts',
    title: 'Check for tcolorbox used without the tcolorbox package and unbalanced tcolorbox environments, with Jump buttons (read-only)',
    synonyms: ['tcolorbox Package Audit', 'Unbalanced tcolorbox Audit', 'Callout Environment Check'],
    when: hasFiles,
    run: (app, _args, at) => runAuditBoxes(app, at),
  },
  {
    id: 'insert-subfiles-child-preamble',
    name: 'Insert subfiles Child Preamble',
    title: 'At the top of a file without \\documentclass, insert \\documentclass[<main>]{subfiles} and \\begin{document} (main from the selection or the project main file), adding \\end{document} when missing',
    synonyms: ['subfiles Child Document Start', 'Child File Preamble Scaffold', 'Subfiles Class for Chapter File'],
    when: hasFiles,
    run: (app, _args, at) => runChildPreamble(app, at),
  },
  {
    id: 'insert-subfile-include',
    name: 'Insert \\subfile Include',
    title: 'Insert \\subfile{...} at the caret, using the selected file name (dropping .tex), or \\subfile{} with the caret inside the braces',
    synonyms: ['Subfiles Include Command', 'Add subfile Directive', 'Include Chapter via subfiles'],
    when: hasFiles,
    run: (app, _args, at) => runSubfileInclude(app, at),
  },
  {
    id: 'audit-subfiles-and-standalone',
    name: 'Audit subfiles & standalone Structure',
    title: 'Check for the subfiles class without \\usepackage{subfiles} in the main file, a missing or unknown main-file option, \\subfile targets that look wrong or are missing, and duplicate \\documentclass, with Jump buttons (read-only)',
    synonyms: ['subfiles Package Audit', 'Subfile Target Check', 'Child File Structure Audit'],
    when: hasFiles,
    run: (app, _args, at) => runAuditSubfiles(app, at),
  },
]);

export const methods = {};
