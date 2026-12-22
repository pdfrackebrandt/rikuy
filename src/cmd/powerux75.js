// Power-user UI/UX wave 75 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. Set operation notation ergonomics (src/ui/setop75.js)
// 2. Function arrow & map notation ergonomics (src/ui/fnarrow75.js)
// 3. Blackboard number set notation ergonomics (src/ui/numset75.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertUnionEdits, cycleSetOpEdits, openSetOpAudit } from '../ui/setop75.js';
import { insertMapsToEdits, cycleFnArrowEdits, openFnArrowAudit } from '../ui/fnarrow75.js';
import { insertRealSetEdits, cycleNumberSetEdits, openNumberSetAudit } from '../ui/numset75.js';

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

// ---- 1. Set operation notation -------------------------------------------------------------------

function runInsertUnion(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertUnionEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-union', null, res.sel)) return false;
  toast(app, 'Inserted \\cup.');
  return true;
}

function runCycleSetOp(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleSetOpEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a set operation such as \\cup, \\cap, \\setminus or \\bigcup.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-set-operation-at-caret', res.pos)) return false;
  toast(app, 'Set operation: ' + res.from + ' → ' + res.to + '.');
  return true;
}

function runAuditSetOp(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openSetOpAudit(app, ctx.f);
}

// ---- 2. Function arrow & map notation ------------------------------------------------------------

function runInsertMapsTo(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertMapsToEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-maps-to', null, res.sel)) return false;
  toast(app, 'Inserted \\mapsto.');
  return true;
}

function runCycleFnArrow(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleFnArrowEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a function arrow such as \\to, \\mapsto, \\rightarrow or \\hookrightarrow.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-function-arrow-at-caret', res.pos)) return false;
  toast(app, 'Arrow: ' + res.from + ' → ' + res.to + '.');
  return true;
}

function runAuditFnArrow(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openFnArrowAudit(app, ctx.f);
}

// ---- 3. Blackboard number set notation -----------------------------------------------------------

function runInsertRealSet(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertRealSetEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-real-number-set', null, res.sel)) return false;
  toast(app, 'Inserted \\mathbb{' + res.letter + '}.');
  return true;
}

function runCycleNumberSet(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleNumberSetEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a number set \\mathbb{R}, \\mathbb{N}, \\mathbb{Z}, \\mathbb{Q} or \\mathbb{C}.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-number-set-at-caret', res.pos)) return false;
  toast(app, 'Number set: ' + res.from + ' → ' + res.to + '.');
  return true;
}

function runAuditNumberSet(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openNumberSetAudit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-union', 'Insert Union',
    'Insert \\cup at the caret (replacing the selection; in $...$ outside math)',
    ['Union Insert', 'Set Union Insert', 'Cup Insert'], runInsertUnion),
  cmd('cycle-set-operation-at-caret', 'Cycle Set Operation at Caret',
    'Cycle the set operation at the caret through \\cup, \\cap and \\setminus (big operators: \\bigcup, \\bigcap, \\bigsqcup)',
    ['Union Intersection Cycle', 'Cup Cap Setminus Cycle', 'Set Difference Cycle'], runCycleSetOp),
  cmd('audit-set-operation-notation', 'Audit Set Operation Notation',
    'Check math for spelled-out "union" / "cap" / "setminus", pasted Unicode ∪ ∩ ∖ ⋃ ⋂, and deprecated \\union / \\intersection, with Jump buttons (read-only)',
    ['Spelled Union Check', 'Unicode Union Check', 'Deprecated union Command Audit'], runAuditSetOp),
  cmd('insert-maps-to', 'Insert Maps-To',
    'Insert \\mapsto at the caret (replacing the selection; in $...$ outside math)',
    ['Mapsto Insert', 'Maps To Insert', 'Function Map Arrow Insert'], runInsertMapsTo),
  cmd('cycle-function-arrow-at-caret', 'Cycle Function Arrow at Caret',
    'Cycle the arrow at the caret through \\to, \\mapsto, \\rightarrow, \\longrightarrow and \\hookrightarrow',
    ['Maps To Arrow Cycle', 'Function Map Arrow Cycle', 'Long Right Arrow Cycle'], runCycleFnArrow),
  cmd('audit-function-arrow-notation', 'Audit Function Arrow & Map Notation',
    'Check math for ASCII "->" / "|->" / "=>" arrows, pasted Unicode → ↦ ⇒, and a plain ":" in function signatures such as f : X \\to Y, with Jump buttons (read-only)',
    ['ASCII Arrow Check', 'Unicode Arrow Check', 'Function Signature Colon Audit'], runAuditFnArrow),
  cmd('insert-real-number-set', 'Insert Real Number Set',
    'Insert \\mathbb{R} at the caret (a selected single letter R, N, Z, Q or C becomes \\mathbb of that letter; in $...$ outside math)',
    ['Blackboard R Insert', 'Reals Insert', 'Number Set Insert'], runInsertRealSet),
  cmd('cycle-number-set-at-caret', 'Cycle Number Set at Caret',
    'Cycle the blackboard number set at the caret through \\mathbb{R}, \\mathbb{N}, \\mathbb{Z}, \\mathbb{Q} and \\mathbb{C}',
    ['Blackboard Number Set Cycle', 'Reals Naturals Integers Cycle', 'Number Domain Cycle'], runCycleNumberSet),
  cmd('audit-number-set-notation', 'Audit Number Set Notation',
    'Check math for bold \\mathbf{R} / \\bf R used as number sets, legacy \\Bbb, and pasted Unicode ℝ ℕ ℤ ℚ ℂ, with Jump buttons (read-only)',
    ['Bold Number Set Check', 'Legacy Bbb Check', 'Unicode Blackboard Audit'], runAuditNumberSet),
]);

export const methods = {};
