// Power-user UI/UX wave 64 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. Optimization, Lagrangian & Math-Script Ergonomics (src/ui/optim64.js):
//    - Insert Constrained Optimization Scaffold
//    - Insert Lagrangian & First-Order Condition Scaffold
//    - Audit Math Scripts & Fractions (read-only)
// 2. Section Slug Labels & Heading-Hierarchy Ergonomics (src/ui/secref64.js):
//    - Insert Section with Slug Label
//    - Normalize Enclosing Label Prefix
//    - Audit Section Hierarchy & Labels (read-only)
// 3. Beamer Blocks, Overlays & [fragile] Ergonomics (src/ui/slides64.js):
//    - Insert or Cycle Beamer Block
//    - Toggle Beamer List Overlay Spec
//    - Audit Beamer Frames & [fragile] (read-only)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import {
  insertConstrainedOptimizationEdits,
  insertLagrangianFocEdits,
  openMathScriptsAudit,
} from '../ui/optim64.js';
import {
  insertSectionWithSlugLabelEdits,
  normalizeEnclosingLabelPrefixEdits,
  openSectionHierarchyAudit,
} from '../ui/secref64.js';
import {
  insertOrCycleBeamerBlockEdits,
  toggleBeamerListOverlayEdits,
  openBeamerFramesAudit,
} from '../ui/slides64.js';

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

// ---- 1. Optimization, Lagrangian & Math-Script Ergonomics -----------------------------------------

function runInsertConstrainedOptimization(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertConstrainedOptimizationEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  commitEdits(app, ctx.cur, mapEdits(ctx.f, res.edits), 'insert-constrained-optimization-scaffold', null, res.sel);
  toast(app, res.fromSelection ? 'Inserted constrained optimization problem with objective "' + res.objective + '".' : 'Inserted constrained optimization problem \\max_x f(x) s.t. g(x) \\le b.');
  return true;
}

function runInsertLagrangian(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertLagrangianFocEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  commitEdits(app, ctx.cur, mapEdits(ctx.f, res.edits), 'insert-lagrangian-and-foc-scaffold', null, res.sel);
  toast(app, 'Inserted Lagrangian \\mathcal{L}(x, \\lambda) and first-order condition.');
  return true;
}

function runAuditMathScripts(app, at) {
  const ctx = ctxOf(app, at);
  return openMathScriptsAudit(app, ctx ? ctx.f : null);
}

// ---- 2. Section Slug Labels & Heading-Hierarchy Ergonomics ---------------------------------------

function runInsertSectionSlug(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertSectionWithSlugLabelEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.skipped) {
    toast(app, 'This heading already has \\label{' + res.existing + '} (line ' + res.line + ').');
    return true;
  }
  const caret = res.sel ? null : res.caret;
  commitEdits(app, ctx.cur, mapEdits(ctx.f, res.edits), 'insert-section-with-slug-label', caret, res.sel);
  if (res.mode === 'append') toast(app, 'Added \\label{' + res.key + '} to the \\' + res.cmd + ' heading.');
  else if (res.mode === 'selection') toast(app, 'Turned the selection into \\section{' + res.title + '}\\label{' + res.key + '}.');
  else toast(app, 'Inserted \\section{Section Title}\\label{' + res.key + '}.');
  return true;
}

function runNormalizeLabelPrefix(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = normalizeEnclosingLabelPrefixEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!res.ok) {
    if (res.reason === 'already') toast(app, '\\label{' + res.old + '} already has the right prefix.');
    else if (res.reason === 'no-label') toast(app, 'The enclosing \\' + res.what + ' has no \\label{...} to normalize.');
    else if (res.reason === 'empty') toast(app, '\\label{' + res.old + '} has no name after its prefix.');
    else toast(app, 'Put the caret inside a figure, table, equation or section with a \\label{...}.');
    return true;
  }
  commitEdits(app, ctx.cur, mapEdits(ctx.f, res.edits), 'normalize-enclosing-label-prefix', null, null);
  toast(app, 'Renamed \\label{' + res.old + '} to \\label{' + res.next + '} and updated ' + res.refs + ' reference' + (res.refs === 1 ? '' : 's') + '.');
  return true;
}

function runAuditSectionHierarchy(app, at) {
  const ctx = ctxOf(app, at);
  return openSectionHierarchyAudit(app, ctx ? ctx.f : null);
}

// ---- 3. Beamer Blocks, Overlays & [fragile] Ergonomics -------------------------------------------

function runBeamerBlock(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertOrCycleBeamerBlockEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  commitEdits(app, ctx.cur, mapEdits(ctx.f, res.edits), 'insert-or-cycle-beamer-block', res.cycled ? res.caret : null, res.cycled ? null : res.sel);
  if (res.cycled) toast(app, 'Cycled Beamer ' + res.from + ' to ' + res.to + '.');
  else toast(app, res.wrapped ? 'Wrapped the selection in a Beamer block.' : 'Inserted a Beamer \\begin{block}{Title}.');
  return true;
}

function runListOverlay(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = toggleBeamerListOverlayEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  commitEdits(app, ctx.cur, mapEdits(ctx.f, res.edits), 'toggle-beamer-list-overlay-spec', res.caret, null);
  if (res.pause) toast(app, 'Inserted \\pause.');
  else toast(app, (res.added ? 'Added' : 'Removed') + ' [<+->] ' + (res.added ? 'to' : 'from') + ' \\begin{' + res.env + '}.');
  return true;
}

function runAuditBeamerFrames(app, at) {
  const ctx = ctxOf(app, at);
  return openBeamerFramesAudit(app, ctx ? ctx.f : null);
}

register([
  {
    id: 'insert-constrained-optimization-scaffold',
    name: 'Insert Constrained Optimization Scaffold',
    title: 'Insert a constrained optimization problem \\max_{x} f(x) s.t. g(x) \\le b in align* at the caret (a selection becomes the objective)',
    synonyms: ['Optimization Problem Scaffold', 'Max Subject To Scaffold', 'Insert max s.t. Problem'],
    when: hasFiles,
    run: (app, _args, at) => runInsertConstrainedOptimization(app, at),
  },
  {
    id: 'insert-lagrangian-and-foc-scaffold',
    name: 'Insert Lagrangian & First-Order Condition Scaffold',
    title: 'Insert a Lagrangian \\mathcal{L}(x, \\lambda) = f(x) - \\lambda (g(x) - b) and its first-order condition \\partial\\mathcal{L}/\\partial x = 0 in align* at the caret',
    synonyms: ['Lagrangian Scaffold', 'First-Order Condition Scaffold', 'Insert FOC'],
    when: hasFiles,
    run: (app, _args, at) => runInsertLagrangian(app, at),
  },
  {
    id: 'audit-math-scripts-and-fractions',
    name: 'Audit Math Scripts & Fractions',
    title: 'Audit math mode for unbraced multi-character sub/superscripts (x_12, a^ij), \\frac inside inline math, and \\limits on non-operator tokens, with Jump buttons',
    synonyms: ['Unbraced Subscript Audit', 'Inline Fraction Audit', 'Check Math Scripts'],
    when: hasFiles,
    run: (app, _args, at) => runAuditMathScripts(app, at),
  },
  {
    id: 'insert-section-with-slug-label',
    name: 'Insert Section with Slug Label',
    title: 'Append \\label{sec:<slug>} to the heading on the caret line, turn selected prose into \\section{...}\\label{sec:<slug>}, or insert \\section{Section Title}\\label{sec:section-title}',
    synonyms: ['Section With Label', 'Slug Label for Section', 'Labelled Section Heading'],
    when: hasFiles,
    run: (app, _args, at) => runInsertSectionSlug(app, at),
  },
  {
    id: 'normalize-enclosing-label-prefix',
    name: 'Normalize Enclosing Label Prefix',
    title: 'Give the enclosing figure, table, equation or section label its standard prefix fig:, tab:, eq: or sec: and update every matching \\ref, \\eqref, \\cref, \\Cref and \\pageref',
    synonyms: ['Fix Label Prefix', 'Standardize Label Prefix', 'Rename Label Prefix and References'],
    when: hasFiles,
    run: (app, _args, at) => runNormalizeLabelPrefix(app, at),
  },
  {
    id: 'audit-section-hierarchy-and-labels',
    name: 'Audit Section Hierarchy & Labels',
    title: 'Audit headings for skipped levels, missing \\label, duplicate titles and empty sections, with Jump buttons',
    synonyms: ['Heading Hierarchy Audit', 'Section Label Audit', 'Check Skipped Heading Levels'],
    when: hasFiles,
    run: (app, _args, at) => runAuditSectionHierarchy(app, at),
  },
  {
    id: 'insert-or-cycle-beamer-block',
    name: 'Insert or Cycle Beamer Block',
    title: 'Cycle the enclosing Beamer block (block, alertblock, exampleblock), or insert \\begin{block}{Title} at the caret, wrapping the selection if there is one',
    synonyms: ['Cycle Beamer Block Type', 'Beamer Alert Block', 'Insert Beamer Block Environment'],
    when: hasFiles,
    run: (app, _args, at) => runBeamerBlock(app, at),
  },
  {
    id: 'toggle-beamer-list-overlay-spec',
    name: 'Beamer Overlay on Lists',
    title: 'Toggle the [<+->] overlay specification on the enclosing itemize or enumerate; outside a list, insert \\pause at the caret',
    synonyms: ['Incremental list overlay', 'Beamer pause items', 'Beamer list overlay'],
    when: hasFiles,
    run: (app, _args, at) => runListOverlay(app, at),
  },
  {
    id: 'audit-beamer-frames-and-fragile',
    name: 'Audit Beamer Frames & [fragile]',
    title: 'Audit Beamer frames for verbatim/listing content without [fragile], missing frame titles, and unbalanced or nested frames, with Jump buttons',
    synonyms: ['Fragile Frame Audit', 'Beamer Frame Title Audit', 'Check Frames for Verbatim'],
    when: hasFiles,
    run: (app, _args, at) => runAuditBeamerFrames(app, at),
  },
]);

export const methods = {};
