// Power-user UI/UX wave 38 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. Regression & Econometrics Tables (src/ui/econpower.js):
//    - Insert Regression Table Template (booktabs, models x variables, threeparttable notes)
//    - Toggle Significance Stars on Number at Caret
//    - Wrap / Unwrap Parentheses around Standard Error at Caret
// 2. Math Delimiters & Optimization (src/ui/mathdelim.js):
//    - Cycle Math Delimiter Size (\bigl -> \Bigl -> \biggl -> \Biggl -> \left -> plain)
//    - Toggle Math Bold / Font (\mathbf -> \boldsymbol -> \mathbb -> \mathcal -> plain)
//    - Insert Aligned Optimization Problem
// 3. Project Structure & Section Balance (src/ui/projstruct.js):
//    - Extract Enclosing Section to \input File
//    - Inline \input / \include File at Caret
//    - Audit Section Word Balance (modal)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertRegressionTableEdit, openRegressionTableModal, toggleSignificanceStarsEdit, wrapStandardErrorParensEdit } from '../ui/econpower.js';
import { cycleMathDelimiterSizeEdit, toggleMathBoldFontEdit, insertOptimizationEdit } from '../ui/mathdelim.js';
import { extractSectionEdit, inlineInputAtCaretEdit, openSectionBalanceModal } from '../ui/projstruct.js';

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

// ---- 1. Regression & Econometrics Tables --------------------------------------------------------

function applyRegressionTable(app, cur, opts) {
  const src = app.src(cur.f);
  if (typeof src !== 'string') return false;
  const res = insertRegressionTableEdit(src, cur.a, cur.b, opts);
  if (res.error) { toast(app, res.error); return false; }
  commitEdits(app, cur, res.edits, 'insert-regression-table-template', res.caret);
  toast(app, 'Inserted a ' + res.models + '-model, ' + res.vars + '-variable regression table'
    + (res.added.length ? ' and added ' + res.added.map((p) => '\\usepackage{' + p + '}').join(', ') + '.' : '.'));
  return true;
}

function runInsertRegressionTable(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, 'Open a document and place the caret where the table should go.'); return false; }
  if (/\.bib$/i.test(ctx.cur.f)) { toast(app, 'Tables go in a .tex file, not a .bib file.'); return false; }
  return openRegressionTableModal(app, ctx.cur, (cur, opts) => applyRegressionTable(app, cur, opts));
}

function runToggleSignificanceStars(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, 'Open a document and place the caret on a number.'); return false; }
  const res = toggleSignificanceStarsEdit(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, res.error); return false; }
  commitEdits(app, ctx.cur, res.edits, 'toggle-significance-stars', res.caret);
  toast(app, res.to ? 'Significance: ' + '*'.repeat(res.to) + ' (' + res.to + ' star' + (res.to === 1 ? '' : 's') + ').' : 'Significance stars removed.');
  return true;
}

function runWrapStandardErrorParens(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, 'Open a document and place the caret on a number.'); return false; }
  const res = wrapStandardErrorParensEdit(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, res.error); return false; }
  commitEdits(app, ctx.cur, res.edits, 'wrap-standard-error-parens', res.caret);
  toast(app, res.wrapped ? 'Wrapped the number in parentheses.' : 'Removed the parentheses.');
  return true;
}

// ---- 2. Math Delimiters & Optimization ----------------------------------------------------------

function runCycleMathDelimiterSize(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, 'Open a document and place the caret inside a math delimiter pair.'); return false; }
  const res = cycleMathDelimiterSizeEdit(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, res.error); return false; }
  commitEdits(app, ctx.cur, res.edits, 'cycle-math-delimiter-size');
  toast(app, 'Delimiter size: ' + res.from + ' \u2192 ' + res.to + '.');
  return true;
}

const FONT_LABEL = { mathbf: '\\mathbf', boldsymbol: '\\boldsymbol', mathbb: '\\mathbb', mathcal: '\\mathcal' };

function runToggleMathBoldFont(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, 'Open a document and place the caret on a math symbol.'); return false; }
  const res = toggleMathBoldFontEdit(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, res.error); return false; }
  commitEdits(app, ctx.cur, res.edits, 'toggle-math-bold-font', res.caret, res.sel ? { a: res.sel.selA, b: res.sel.selB } : null);
  toast(app, (res.to ? 'Math font: ' + FONT_LABEL[res.to] + '{...}' : 'Math font removed (plain symbol).')
    + (res.added.length ? ' Added ' + res.added.map((p) => '\\usepackage{' + p + '}').join(', ') + '.' : ''));
  return true;
}

function runInsertOptimization(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, 'Open a document and place the caret where the optimization problem should go.'); return false; }
  const res = insertOptimizationEdit(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, res.error); return false; }
  commitEdits(app, ctx.cur, res.edits, 'insert-aligned-optimization-problem', res.caret);
  toast(app, 'Inserted an aligned optimization problem' + (res.inMath ? '' : ' in an equation') + (res.addedAmsmath ? ' and added \\usepackage{amsmath}.' : '.'));
  return true;
}

// ---- 3. Project Structure & Section Balance -----------------------------------------------------

function runExtractSection(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, 'Open a document and place the caret inside a section.'); return false; }
  if (!/\.(tex|ltx)$/i.test(ctx.cur.f)) { toast(app, 'Sections can be extracted from a .tex file only.'); return false; }
  const res = extractSectionEdit(app, ctx.cur.f, ctx.src, ctx.cur.a);
  if (res.error) { toast(app, res.error); return false; }
  commitEdits(app, ctx.cur, res.edits, 'extract-section-to-input-file', res.caret);
  if (app.updateFileTabs) app.updateFileTabs();
  toast(app, 'Extracted section "' + res.title.replace(/\s+/g, ' ').trim() + '" to ' + res.path + ' and linked it with ' + res.link + '.');
  return true;
}

function runInlineInput(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, 'Put the caret on an \\input{...} or \\include{...} first.'); return false; }
  const res = inlineInputAtCaretEdit(app, ctx.cur.f, ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, res.error); return false; }
  commitEdits(app, ctx.cur, res.edits, 'inline-input-file-at-caret', res.caret);
  toast(app, 'Inlined ' + res.target + (res.subfile ? ' (without its subfile preamble)' : '') + '.');
  return true;
}

// ---- Command Registry (Tell Me / Alt+Q only: zero new keyboard shortcuts) -----------------------

register([
  {
    id: 'insert-regression-table-template',
    name: 'Insert Regression Table Template (booktabs, Models \u00d7 Variables)',
    title: 'Open a modal to insert a booktabs regression table with (1), (2), ... model columns, coefficient and (SE) row pairs, Observations and R^2 rows and a significance note, adding booktabs (and threeparttable) if missing',
    synonyms: ['Insert Regression Table', 'Regression Table Template', 'Econometrics Table', 'Booktabs Results Table', 'Esttab Style Table'],
    when: hasFiles,
    run: (app, _args, at) => runInsertRegressionTable(app, at),
  },
  {
    id: 'toggle-significance-stars',
    name: 'Toggle Significance Stars on Number at Caret',
    title: 'Cycle significance stars on the number or \\num{...} at the caret: plain, one star, two stars, three stars, plain',
    synonyms: ['Significance Stars', 'Add Stars to Coefficient', 'Cycle P-value Stars', 'Star Significance'],
    when: hasFiles,
    run: (app, _args, at) => runToggleSignificanceStars(app, at),
  },
  {
    id: 'wrap-standard-error-parens',
    name: 'Wrap / Unwrap Parentheses around Standard Error at Caret',
    title: 'Toggle parentheses around the numeric token or \\num{...} at the caret (0.042 and (0.042)) for standard-error formatting',
    synonyms: ['Standard Error Parentheses', 'Parenthesize Standard Error', 'Toggle SE Parens', 'Wrap Number in Parentheses'],
    when: hasFiles,
    run: (app, _args, at) => runWrapStandardErrorParens(app, at),
  },
  {
    id: 'cycle-math-delimiter-size',
    name: 'Cycle Math Delimiter Size (\\bigl, \\Bigl, \\biggl, \\Biggl, \\left)',
    title: 'Cycle the math delimiter pair around or adjacent to the caret through plain, \\bigl/\\bigr, \\Bigl/\\Bigr, \\biggl/\\biggr, \\Biggl/\\Biggr and \\left/\\right',
    synonyms: ['Math Delimiter Size', 'Resize Parentheses', 'Bigger Brackets', 'Cycle Bigl Biggr'],
    when: hasFiles,
    run: (app, _args, at) => runCycleMathDelimiterSize(app, at),
  },
  {
    id: 'toggle-math-bold-font',
    name: 'Toggle Math Bold / Font (\\mathbf, \\boldsymbol, \\mathbb, \\mathcal)',
    title: 'Cycle the math font of the symbol or selection at the caret: plain, \\mathbf, \\boldsymbol, \\mathbb, \\mathcal, plain (adding amsmath / amssymb when needed)',
    synonyms: ['Math Bold', 'Bold Math Symbol', 'Cycle Math Font', 'Blackboard Bold', 'Mathcal Font'],
    when: hasFiles,
    run: (app, _args, at) => runToggleMathBoldFont(app, at),
  },
  {
    id: 'insert-aligned-optimization-problem',
    name: 'Insert Aligned Optimization Problem (max s.t.)',
    title: 'Insert an aligned constrained optimization block (\\max_{x} f(x) subject to g(x) \\le 0) at the caret, in an equation outside math, adding amsmath if missing',
    synonyms: ['Optimization Problem', 'Insert Maximization', 'Constrained Optimization', 'Insert s.t. Block', 'Min S.t.'],
    when: hasFiles,
    run: (app, _args, at) => runInsertOptimization(app, at),
  },
  {
    id: 'extract-section-to-input-file',
    name: 'Extract Enclosing Section to \\input File',
    title: 'Move the \\section around the caret into a new sections/<slug>.tex file and replace it with \\input{sections/<slug>}',
    synonyms: ['Extract Section to File', 'Split Section into File', 'Section to Input', 'Move Section to Separate File'],
    when: hasFiles,
    run: (app, _args, at) => runExtractSection(app, at),
  },
  {
    id: 'inline-input-file-at-caret',
    name: 'Inline \\input / \\include File at Caret',
    title: 'Replace the \\input{...} or \\include{...} on the caret line with the contents of the referenced project file',
    synonyms: ['Inline Input File', 'Expand Include', 'Flatten Input', 'Inline Included File Here'],
    when: hasFiles,
    run: (app, _args, at) => runInlineInput(app, at),
  },
  {
    id: 'audit-section-word-balance',
    name: 'Audit Section Word Balance (Words, Share, Bar, Jump)',
    title: 'Show each section and subsection with its word count, share of body words and an inline bar, with Jump buttons',
    synonyms: ['Section Word Balance', 'Section Length Balance', 'Words per Section', 'Section Share Audit'],
    when: hasFiles,
    run: (app) => openSectionBalanceModal(app),
  },
]);

export const methods = {};
