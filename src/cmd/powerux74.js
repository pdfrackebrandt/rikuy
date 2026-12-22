// Power-user UI/UX wave 74 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. Summation & product notation ergonomics (src/ui/sumprod74.js)
// 2. Approximation & equivalence relation ergonomics (src/ui/approx74.js)
// 3. Set membership & inclusion notation ergonomics (src/ui/setrel74.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertSummationEdits, cycleSumProdEdits, openSumProdAudit } from '../ui/sumprod74.js';
import { insertApproxEdits, cycleApproxEdits, openApproxAudit } from '../ui/approx74.js';
import { insertInEdits, cycleSetRelEdits, openSetRelAudit } from '../ui/setrel74.js';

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

// ---- 1. Summation & product notation -------------------------------------------------------------

function runInsertSummation(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertSummationEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-summation', null, res.sel)) return false;
  toast(app, 'Inserted \\sum_{i=1}^{n} ' + res.summand + '.');
  return true;
}

function runCycleSumProd(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleSumProdEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a \\sum, \\prod or \\coprod operator.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-summation-product-at-caret', res.pos)) return false;
  toast(app, 'Big operator: ' + res.from + ' → ' + res.to + '.');
  return true;
}

function runAuditSumProd(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openSumProdAudit(app, ctx.f);
}

// ---- 2. Approximation & equivalence relations ----------------------------------------------------

function runInsertApprox(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertApproxEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-approximately-equal', null, res.sel)) return false;
  toast(app, 'Inserted \\approx.');
  return true;
}

function runCycleApprox(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleApproxEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a relation such as \\approx, \\sim, \\simeq, \\cong, \\equiv or \\propto.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-approximation-relation-at-caret', res.pos)) return false;
  toast(app, 'Relation: ' + res.from + ' → ' + res.to + '.');
  return true;
}

function runAuditApprox(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openApproxAudit(app, ctx.f);
}

// ---- 3. Set membership & inclusion notation ------------------------------------------------------

function runInsertIn(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertInEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-element-of', null, res.sel)) return false;
  toast(app, 'Inserted \\in.');
  return true;
}

function runCycleSetRel(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleSetRelEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a set relation such as \\in, \\notin, \\subset or \\subseteq.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-set-relation-at-caret', res.pos)) return false;
  toast(app, 'Set relation: ' + res.from + ' → ' + res.to + '.');
  return true;
}

function runAuditSetRel(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openSetRelAudit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-summation', 'Insert Summation',
    'Insert \\sum_{i=1}^{n} x_i at the caret (the selection becomes the summand; in $...$ outside math), with the summand selected',
    ['Sum Insert', 'Sigma Sum Insert', 'Summation With Limits Insert'], runInsertSummation),
  cmd('cycle-summation-product-at-caret', 'Cycle Summation / Product at Caret',
    'Cycle the big operator at the caret through \\sum, \\prod and \\coprod, keeping its limits',
    ['Sum to Prod Cycle', 'Coproduct Cycle', 'Big Operator Sum Prod Cycle'], runCycleSumProd),
  cmd('audit-summation-and-product-notation', 'Audit Summation & Product Notation',
    'Check math for spelled-out "sum" / "prod" / "product", unbraced multi-part limits such as \\sum_i=1, and \\sum / \\prod without limits, with Jump buttons (read-only)',
    ['Spelled Sum Check', 'Unbraced Sum Limit Check', 'Sum Without Limits Audit'], runAuditSumProd),
  cmd('insert-approximately-equal', 'Insert Approximately Equal',
    'Insert \\approx at the caret (replacing the selection; in $...$ outside math)',
    ['Approx Insert', 'Approximately Equal Insert', 'Approximation Sign Insert'], runInsertApprox),
  cmd('cycle-approximation-relation-at-caret', 'Cycle Approximation Relation at Caret',
    'Cycle the relation at the caret through \\approx, \\sim, \\simeq, \\cong, \\equiv and \\propto',
    ['Approx Sim Equiv Cycle', 'Tilde Relation Cycle', 'Proportionality Cycle'], runCycleApprox),
  cmd('audit-approximation-notation', 'Audit Approximation Notation',
    'Check math for ASCII "~=" / "~~" / "=:=" relations, spelled-out "approx", and pasted Unicode ≈ ≅ ∼ ≡ ∝, with Jump buttons (read-only)',
    ['ASCII Approx Check', 'Spelled Approx Check', 'Unicode Approx Audit'], runAuditApprox),
  cmd('insert-element-of', 'Insert Element-Of',
    'Insert \\in at the caret (replacing the selection; in $...$ outside math)',
    ['Membership Insert', 'Element Of Insert', 'Set Membership Insert'], runInsertIn),
  cmd('cycle-set-relation-at-caret', 'Cycle Set Relation at Caret',
    'Cycle the set relation at the caret through \\in, \\notin, \\subset, \\subseteq, \\supset and \\supseteq',
    ['Membership Subset Cycle', 'Subset Supset Cycle', 'Inclusion Relation Cycle'], runCycleSetRel),
  cmd('audit-set-relation-notation', 'Audit Set Relation Notation',
    'Check math for spelled-out "subset" / "notin" and similar words, pasted Unicode ∈ ∉ ⊂ ⊆ ⊃ ⊇, and reversed membership \\ni / \\owns, with Jump buttons (read-only)',
    ['Spelled Subset Check', 'Unicode Membership Check', 'Set Inclusion Audit'], runAuditSetRel),
]);

export const methods = {};
