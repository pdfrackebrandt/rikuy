// Power-user UI/UX wave 70 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. Binomial coefficient notation ergonomics (src/ui/binom70.js)
// 2. Radical & root notation ergonomics (src/ui/root70.js)
// 3. Logic, quantifier & implication notation ergonomics (src/ui/logic70.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertBinomialCoefficientEdits, cycleBinomialNotationEdits, openBinomialNotationAudit, BINOM_LABELS } from '../ui/binom70.js';
import { insertSquareRootEdits, cycleRootNotationEdits, openRadicalNotationAudit } from '../ui/root70.js';
import { insertQuantifiedStatementEdits, cycleImplicationArrowEdits, openLogicNotationAudit } from '../ui/logic70.js';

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
  return { f: cur.f, cur, src };
}

// ---- 1. Binomial coefficient notation ------------------------------------------------------------

function runInsertBinom(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertBinomialCoefficientEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-binomial-coefficient', null, res.sel)) return false;
  toast(app, 'Inserted binomial coefficient \\binom{n}{k}.' + (res.addedAms ? ' Added \\usepackage{amsmath}.' : ''));
  return true;
}

function runCycleBinom(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleBinomialNotationEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error === 'chained') { toast(app, 'Chained \\choose expressions are left alone.'); return false; }
  if (res.error) { toast(app, 'Place the caret on a binomial such as \\binom{n}{k} or {n \\choose k}.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-binomial-notation-at-caret', res.pos)) return false;
  toast(app, 'Binomial notation: ' + BINOM_LABELS[res.from] + ' → ' + BINOM_LABELS[res.to] + '.');
  return true;
}

function runAuditBinom(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openBinomialNotationAudit(app, ctx.f);
}

// ---- 2. Radical & root notation ------------------------------------------------------------------

function runInsertSqrt(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertSquareRootEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-square-root', null, res.sel)) return false;
  toast(app, 'Inserted \\sqrt{' + res.inner + '}.');
  return true;
}

function runCycleRoot(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleRootNotationEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a root such as \\sqrt{x}, \\sqrt[3]{x} or x^{1/2}.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-root-notation-at-caret', res.pos)) return false;
  toast(app, 'Root notation: ' + res.from + ' → ' + res.to + '.');
  return true;
}

function runAuditRoot(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openRadicalNotationAudit(app, ctx.f);
}

// ---- 3. Logic, quantifier & implication notation -------------------------------------------------

function runInsertQuant(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertQuantifiedStatementEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-quantified-statement', null, res.sel)) return false;
  toast(app, 'Inserted quantified statement \\forall x \\in X \\colon P(x).');
  return true;
}

function runCycleArrow(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleImplicationArrowEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on an implication arrow in math (\\Rightarrow, \\implies, \\to, \\Leftrightarrow, \\iff).'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-implication-arrow-at-caret', res.pos)) return false;
  toast(app, 'Implication arrow: ' + res.from + ' → ' + res.to + '.');
  return true;
}

function runAuditLogic(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openLogicNotationAudit(app, ctx.f);
}

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  {
    id: 'insert-binomial-coefficient',
    name: 'Insert Binomial Coefficient',
    title: 'Insert \\binom{n}{k} at the caret (in $...$ outside math); a selection becomes the top entry, or splits on a comma into top and bottom; adds \\usepackage{amsmath} when missing',
    synonyms: ['n Choose k Scaffold', 'Combinations Coefficient', 'Binom Insert'],
    when: hasFiles,
    run: (app, _args, at) => runInsertBinom(app, at),
  },
  {
    id: 'cycle-binomial-notation-at-caret',
    name: 'Cycle Binomial Notation at Caret',
    title: 'Cycle the binomial coefficient at the caret through \\binom{n}{k}, \\dbinom{n}{k}, \\tbinom{n}{k} and the legacy {n \\choose k}',
    synonyms: ['dbinom tbinom Cycle', 'Choose Notation Cycle', 'Binomial Style Cycle'],
    when: hasFiles,
    run: (app, _args, at) => runCycleBinom(app, at),
  },
  {
    id: 'audit-binomial-notation',
    name: 'Audit Binomial Notation',
    title: 'Check math for legacy {n \\choose k}, parenthesised \\atop stacks, inline C(n, k) binomials, and \\binom used without amsmath, with Jump buttons (read-only)',
    synonyms: ['Legacy choose Check', 'C(n, k) Form Check', 'Binomial Style Audit'],
    when: hasFiles,
    run: (app, _args, at) => runAuditBinom(app, at),
  },
  {
    id: 'insert-square-root',
    name: 'Insert Square Root',
    title: 'Insert \\sqrt{x} at the caret (wrapping the selection as the radicand; in $...$ outside math), with the radicand selected',
    synonyms: ['Radical Scaffold', 'Sqrt Insert', 'Wrap Selection in Square Root'],
    when: hasFiles,
    run: (app, _args, at) => runInsertSqrt(app, at),
  },
  {
    id: 'cycle-root-notation-at-caret',
    name: 'Cycle Root Notation at Caret',
    title: 'Cycle the root at the caret through \\sqrt{x}, the fractional power x^{1/2} and the parenthesised (x)^{1/2} (n-th roots: \\sqrt[n]{x} and x^{1/n})',
    synonyms: ['Radical to Fractional Power', 'Square Root Exponent Cycle', 'nth Root Notation Cycle'],
    when: hasFiles,
    run: (app, _args, at) => runCycleRoot(app, at),
  },
  {
    id: 'audit-radical-notation',
    name: 'Audit Radical Notation',
    title: 'Check math for unbraced radicands such as \\sqrt x or \\sqrt2, nested radicals without parentheses, and documents mixing \\sqrt with fractional exponents like x^{1/2}, with Jump buttons (read-only)',
    synonyms: ['Unbraced Radicand Check', 'Nested Square Root Check', 'Root Style Mix Audit'],
    when: hasFiles,
    run: (app, _args, at) => runAuditRoot(app, at),
  },
  {
    id: 'insert-quantified-statement',
    name: 'Insert Quantified Statement',
    title: 'Insert \\forall x \\in X \\colon P(x) at the caret (in $...$ outside math); a selection becomes the quantified variable',
    synonyms: ['For All Statement Scaffold', 'Universal Quantifier Insert', 'Quantifier Statement Scaffold'],
    when: hasFiles,
    run: (app, _args, at) => runInsertQuant(app, at),
  },
  {
    id: 'cycle-implication-arrow-at-caret',
    name: 'Cycle Implication Arrow at Caret',
    title: 'Cycle the implication or equivalence arrow at the caret in math through \\Rightarrow, \\implies, \\to, \\Leftrightarrow and \\iff',
    synonyms: ['Rightarrow implies Cycle', 'Iff Equivalence Arrow Cycle', 'Logical Arrow Style Cycle'],
    when: hasFiles,
    run: (app, _args, at) => runCycleArrow(app, at),
  },
  {
    id: 'audit-logic-and-implication-notation',
    name: 'Audit Logic & Implication Notation',
    title: 'Check math for ASCII arrows such as ->, =>, <- and <=> and for spelled-out quantifiers "forall" and "exists", with Jump buttons (read-only)',
    synonyms: ['ASCII Arrow in Math Check', 'Spelled-out Quantifier Check', 'Implication Notation Audit'],
    when: hasFiles,
    run: (app, _args, at) => runAuditLogic(app, at),
  },
]);

export const methods = {};
