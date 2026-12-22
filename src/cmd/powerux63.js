// Power-user UI/UX wave 63 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. Econometrics tables, booktabs & panel-divider ergonomics (src/ui/econpan63.js):
//    - Insert Booktabs Panel Header Row
//    - Insert Table Notes Minipage Footer
//    - Audit Booktabs & Table Notes (read-only)
// 2. Math delimiters, \left/\right sizing & bracket balance ergonomics (src/ui/delims63.js):
//    - Upgrade Parens to \left \right Sizing
//    - Cycle Big Delimiter Size at Caret
//    - Audit Unmatched Math Delimiters (read-only)
// 3. Custom macros, \newcommand hygiene & preamble operator ergonomics (src/ui/macros63.js):
//    - Extract Selection to \newcommand Macro
//    - Insert \DeclareMathOperator in Preamble
//    - Audit Custom Macros & Unused Definitions (read-only)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertPanelHeaderEdits, insertTableNotesEdits, openBooktabsNotesAudit } from '../ui/econpan63.js';
import { toggleLeftRightEdits, cycleBigDelimEdits, openMathDelimitersAudit } from '../ui/delims63.js';
import { extractToNewcommandEdits, insertDeclareOperatorEdits, openCustomMacrosAudit } from '../ui/macros63.js';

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

// ---- 1. Tables, booktabs & panel dividers --------------------------------------------------------

function runPanelHeader(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertPanelHeaderEdits(ctx.src, Math.min(ctx.cur.a, ctx.cur.b));
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-booktabs-panel-header-row', null, res.sel)) return false;
  toast(app, 'Inserted Panel ' + res.letter + ' header row (' + res.columns + (res.columns === 1 ? ' column' : ' columns') + ').');
  return true;
}

function runTableNotes(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertTableNotesEdits(ctx.src, Math.min(ctx.cur.a, ctx.cur.b));
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-table-notes-minipage-footer', null, res.sel)) return false;
  toast(app, res.mode === 'threeparttable' ? 'Inserted tablenotes footer.' : (res.mode === 'minipage' ? 'Inserted table notes minipage footer.' : 'Inserted table notes minipage at the caret.'));
  return true;
}

function runAuditTables(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const mainSrc = app.src(app.main);
  return openBooktabsNotesAudit(app, ctx.f, typeof mainSrc === 'string' ? mainSrc : ctx.src, ctx.src);
}

// ---- 2. Math delimiters -------------------------------------------------------------------------

function runLeftRight(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const [a, b] = range(ctx);
  const res = toggleLeftRightEdits(ctx.src, a, b);
  if (res.error === 'nomath') { toast(app, 'Place the caret inside math mode.'); return false; }
  if (res.error === 'nopair') { toast(app, 'No enclosing (...), [...] or \\{...\\} pair found.'); return false; }
  if (res.error === 'sized') { toast(app, 'This pair already uses explicit \\big sizing; use Cycle Big Delimiter Size at Caret.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'upgrade-parens-to-left-right-sizing', res.pos)) return false;
  toast(app, res.mode === 'left' ? 'Added \\left / \\right sizing.' : 'Removed \\left / \\right sizing.');
  return true;
}

function runCycleBig(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleBigDelimEdits(ctx.src, Math.min(ctx.cur.a, ctx.cur.b));
  if (res.error === 'nomath') { toast(app, 'Place the caret inside math mode.'); return false; }
  if (res.error) { toast(app, 'No enclosing delimiter pair found.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-big-delimiter-size-at-caret', res.pos)) return false;
  toast(app, 'Delimiter size: ' + res.size + '.');
  return true;
}

function runAuditDelims(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openMathDelimitersAudit(app, ctx.f, ctx.src);
}

// ---- 3. Custom macros ---------------------------------------------------------------------------

function runExtract(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const [a, b] = range(ctx);
  const sameFile = ctx.f === app.main;
  const mainSrc = app.src(app.main);
  const res = extractToNewcommandEdits(typeof mainSrc === 'string' ? mainSrc : ctx.src, ctx.src, a, b, sameFile);
  if (res.error === 'nosel') { toast(app, 'Select the expression to extract into a \\newcommand first.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'extract-selection-to-newcommand-macro', null, res.sel)) return false;
  toast(app, 'Extracted selection to \\' + res.name + '.');
  return true;
}

function runOperator(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const [a, b] = range(ctx);
  const sameFile = ctx.f === app.main;
  const mainSrc = app.src(app.main);
  const res = insertDeclareOperatorEdits(typeof mainSrc === 'string' ? mainSrc : ctx.src, ctx.src, a, b, sameFile);
  if (res.error === 'exists') { toast(app, '\\' + res.op + ' is already defined.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-declare-math-operator-preamble', null, res.sel)) return false;
  toast(app, (res.already ? '' : 'Declared \\' + res.op + ' in the preamble') + (res.replace ? (res.already ? 'Replaced' : ' and replaced') + ' selection with \\' + res.op : '') + '.');
  return true;
}

function runAuditMacros(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const mainSrc = app.src(app.main);
  return openCustomMacrosAudit(app, ctx.f, typeof mainSrc === 'string' ? mainSrc : ctx.src, ctx.src);
}

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  {
    id: 'insert-booktabs-panel-header-row',
    name: 'Insert Booktabs Panel Header Row',
    title: 'Inside the enclosing tabular, insert \\midrule and a \\multicolumn{N}{l}{\\textit{Panel A: ...}} row at the caret (N from the column spec, Panel letter after existing panels); a 3-column default outside',
    synonyms: ['Panel Header Row', 'Add Panel Divider Row', 'Panel A Row'],
    when: hasFiles,
    run: (app, _args, at) => runPanelHeader(app, at),
  },
  {
    id: 'insert-table-notes-minipage-footer',
    name: 'Insert Table Notes Minipage Footer',
    title: 'Insert a minipage notes footer (Notes: Standard errors in parentheses, significance stars) after \\end{tabular} in the enclosing table, a tablenotes block in threeparttable, or at the caret',
    synonyms: ['Table Notes Footer', 'Significance Stars Footnote', 'Standard Errors Note'],
    when: hasFiles,
    run: (app, _args, at) => runTableNotes(app, at),
  },
  {
    id: 'audit-booktabs-and-table-notes',
    name: 'Audit Booktabs & Table Notes',
    title: 'Check tables for \\hline instead of booktabs rules, vertical bars in column specs, missing \\usepackage{booktabs}, and tables without notes or significance-star legends, with Jump buttons (read-only)',
    synonyms: ['Booktabs Audit', 'Check Table Notes', 'Booktabs Rules Check'],
    when: hasFiles,
    run: (app, _args, at) => runAuditTables(app, at),
  },
  {
    id: 'upgrade-parens-to-left-right-sizing',
    name: 'Upgrade Parens to \\left \\right Sizing',
    title: 'In math, toggle the enclosing or selected (...), [...] or \\{...\\} pair between plain delimiters and \\left( ... \\right) sizing',
    synonyms: ['Auto-size Enclosing Parens', 'Add left right to Parens', 'Plain or left right Parens'],
    when: hasFiles,
    run: (app, _args, at) => runLeftRight(app, at),
  },
  {
    id: 'cycle-big-delimiter-size-at-caret',
    name: 'Cycle Big Delimiter Size at Caret',
    title: 'Cycle the enclosing math delimiter pair through plain, \\bigl/\\bigr, \\Bigl/\\Bigr, \\biggl/\\biggr and \\Biggl/\\Biggr',
    synonyms: ['Step Delimiter Size', 'Bigger Brackets Cycle', 'bigl Bigl biggl Cycle'],
    when: hasFiles,
    run: (app, _args, at) => runCycleBig(app, at),
  },
  {
    id: 'audit-unmatched-math-delimiters',
    name: 'Audit Unmatched Math Delimiters',
    title: 'Check math for unmatched \\left/\\right, mismatched \\bigl/\\bigr sizes, \\left...\\right spanning \\\\ breaks in align/multline, and unbalanced braces, with Jump buttons (read-only)',
    synonyms: ['Math Bracket Balance Audit', 'Check left right Pairs', 'Delimiter Size Mismatch Audit'],
    when: hasFiles,
    run: (app, _args, at) => runAuditDelims(app, at),
  },
  {
    id: 'extract-selection-to-newcommand-macro',
    name: 'Extract Selection to \\newcommand Macro',
    title: 'Define the selected expression as \\newcommand{\\customMacro}{...} in the preamble before \\begin{document} (suffixed if taken) and replace the selection with \\customMacro',
    synonyms: ['Make Macro from Selection', 'Move Selection to Preamble Macro', 'New Macro from Selection'],
    when: hasFiles,
    run: (app, _args, at) => runExtract(app, at),
  },
  {
    id: 'insert-declare-math-operator-preamble',
    name: 'Insert \\DeclareMathOperator in Preamble',
    title: 'Add \\DeclareMathOperator{\\op}{op} before \\begin{document}; a selected word becomes the operator name and is replaced by \\Word inside math',
    synonyms: ['Declare Math Operator', 'Preamble Operator Declaration', 'Define Operator from Word'],
    when: hasFiles,
    run: (app, _args, at) => runOperator(app, at),
  },
  {
    id: 'audit-custom-macros-and-unused-defs',
    name: 'Audit Custom Macros & Unused Definitions',
    title: 'Check preamble \\newcommand, \\renewcommand, \\DeclareMathOperator and \\def definitions for raw \\def, duplicate names, and macros never used in the body, with Jump buttons (read-only)',
    synonyms: ['Unused Macro Definitions Audit', 'Preamble Definition Hygiene', 'Raw def Audit'],
    when: hasFiles,
    run: (app, _args, at) => runAuditMacros(app, at),
  },
]);

export const methods = {};
