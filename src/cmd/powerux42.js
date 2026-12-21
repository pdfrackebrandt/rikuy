// Power-user UI/UX wave 42 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. Figures & Subfigures Power Tools (src/ui/figurepower.js):
//    - Insert Subfigure Grid Template (2-panel side-by-side subfigures)
//    - Cycle Float Placement Specifier on the enclosing figure/table
//    - Audit Figures & Graphics
// 2. Lists & Enumeration Ergonomics (src/ui/listergo42.js):
//    - Cycle List Environment Type (itemize / enumerate / description)
//    - Sort List Items Alphabetically
//    - Toggle Compact List Spacing (enumitem)
// 3. Math Environments & Equation Hygiene (src/ui/eqnhygiene.js):
//    - Convert $...$ / $$...$$ to \(...\) / \[...\]
//    - Cycle Display Math Environment
//    - Audit Math Delimiters & Equation Labels
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertSubfigureGridEdit, cycleFigurePlacementEdit, auditFiguresSummary } from '../ui/figurepower.js';
import { cycleListEnvironmentEdit, sortListItemsAlphabeticallyEdit, toggleCompactListSpacingEdit } from '../ui/listergo42.js';
import { convertDollarMathEdit, cycleDisplayMathEdit, displayLabel, auditMathSummary } from '../ui/eqnhygiene.js';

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

function texCtx(app, at, what) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, 'Open a document and place the caret where ' + what + '.'); return null; }
  if (/\.bib$/i.test(ctx.cur.f)) { toast(app, 'This command works in a .tex file, not a .bib file.'); return null; }
  return ctx;
}

function auditCtx(app, at, what) {
  const ctx = ctxOf(app, at) || (app && app.main != null && typeof app.src(app.main) === 'string' ? { src: app.src(app.main) } : null);
  if (!ctx) { toast(app, 'Open a document to audit its ' + what + '.'); return null; }
  return ctx;
}

const pkgsMsg = (added) => (added && added.length ? ' and added ' + added.map((p) => '\\usepackage{' + p + '}').join(', ') : '');

// ---- 1. Figures --------------------------------------------------------------------------------

function runInsertSubfigureGrid(app, at) {
  const ctx = texCtx(app, at, 'subfigure grid should go');
  if (!ctx) return false;
  const res = insertSubfigureGridEdit(ctx.src, ctx.cur.a, ctx.cur.b);
  commitEdits(app, ctx.cur, res.edits, 'insert-subfigure-grid-template', res.caret, res.sel);
  toast(app, 'Inserted a 2-panel subfigure grid (' + res.labels[2] + ')' + pkgsMsg(res.added) + '.');
  return true;
}

function runCyclePlacement(app, at) {
  const ctx = texCtx(app, at, 'figure or table is');
  if (!ctx) return false;
  const res = cycleFigurePlacementEdit(ctx.src, ctx.cur.a);
  if (res.error) { toast(app, res.error); return false; }
  commitEdits(app, ctx.cur, res.edits, 'cycle-figure-placement-spec');
  const from = res.from == null ? 'no specifier' : '[' + res.from + ']';
  toast(app, res.env + ' placement: ' + from + ' \u2192 [' + res.to + ']' + (res.to === 'H' ? ' (needs the float package)' : '') + pkgsMsg(res.addedPkgs) + '.');
  return true;
}

function runAuditFigures(app, at) {
  const ctx = auditCtx(app, at, 'figures');
  if (!ctx) return false;
  toast(app, auditFiguresSummary(ctx.src));
  return true;
}

// ---- 2. Lists ----------------------------------------------------------------------------------

function runCycleList(app, at) {
  const ctx = texCtx(app, at, 'list is');
  if (!ctx) return false;
  const res = cycleListEnvironmentEdit(ctx.src, ctx.cur.a);
  if (res.error) { toast(app, res.error); return false; }
  commitEdits(app, ctx.cur, res.edits, 'cycle-list-environment-type');
  toast(app, 'List type: ' + res.from + ' \u2192 ' + res.to + '.');
  return true;
}

function runSortList(app, at) {
  const ctx = texCtx(app, at, 'list is');
  if (!ctx) return false;
  const res = sortListItemsAlphabeticallyEdit(ctx.src, ctx.cur.a);
  if (res.error) { toast(app, res.error); return false; }
  commitEdits(app, ctx.cur, res.edits, 'sort-list-items-alphabetically');
  toast(app, 'Sorted ' + res.count + ' items of the ' + res.env + ' list alphabetically.');
  return true;
}

function runCompactList(app, at) {
  const ctx = texCtx(app, at, 'list is');
  if (!ctx) return false;
  const res = toggleCompactListSpacingEdit(ctx.src, ctx.cur.a);
  if (res.error) { toast(app, res.error); return false; }
  commitEdits(app, ctx.cur, res.edits, 'toggle-compact-list-spacing');
  toast(app, res.on ? 'Compact spacing on for the ' + res.env + ' list ([noitemsep, topsep=0pt])' + pkgsMsg(res.added) + '.'
    : 'Compact spacing off for the ' + res.env + ' list.');
  return true;
}

// ---- 3. Math -----------------------------------------------------------------------------------

function runConvertDollars(app, at) {
  const ctx = texCtx(app, at, 'math is');
  if (!ctx) return false;
  const res = convertDollarMathEdit(ctx.src, ctx.cur.a, ctx.cur.b);
  const where = res.scope === 'selection' ? 'in the selection' : 'in the document body';
  if (!res.count) { toast(app, 'Math delimiters already clean ' + where + ': no $...$ or $$...$$ to convert.'); return false; }
  commitEdits(app, ctx.cur, res.edits, 'convert-dollar-math-to-latex-delimiters', res.caret, res.sel);
  toast(app, 'Converted ' + res.count + ' math span' + (res.count === 1 ? '' : 's') + ' ' + where + ' to \\(...\\) / \\[...\\] ('
    + res.inline + ' inline, ' + res.display + ' display).');
  return true;
}

function runCycleDisplay(app, at) {
  const ctx = texCtx(app, at, 'display math is');
  if (!ctx) return false;
  const res = cycleDisplayMathEdit(ctx.src, ctx.cur.a);
  if (res.error) { toast(app, res.error); return false; }
  commitEdits(app, ctx.cur, res.edits, 'cycle-display-math-environment');
  toast(app, 'Display math: ' + displayLabel(res.from) + ' \u2192 ' + displayLabel(res.to) + '.');
  return true;
}

function runAuditMath(app, at) {
  const ctx = auditCtx(app, at, 'math');
  if (!ctx) return false;
  toast(app, auditMathSummary(ctx.src));
  return true;
}

// ---- Command Registry (Tell Me / Alt+Q only: zero new keyboard shortcuts) -----------------------

register([
  {
    id: 'insert-subfigure-grid-template',
    name: 'Insert Subfigure Grid Template (2 panels side by side)',
    title: 'Insert a figure with two side-by-side subfigures, graphics, captions and unique fig: labels (adds subcaption to the preamble when missing), main caption selected',
    synonyms: ['Subfigure Grid', 'Insert Subfigures Side by Side', 'Two Panel Figure', 'Insert Figure Grid'],
    when: hasFiles,
    run: (app, _args, at) => runInsertSubfigureGrid(app, at),
  },
  {
    id: 'cycle-figure-placement-spec',
    name: 'Cycle Float Placement Specifier (figure/table)',
    title: 'Cycle the placement specifier of the enclosing figure or table: [htbp] -> [t!] -> [H] -> [p] -> [b!], adding [htbp] when there is none',
    synonyms: ['Figure Placement', 'Float Placement', 'Cycle Placement Specifier', 'Table Placement'],
    when: hasFiles,
    run: (app, _args, at) => runCyclePlacement(app, at),
  },
  {
    id: 'audit-figures-and-graphics-paths',
    name: 'Audit Figures & Graphics (captions, labels, sizing)',
    title: 'Check figures for missing captions or labels, duplicate and unreferenced fig: labels, and \\includegraphics calls without width/height/scale, and report a summary',
    synonyms: ['Audit Figures', 'Figure Audit', 'Check Graphics', 'Graphics Audit'],
    when: hasFiles,
    run: (app, _args, at) => runAuditFigures(app, at),
  },
  {
    id: 'cycle-list-environment-type',
    name: 'Cycle List Environment Type (itemize, enumerate, description)',
    title: 'Cycle the enclosing list between itemize, enumerate and description, updating its \\begin and \\end together',
    synonyms: ['Cycle List Type', 'Switch List Type', 'Bullets to Numbers', 'Change List Environment'],
    when: hasFiles,
    run: (app, _args, at) => runCycleList(app, at),
  },
  {
    id: 'sort-list-items-alphabetically',
    name: 'Sort List Items Alphabetically',
    title: 'Sort the top-level \\item entries of the enclosing list alphabetically (case-insensitive, ignoring leading LaTeX commands, keeping multi-line items intact)',
    synonyms: ['Sort List Alphabetically', 'Alphabetize List', 'Sort List Items A to Z'],
    when: hasFiles,
    run: (app, _args, at) => runSortList(app, at),
  },
  {
    id: 'toggle-compact-list-spacing',
    name: 'Toggle Compact List Spacing ([noitemsep, topsep=0pt])',
    title: 'Toggle [noitemsep, topsep=0pt] on the enclosing list, merging with existing options and adding enumitem to the preamble when enabling',
    synonyms: ['Compact List', 'Tight List Spacing', 'List Spacing', 'No Item Sep'],
    when: hasFiles,
    run: (app, _args, at) => runCompactList(app, at),
  },
  {
    id: 'convert-dollar-math-to-latex-delimiters',
    name: 'Convert $...$ / $$...$$ to \\(...\\) / \\[...\\]',
    title: 'Convert legacy $...$ and $$...$$ math in the selection (or the document body) to \\(...\\) and \\[...\\], skipping escaped \\$, comments and verbatim',
    synonyms: ['Dollar Math to LaTeX', 'Modernize Math Delimiters', 'Replace Dollar Signs in Math', 'Convert Dollar Delimiters'],
    when: hasFiles,
    run: (app, _args, at) => runConvertDollars(app, at),
  },
  {
    id: 'cycle-display-math-environment',
    name: 'Cycle Display Math Environment (\\[...\\], equation, align)',
    title: 'Cycle the enclosing display math between \\[...\\], equation, equation*, align and align*',
    synonyms: ['Cycle Display Math', 'Equation to Align', 'Change Display Math Environment', 'Unnumbered Equation'],
    when: hasFiles,
    run: (app, _args, at) => runCycleDisplay(app, at),
  },
  {
    id: 'audit-math-delimiters-and-labels',
    name: 'Audit Math Delimiters & Equation Labels',
    title: 'Check for unclosed or mismatched math delimiters ($, \\(, \\[, \\left/\\right), duplicate eq: labels and unreferenced numbered eq: labels, and report a summary',
    synonyms: ['Math Audit', 'Audit Math Delimiters', 'Equation Label Audit', 'Check Math Delimiters'],
    when: hasFiles,
    run: (app, _args, at) => runAuditMath(app, at),
  },
]);

export const methods = {};
