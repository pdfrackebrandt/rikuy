// Power-user UI/UX wave 76 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. Plus-minus & sign notation ergonomics (src/ui/plusminus76.js)
// 2. Multiplication operator notation ergonomics (src/ui/multop76.js)
// 3. Perpendicular & parallel relation ergonomics (src/ui/perppar76.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertPlusMinusEdits, cyclePlusMinusEdits, openPlusMinusAudit } from '../ui/plusminus76.js';
import { insertCdotEdits, cycleMulOpEdits, openMulOpAudit } from '../ui/multop76.js';
import { insertPerpEdits, cyclePerpParEdits, openPerpParAudit } from '../ui/perppar76.js';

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

// ---- 1. Plus-minus & sign notation ---------------------------------------------------------------

function runInsertPlusMinus(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertPlusMinusEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-plus-minus', null, res.sel)) return false;
  toast(app, 'Inserted \\pm.');
  return true;
}

function runCyclePlusMinus(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cyclePlusMinusEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on \\pm or \\mp.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-plus-minus-at-caret', res.pos)) return false;
  toast(app, 'Sign: ' + res.from + ' → ' + res.to + '.');
  return true;
}

function runAuditPlusMinus(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openPlusMinusAudit(app, ctx.f);
}

// ---- 2. Multiplication operator notation ---------------------------------------------------------

function runInsertCdot(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertCdotEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-centered-dot-product', null, res.sel)) return false;
  toast(app, 'Inserted \\cdot.');
  return true;
}

function runCycleMulOp(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleMulOpEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a multiplication operator such as \\cdot, \\times or \\ast.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-multiplication-operator-at-caret', res.pos)) return false;
  toast(app, 'Multiplication operator: ' + res.from + ' → ' + res.to + '.');
  return true;
}

function runAuditMulOp(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openMulOpAudit(app, ctx.f);
}

// ---- 3. Perpendicular & parallel relation --------------------------------------------------------

function runInsertPerp(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertPerpEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-perpendicular', null, res.sel)) return false;
  toast(app, 'Inserted \\perp.');
  return true;
}

function runCyclePerpPar(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cyclePerpParEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on \\perp, \\parallel or \\nparallel.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-perpendicular-parallel-at-caret', res.pos)) return false;
  toast(app, 'Relation: ' + res.from + ' → ' + res.to + '.');
  return true;
}

function runAuditPerpPar(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openPerpParAudit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-plus-minus', 'Insert Plus-Minus',
    'Insert \\pm at the caret (replacing the selection; in $...$ outside math)',
    ['Plus Minus Insert', 'PM Sign Insert', 'Plus or Minus Insert'], runInsertPlusMinus),
  cmd('cycle-plus-minus-at-caret', 'Cycle Plus-Minus at Caret',
    'Toggle the sign at the caret between \\pm and \\mp',
    ['Plus Minus Minus Plus Toggle', 'PM MP Toggle', 'Sign Toggle'], runCyclePlusMinus),
  cmd('audit-plus-minus-notation', 'Audit Plus-Minus Notation',
    'Check math for ASCII "+-" / "-+" / "+/-", pasted Unicode ± ∓, and spelled-out "pm" / "plusminus", with Jump buttons (read-only)',
    ['ASCII Plus Minus Check', 'Unicode Plus Minus Check', 'Spelled PM Check'], runAuditPlusMinus),
  cmd('insert-centered-dot-product', 'Insert Centered-Dot Product',
    'Insert \\cdot at the caret (replacing the selection; in $...$ outside math)',
    ['Cdot Insert', 'Dot Product Operator Insert', 'Multiplication Dot Insert'], runInsertCdot),
  cmd('cycle-multiplication-operator-at-caret', 'Cycle Multiplication Operator at Caret',
    'Cycle the multiplication operator at the caret through \\cdot, \\times and \\ast',
    ['Cdot Times Ast Cycle', 'Product Operator Cycle', 'Cross Dot Cycle'], runCycleMulOp),
  cmd('audit-multiplication-notation', 'Audit Multiplication Notation',
    'Check math for an asterisk "*" or a letter "x" used as a product between operands, and pasted Unicode ⋅ · × ∗, with Jump buttons (read-only)',
    ['Asterisk Product Check', 'Letter x Product Check', 'Unicode Multiplication Check'], runAuditMulOp),
  cmd('insert-perpendicular', 'Insert Perpendicular',
    'Insert \\perp at the caret (replacing the selection; in $...$ outside math)',
    ['Perp Insert', 'Orthogonal Symbol Insert', 'Right Angle Relation Insert'], runInsertPerp),
  cmd('cycle-perpendicular-parallel-at-caret', 'Cycle Perpendicular / Parallel at Caret',
    'Cycle the relation at the caret through \\perp, \\parallel and \\nparallel',
    ['Perp Parallel Cycle', 'Orthogonal Parallel Cycle', 'Not Parallel Cycle'], runCyclePerpPar),
  cmd('audit-perpendicular-parallel-notation', 'Audit Perpendicular & Parallel Notation',
    'Check math for ASCII "||" used as parallel between operands, pasted Unicode ⊥ ∥ ∦, and spelled-out "perp" / "parallel", with Jump buttons (read-only)',
    ['ASCII Parallel Check', 'Unicode Perpendicular Check', 'Spelled Parallel Check'], runAuditPerpPar),
]);

export const methods = {};
