// Power-user UI/UX wave 35 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. Math Formatting & Symbolic Ergonomics (src/ui/mathfrac.js):
//    - Cycle Fraction Style at Caret (\frac -> \dfrac -> \tfrac)
//    - Convert a/b Fraction in Selection to \frac{a}{b}
//    - Wrap Selection in aligned / Cycle aligned <-> gathered
// 2. Graphics, Subfigures & Caption Audits (src/ui/figergo.js):
//    - Insert 2-Panel Side-by-Side Subfigure Block (subcaption)
//    - Cycle \includegraphics Width Preset (0.5\textwidth -> 0.75\textwidth -> 0.9\textwidth -> \linewidth)
//    - Audit Figures & Tables Missing Captions/Labels or Bad Label Order (Modal)
// 3. List & Section Productivity (src/ui/liststruct.js):
//    - Cycle Enclosing List Environment (itemize -> enumerate -> description)
//    - Convert Selected Lines to itemize List
//    - Insert \appendix Divider & First Appendix Section
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { toggleFracStyleEdit, convertSlashesToFracEdit, wrapMathAlignedBlockEdit } from '../ui/mathfrac.js';
import { insertSubfigureGridEdit, cycleIncludegraphicsWidthEdit, openFigureCaptionAuditModal } from '../ui/figergo.js';
import { cycleEnclosingListEnvEdit, convertSelectionToItemizeEdit, insertAppendixSectionBlockEdit } from '../ui/liststruct.js';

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

// ---- 1. Math Formatting & Symbolic Ergonomics ---------------------------------------------------

function runToggleFracStyle(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, 'Open a document and place the caret inside a \\frac{...}{...} command.'); return false; }
  const res = toggleFracStyleEdit(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, res.error); return false; }
  commitEdits(app, ctx.cur, res.edits, 'toggle-frac-dfrac-tfrac', res.caret);
  toast(app, 'Cycled fraction style: \\' + res.oldName + ' \u2192 \\' + res.nextName + '.');
  return true;
}

function runConvertSlashesToFrac(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, 'Open a document and select an a/b fraction expression.'); return false; }
  const res = convertSlashesToFracEdit(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, res.error); return false; }
  commitEdits(app, ctx.cur, res.edits, 'convert-slashes-to-frac', res.caret);
  toast(app, 'Converted selection to \\frac{' + res.num + '}{' + res.den + '}.');
  return true;
}

function runWrapMathAlignedBlock(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, 'Open a document first.'); return false; }
  const res = wrapMathAlignedBlockEdit(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, res.error); return false; }
  commitEdits(app, ctx.cur, res.edits, 'wrap-math-aligned-block', res.caret);
  if (res.mode === 'cycle') {
    toast(app, 'Cycled math block: ' + res.oldEnv + ' \u2192 ' + res.nextEnv + '.');
  } else {
    toast(app, 'Wrapped selection in \\begin{aligned}...\\end{aligned}.');
  }
  return true;
}

// ---- 2. Graphics, Subfigures & Caption Audits ---------------------------------------------------

function runInsertSubfigureGrid(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, 'Open a document first.'); return false; }
  const res = insertSubfigureGridEdit(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, res.error); return false; }
  commitEdits(app, ctx.cur, res.edits, 'insert-subfigure-grid', res.caret);
  toast(app, res.needsSubcaption
    ? 'Inserted 2-panel subfigure block (remember \\usepackage{subcaption}).'
    : 'Inserted 2-panel subfigure block.');
  return true;
}

function runCycleIncludegraphicsWidth(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, 'Open a document and place the caret on an \\includegraphics line.'); return false; }
  const res = cycleIncludegraphicsWidthEdit(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, res.error); return false; }
  commitEdits(app, ctx.cur, res.edits, 'cycle-includegraphics-width', res.caret);
  toast(app, res.oldWidth
    ? 'Cycled image width: ' + res.oldWidth + ' \u2192 ' + res.nextWidth + '.'
    : 'Set image width to ' + res.nextWidth + '.');
  return true;
}

function runAuditFigureCaptionsLabels(app) {
  return openFigureCaptionAuditModal(app);
}

// ---- 3. List & Section Productivity -------------------------------------------------------------

function runCycleEnclosingListEnv(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, 'Open a document and place the caret inside a list environment.'); return false; }
  const res = cycleEnclosingListEnvEdit(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, res.error); return false; }
  commitEdits(app, ctx.cur, res.edits, 'cycle-enclosing-list-env', res.caret);
  toast(app, 'Cycled enclosing list: ' + res.oldEnv + ' \u2192 ' + res.nextEnv + '.');
  return true;
}

function runConvertSelectionToItemize(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, 'Open a document and select lines to convert.'); return false; }
  const res = convertSelectionToItemizeEdit(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, res.error); return false; }
  commitEdits(app, ctx.cur, res.edits, 'convert-selection-to-itemize', res.caret);
  toast(app, 'Converted ' + res.count + ' line' + (res.count === 1 ? '' : 's') + ' into an itemize list.');
  return true;
}

function runInsertAppendixSectionBlock(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, 'Open a document first.'); return false; }
  const res = insertAppendixSectionBlockEdit(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, res.error); return false; }
  commitEdits(app, ctx.cur, res.edits, 'insert-appendix-section-block', res.caret);
  toast(app, res.addedAppendix
    ? 'Inserted \\appendix and appendix section (' + res.label + ').'
    : 'Inserted appendix section (' + res.label + ').');
  return true;
}

// ---- Command Registry (Tell Me / Alt+Q only: zero new keyboard shortcuts) -----------------------

register([
  {
    id: 'toggle-frac-dfrac-tfrac',
    name: 'Cycle Fraction Style at Caret (\\frac / \\dfrac / \\tfrac)',
    title: 'Cycle the enclosing or adjacent \\frac, \\dfrac, or \\tfrac command at the caret without modifying its arguments',
    synonyms: ['Cycle Fraction Style', 'Toggle dfrac tfrac', 'Frac to Dfrac', 'Display Fraction Toggle'],
    when: hasFiles,
    run: (app, _args, at) => runToggleFracStyle(app, at),
  },
  {
    id: 'convert-slashes-to-frac',
    name: 'Convert a/b Fraction in Selection to \\frac{a}{b}',
    title: 'Convert a selected a/b or (a+b)/(c+d) expression into \\frac{a}{b}, stripping matched outer parentheses',
    synonyms: ['Slash to Frac', 'Convert Slash Fraction', 'Inline Slash to LaTeX Frac', 'a/b to frac'],
    when: hasFiles,
    run: (app, _args, at) => runConvertSlashesToFrac(app, at),
  },
  {
    id: 'wrap-math-aligned-block',
    name: 'Wrap Selection in aligned / Cycle aligned <-> gathered',
    title: 'Wrap selected math lines in \\begin{aligned}...\\end{aligned}, or cycle aligned <-> gathered at the caret',
    synonyms: ['Wrap in Aligned', 'Cycle Aligned Gathered', 'Math Aligned Block', 'Toggle Aligned Gathered'],
    when: hasFiles,
    run: (app, _args, at) => runWrapMathAlignedBlock(app, at),
  },
  {
    id: 'insert-subfigure-grid',
    name: 'Insert 2-Panel Side-by-Side Subfigure Block (subcaption)',
    title: 'Insert a clean two-panel side-by-side subfigure block with captions and labels using subcaption',
    synonyms: ['Subfigure Grid', 'Two Panel Figure', 'Side by Side Subfigure', 'Insert Subfigures'],
    when: hasFiles,
    run: (app, _args, at) => runInsertSubfigureGrid(app, at),
  },
  {
    id: 'cycle-includegraphics-width',
    name: 'Cycle \\includegraphics Width Preset',
    title: 'Cycle \\includegraphics width through 0.5\\textwidth, 0.75\\textwidth, 0.9\\textwidth, and \\linewidth while keeping other options',
    synonyms: ['Image Width Preset', 'Cycle Figure Width', 'Resize Includegraphics', 'Includegraphics Width'],
    when: hasFiles,
    run: (app, _args, at) => runCycleIncludegraphicsWidth(app, at),
  },
  {
    id: 'audit-figure-captions-labels',
    name: 'Audit Figures & Tables Missing Captions/Labels or Bad Label Order',
    title: 'Scan all figure and table floats for missing captions, missing labels, or \\label appearing before \\caption',
    synonyms: ['Figure Caption Audit', 'Table Label Audit', 'Check Float Captions', 'Label Before Caption Audit'],
    when: hasFiles,
    run: (app) => runAuditFigureCaptionsLabels(app),
  },
  {
    id: 'cycle-enclosing-list-env',
    name: 'Cycle Enclosing List Environment (itemize / enumerate / description)',
    title: 'Cycle the innermost enclosing itemize, enumerate, or description environment at the caret',
    synonyms: ['Cycle Enclosing List', 'Switch List Environment', 'Itemize to Enumerate', 'Toggle List Type'],
    when: hasFiles,
    run: (app, _args, at) => runCycleEnclosingListEnv(app, at),
  },
  {
    id: 'convert-selection-to-itemize',
    name: 'Convert Selected Lines to itemize List',
    title: 'Convert selected non-empty lines into an itemize list, stripping leading bullet or number prefixes',
    synonyms: ['Selection to Itemize', 'Lines to Bullet List', 'Make Itemize List', 'Wrap Lines in Itemize'],
    when: hasFiles,
    run: (app, _args, at) => runConvertSelectionToItemize(app, at),
  },
  {
    id: 'insert-appendix-section-block',
    name: 'Insert \\appendix Divider & First Appendix Section',
    title: 'Insert \\appendix (if not yet present) and an appendix \\section with semantic label before the bibliography or at the caret',
    synonyms: ['Insert Appendix', 'Add Appendix Section', 'Appendix Divider', 'Scaffold Appendix'],
    when: hasFiles,
    run: (app, _args, at) => runInsertAppendixSectionBlock(app, at),
  },
]);

export const methods = {};
