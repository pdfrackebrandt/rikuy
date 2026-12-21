// Power-user UI/UX wave 36 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. Macro, Notation & Symbol Ergonomics (src/ui/notationpower.js):
//    - Insert \DeclareMathOperator in Preamble from Selection / Word
//    - Audit Custom Macros Used vs. Defined in Preamble (Modal)
//    - Cycle Math Accent on Symbol at Caret (\hat -> \tilde -> \bar -> \vec -> \dot -> plain)
// 2. Economics, Proof & Theorem Authoring (src/ui/theoremergo.js):
//    - Insert Theorem / Lemma / Proposition / Corollary / Definition Block (Modal Picker)
//    - Audit Theorems / Lemmas / Propositions Missing a Following Proof (Modal)
//    - Cycle Enclosing cases <-> dcases <-> rcases (or Wrap Selection in dcases)
// 3. Submission & Journal Formatting Polish (src/ui/journalprep.js):
//    - Toggle Double-Spacing (setspace \doublespacing)
//    - Toggle Referee Line Numbers (lineno \linenumbers)
//    - Audit Long Unbreakable Inline Math & Wide Tables (Modal)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertDeclareMathOperatorEdit, openUnusedMacrosAuditModal, cycleMathAccentEdit } from '../ui/notationpower.js';
import { openTheoremEnvPicker, openUnprovedTheoremsAuditModal, cycleCasesEnvironmentEdit } from '../ui/theoremergo.js';
import { toggleDoubleSpacingEdit, toggleLineNumbersEdit, openOverfullRiskAuditModal } from '../ui/journalprep.js';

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

// ---- 1. Macro, Notation & Symbol Ergonomics -----------------------------------------------------

function runInsertDeclareMathOperator(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, 'Open a document and place the caret on an operator name.'); return false; }
  const res = insertDeclareMathOperatorEdit(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, res.error); return false; }
  commitEdits(app, ctx.cur, res.edits, 'insert-declare-math-operator', res.caret);
  toast(app, res.declared
    ? 'Declared \\DeclareMathOperator' + (res.star ? '*' : '') + '{\\' + res.name + '} in preamble.'
    : 'Replaced bare word with \\' + res.name + ' (already declared).');
  return true;
}

function runCycleMathAccent(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, 'Open a document and place the caret on a math symbol.'); return false; }
  const res = cycleMathAccentEdit(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, res.error); return false; }
  commitEdits(app, ctx.cur, res.edits, 'cycle-math-accent', res.caret);
  toast(app, res.nextAccent
    ? 'Math accent: \\' + res.nextAccent + '{...}'
    : 'Removed math accent (plain symbol).');
  return true;
}

// ---- 2. Economics, Proof & Theorem Authoring ----------------------------------------------------

function runInsertTheoremEnvBlock(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, 'Open a document first.'); return false; }
  return openTheoremEnvPicker(app, ctx.cur, commitEdits);
}

function runCycleCasesEnvironment(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, 'Open a document first.'); return false; }
  const res = cycleCasesEnvironmentEdit(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, res.error); return false; }
  commitEdits(app, ctx.cur, res.edits, 'cycle-cases-environment', res.caret);
  if (res.mode === 'cycle') {
    toast(app, 'Cycled cases environment: ' + res.oldEnv + ' \u2192 ' + res.nextEnv + (res.addedMathtools ? ' (+ mathtools).' : '.'));
  } else {
    toast(app, 'Wrapped selection in \\begin{dcases}...\\end{dcases}' + (res.addedMathtools ? ' (+ mathtools).' : '.'));
  }
  return true;
}

// ---- 3. Submission & Journal Formatting Polish --------------------------------------------------

function runToggleDoubleSpacing(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, 'Open a document first.'); return false; }
  const res = toggleDoubleSpacingEdit(ctx.src);
  if (res.error) { toast(app, res.error); return false; }
  commitEdits(app, ctx.cur, res.edits, 'toggle-double-spacing');
  toast(app, res.enabled
    ? 'Enabled double-spacing (setspace + \\doublespacing).'
    : 'Disabled double-spacing.');
  return true;
}

function runToggleLineNumbers(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, 'Open a document first.'); return false; }
  const res = toggleLineNumbersEdit(ctx.src);
  if (res.error) { toast(app, res.error); return false; }
  commitEdits(app, ctx.cur, res.edits, 'toggle-line-numbers');
  toast(app, res.enabled
    ? 'Enabled referee line numbers (lineno + \\linenumbers).'
    : 'Disabled referee line numbers.');
  return true;
}

register([
  {
    id: 'insert-declare-math-operator',
    name: 'Insert \\DeclareMathOperator in Preamble from Selection / Word',
    title: 'Declare the selected or caret word as a math operator in the preamble and prefix it with a backslash',
    synonyms: ['Declare Math Operator', 'Add Math Operator', 'DeclareMathOperator', 'New Math Operator', 'Argmax Operator'],
    when: hasFiles,
    run: (app, _args, at) => runInsertDeclareMathOperator(app, at),
  },
  {
    id: 'audit-unused-custom-macros',
    name: 'Audit Custom Macros Used vs. Defined in Preamble',
    title: 'Scan preamble custom macros, highlight unused definitions, jump to them, or remove unused definitions in one Undo step',
    synonyms: ['Audit Unused Macros', 'Unused Preamble Macros', 'Custom Macro Usage Audit', 'Clean Unused Macros'],
    when: hasFiles,
    run: (app) => openUnusedMacrosAuditModal(app, commitEdits),
  },
  {
    id: 'cycle-math-accent',
    name: 'Cycle Math Accent on Symbol at Caret',
    title: 'Cycle math accent around symbol or selection: \\hat -> \\tilde -> \\bar -> \\vec -> \\dot -> plain',
    synonyms: ['Toggle Math Accent', 'Hat Tilde Bar Vec Dot', 'Accent Symbol', 'Cycle Hat Tilde'],
    when: hasFiles,
    run: (app, _args, at) => runCycleMathAccent(app, at),
  },
  {
    id: 'insert-theorem-env-block',
    name: 'Insert Theorem / Lemma / Proposition / Corollary / Definition Block',
    title: 'Open a keyboard picker to insert a theorem-like environment with optional title and auto-generated label',
    synonyms: ['Insert Theorem Block', 'New Lemma', 'Insert Proposition', 'Insert Corollary', 'Insert Definition', 'Theorem Picker'],
    when: hasFiles,
    run: (app, _args, at) => runInsertTheoremEnvBlock(app, at),
  },
  {
    id: 'audit-unproved-theorems',
    name: 'Audit Theorems / Lemmas / Propositions Missing a Proof',
    title: 'Find theorem, lemma, proposition, and corollary environments without a following or referencing proof',
    synonyms: ['Unproved Theorems Audit', 'Missing Proofs', 'Check Theorem Proofs', 'Audit Proofs'],
    when: hasFiles,
    run: (app) => openUnprovedTheoremsAuditModal(app),
  },
  {
    id: 'cycle-cases-environment',
    name: 'Cycle Enclosing cases / dcases / rcases (or Wrap in dcases)',
    title: 'Cycle enclosing cases -> dcases -> rcases -> cases (adding mathtools if needed), or wrap selection in dcases',
    synonyms: ['Toggle dcases', 'Cycle Cases', 'Wrap in dcases', 'Switch cases rcases'],
    when: hasFiles,
    run: (app, _args, at) => runCycleCasesEnvironment(app, at),
  },
  {
    id: 'toggle-double-spacing',
    name: 'Toggle Double-Spacing (setspace \\doublespacing)',
    title: 'Toggle \\usepackage{setspace} and \\doublespacing in the preamble for referee drafts',
    synonyms: ['Double Spacing', 'Referee Double Space', 'Setspace Doublespacing', 'Toggle Doublespacing'],
    when: hasFiles,
    run: (app, _args, at) => runToggleDoubleSpacing(app, at),
  },
  {
    id: 'toggle-line-numbers',
    name: 'Toggle Referee Line Numbers (lineno \\linenumbers)',
    title: 'Toggle \\usepackage{lineno} in preamble and \\linenumbers after \\begin{document} for peer review',
    synonyms: ['Referee Line Numbers', 'Lineno', 'Toggle Linenumbers', 'Peer Review Line Numbers'],
    when: hasFiles,
    run: (app, _args, at) => runToggleLineNumbers(app, at),
  },
  {
    id: 'audit-overfull-risk-lines',
    name: 'Audit Long Unbreakable Inline Math & Wide Tables',
    title: 'Scan document body for long inline math (>80 chars), long \\texttt/\\url (>60 chars), and unprotected wide tables (>=7 cols)',
    synonyms: ['Overfull Hbox Audit', 'Wide Table Audit', 'Long Inline Math Audit', 'Overfull Risk Lines'],
    when: hasFiles,
    run: (app) => openOverfullRiskAuditModal(app),
  },
]);

export const methods = {};
