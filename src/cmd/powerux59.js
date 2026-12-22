// Power-user UI/UX wave 59 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. Math Display/Inline & Delimiter Ergonomics (src/ui/mathmode59.js):
//    - Convert Inline Math to Numbered Equation
//    - Convert Display Math to Inline Math
//    - Audit Math Delimiters & Legacy Dollars (read-only)
// 2. Theorems, Definitions & Proof Declarations (src/ui/thmkit59.js):
//    - Insert Definition & Example Pair
//    - Cycle Theorem Environment Kind
//    - Audit Theorem Envs & Declarations (read-only)
// 3. Glossary, Acronyms & Index Hygiene (src/ui/gloss59.js):
//    - Insert Glossary Entry Definition
//    - Wrap Selection in \gls Reference
//    - Audit Glossary & Index Hygiene (read-only)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import {
  convertInlineMathToDisplayEquationEdits,
  convertDisplayMathToInlineMathEdits,
  openMathDelimitersAudit,
} from '../ui/mathmode59.js';
import {
  insertDefinitionAndExamplePairEdits,
  cycleTheoremEnvironmentKindEdits,
  openTheoremEnvsAudit,
} from '../ui/thmkit59.js';
import {
  insertGlossaryEntryDefinitionEdits,
  wrapSelectionInGlsReferenceEdits,
  openGlossaryIndexAudit,
} from '../ui/gloss59.js';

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

// ---- 1. Math Display/Inline & Delimiter Ergonomics -----------------------------------------------

function runInlineToDisplayEq(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = convertInlineMathToDisplayEquationEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!res.ok) {
    toast(app, 'Place the caret inside inline math ($...$ or \\(...\\)) first.');
    return false;
  }
  commitEdits(app, ctx.cur, mapEdits(ctx.f, res.edits), 'convert-inline-math-to-display-equation', null, res.sel);
  toast(app, 'Converted inline math to numbered equation (\\label{' + res.label + '}).');
  return true;
}

function runDisplayToInline(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = convertDisplayMathToInlineMathEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!res.ok) {
    toast(app, 'Place the caret inside display math (\\[...\\], $$...$$, or equation) first.');
    return false;
  }
  commitEdits(app, ctx.cur, mapEdits(ctx.f, res.edits), 'convert-display-math-to-inline-math', res.caret);
  toast(app, 'Converted display math to inline $...$.');
  return true;
}

function runAuditMathDelimiters(app, at) {
  const ctx = ctxOf(app, at);
  return openMathDelimitersAudit(app, ctx ? ctx.f : null);
}

// ---- 2. Theorems, Definitions & Proof Declarations -----------------------------------------------

function runInsertDefExamplePair(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertDefinitionAndExamplePairEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  commitEdits(app, ctx.cur, mapEdits(ctx.f, res.edits), 'insert-definition-and-example-pair', null, res.sel);
  toast(app, 'Inserted Definition & Example pair (' + res.defLabel + ', ' + res.exLabel + ').');
  return true;
}

function runCycleTheoremKind(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleTheoremEnvironmentKindEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!res.ok) {
    toast(app, 'Place the caret inside a theorem-like environment first.');
    return false;
  }
  commitEdits(app, ctx.cur, mapEdits(ctx.f, res.edits), 'cycle-theorem-environment-kind');
  toast(app, 'Cycled environment: ' + res.from + ' -> ' + res.to + (res.labelUpdated ? ' (label prefix updated).' : '.'));
  return true;
}

function runAuditTheoremEnvs(app, at) {
  const ctx = ctxOf(app, at);
  return openTheoremEnvsAudit(app, ctx ? ctx.f : null);
}

// ---- 3. Glossary, Acronyms & Index Hygiene -------------------------------------------------------

function runInsertGlossaryEntry(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertGlossaryEntryDefinitionEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.skipped) {
    toast(app, 'Glossary entry "' + res.key + '" is already defined.');
    return true;
  }
  commitEdits(app, ctx.cur, mapEdits(ctx.f, res.edits), 'insert-glossary-entry-definition', null, res.sel);
  toast(app, res.isAcronym
    ? 'Inserted \\newacronym{' + res.key + '} in preamble.'
    : 'Inserted \\newglossaryentry{' + res.key + '} in preamble.');
  return true;
}

function runWrapGlsRef(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = wrapSelectionInGlsReferenceEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!res.ok) {
    toast(app, 'Select a term or place the caret on a word to wrap in \\gls{...}.');
    return false;
  }
  commitEdits(app, ctx.cur, mapEdits(ctx.f, res.edits), 'wrap-selection-in-gls-reference', res.caret);
  toast(app, 'Wrapped "' + res.term + '" in \\gls{' + res.slug + '}.');
  return true;
}

function runAuditGlossaryIndex(app, at) {
  const ctx = ctxOf(app, at);
  return openGlossaryIndexAudit(app, ctx ? ctx.f : null);
}

register([
  {
    id: 'convert-inline-math-to-display-equation',
    name: 'Convert Inline Math to Numbered Equation',
    title: 'Convert enclosing $...$ or \\(...\\) inline math into a numbered \\begin{equation}\\label{eq:item}...\\end{equation} block',
    synonyms: ['Inline Math to Numbered Equation', 'Promote Inline Math to Equation Block', 'Wrap Inline Formula in Equation'],
    when: hasFiles,
    run: (app, _args, at) => runInlineToDisplayEq(app, at),
  },
  {
    id: 'convert-display-math-to-inline-math',
    name: 'Convert Display Math to Inline Math',
    title: 'Convert enclosing \\[...\\], $$...$$, or equation/equation* block into $...$ inline math, stripping \\label{...}',
    synonyms: ['Display Math to Inline Dollar', 'Demote Equation to Inline Math', 'Flatten Display Formula to Inline'],
    when: hasFiles,
    run: (app, _args, at) => runDisplayToInline(app, at),
  },
  {
    id: 'audit-math-delimiters-and-legacy-dollars',
    name: 'Audit Math Delimiters & Legacy Dollars',
    title: 'Audit the document body for legacy $$...$$ display math, unmatched $/\\(/\\)/\\[/\\] delimiters, and empty math spans with Jump buttons',
    synonyms: ['Math Delimiter Audit', 'Check Legacy Double Dollars', 'Unmatched Math Delimiters Check'],
    when: hasFiles,
    run: (app, _args, at) => runAuditMathDelimiters(app, at),
  },
  {
    id: 'insert-definition-and-example-pair',
    name: 'Insert Definition & Example Pair',
    title: 'Insert a labeled \\begin{definition}[Key Concept] and \\begin{example} scaffold pair with auto-uniquified labels',
    synonyms: ['Definition Example Scaffold', 'Insert Concept Definition and Example', 'Definition and Example Pair'],
    when: hasFiles,
    run: (app, _args, at) => runInsertDefExamplePair(app, at),
  },
  {
    id: 'cycle-theorem-environment-kind',
    name: 'Cycle Theorem Environment Kind',
    title: 'Cycle enclosing theorem-like environment (theorem -> proposition -> lemma -> corollary -> definition -> assumption -> remark) and sync standard label prefix',
    synonyms: ['Switch Theorem Kind', 'Rotate Theorem Proposition Lemma', 'Cycle Theorem Env Kind'],
    when: hasFiles,
    run: (app, _args, at) => runCycleTheoremKind(app, at),
  },
  {
    id: 'audit-theorem-envs-and-declarations',
    name: 'Audit Theorem Envs & Declarations',
    title: 'Audit theorem-like environments for missing \\newtheorem declarations, missing \\label{...}, and proof used without amsthm with Jump buttons',
    synonyms: ['Theorem Declaration Audit', 'Check Newtheorem and Amsthm', 'Audit Theorem Labels'],
    when: hasFiles,
    run: (app, _args, at) => runAuditTheoremEnvs(app, at),
  },
  {
    id: 'insert-glossary-entry-definition',
    name: 'Insert Glossary Entry Definition',
    title: 'Insert \\newglossaryentry or \\newacronym (for 2-8 letter ALL-CAPS acronyms) right before \\begin{document}, skipping existing keys',
    synonyms: ['Add Glossary Entry', 'Insert Newacronym Definition', 'Define Glossary Term in Preamble'],
    when: hasFiles,
    run: (app, _args, at) => runInsertGlossaryEntry(app, at),
  },
  {
    id: 'wrap-selection-in-gls-reference',
    name: 'Wrap Selection in \\gls Reference',
    title: 'Wrap the selected text or word at caret in \\gls{slug} using a lowercase alphanumeric/hyphen slug key',
    synonyms: ['Wrap in Glossary Reference', 'Convert Term to Gls Command', 'Glossary Ref Wrap'],
    when: hasFiles,
    run: (app, _args, at) => runWrapGlsRef(app, at),
  },
  {
    id: 'audit-glossary-and-index-hygiene',
    name: 'Audit Glossary & Index Hygiene',
    title: 'Audit \\gls/\\acr* and \\index usage for undefined keys, unused definitions, and missing glossaries/makeidx packages with Jump buttons',
    synonyms: ['Glossary and Index Audit', 'Check Undefined Gls Keys', 'Acronym and Index Hygiene'],
    when: hasFiles,
    run: (app, _args, at) => runAuditGlossaryIndex(app, at),
  },
]);

export const methods = {};
