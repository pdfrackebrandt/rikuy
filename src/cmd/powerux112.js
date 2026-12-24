// Power-user UI/UX wave 112 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. Diagonal-up stroke notation ergonomics (src/ui/diagup112.js)
// 2. Diagonal-down stroke notation ergonomics (src/ui/diagdown112.js)
// 3. Crossed diagonal strokes notation ergonomics (src/ui/diagcross112.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertDiagUpEdits, cycleDiagonalStrokeEdits, openDiagUpAudit } from '../ui/diagup112.js';
import { insertDiagDownEdits, flipDiagonalStrokeEdits, openDiagDownAudit } from '../ui/diagdown112.js';
import { insertDiagCrossEdits, swapDiagonalStrokePairEdits, openDiagCrossAudit } from '../ui/diagcross112.js';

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



// ---- 1. Diagonal-Up strokes --------------------

function runInsertDiagUp(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertDiagUpEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-diagup-stroke', null, res.sel)) return false;
  toast(app, 'Inserted \\diagup' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleDiagonalStroke(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleDiagonalStrokeEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a diagonal stroke such as \\diagup or \\diagdown.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-diagonal-stroke-at-caret', res.pos)) return false;
  toast(app, 'Diagonal Stroke: ' + res.from + ' \u2192 ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditDiagUp(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openDiagUpAudit(app, ctx.f);
}

// ---- 2. Diagonal-Down strokes --------------------

function runInsertDiagDown(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertDiagDownEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-diagdown-stroke', null, res.sel)) return false;
  toast(app, 'Inserted \\diagdown' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runFlipDiagonalStroke(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = flipDiagonalStrokeEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a diagonal stroke such as \\diagup or \\diagdown.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'flip-diagonal-stroke-at-caret', res.pos)) return false;
  toast(app, 'Diagonal Stroke: ' + res.from + ' \u2192 ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditDiagDown(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openDiagDownAudit(app, ctx.f);
}

// ---- 3. Crossed Diagonal Strokes --------------------

function runInsertDiagCross(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertDiagCrossEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-crossed-diagonal-strokes', null, res.sel)) return false;
  toast(app, 'Inserted \\diagup\\diagdown' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runSwapDiagonalStrokePair(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = swapDiagonalStrokePairEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on crossed diagonal strokes such as \\diagup\\diagdown or \\diagdown \\diagup.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'swap-crossed-diagonal-strokes-at-caret', res.pos)) return false;
  toast(app, 'Crossed Diagonal Strokes: ' + res.from + ' \u2192 ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditDiagCross(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openDiagCrossAudit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-diagup-stroke', 'Insert Diagonal-Up Stroke',
    'Insert \\diagup at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Diagonal Up Stroke Insert', 'Diagup Insert', 'Rising Diagonal Stroke Insert'], runInsertDiagUp),
  cmd('cycle-diagonal-stroke-at-caret', 'Cycle Diagonal Stroke at Caret',
    'Cycle the diagonal stroke at the caret through \\diagup and \\diagdown (adds \\usepackage{amssymb} when needed)',
    ['Diagonal Stroke Cycle', 'Diagup Diagdown Cycle', 'Diagonal Stroke Direction'], runCycleDiagonalStroke),
  cmd('audit-diagup-stroke-notation', 'Audit Diagonal-Up Stroke Notation',
    'Check math for pasted Unicode ╱, and spelled-out "diagup", with Jump buttons (read-only)',
    ['Unicode Diagonal Up Stroke Check', 'Spelled Diagup Check', 'Rising Diagonal Stroke Check'], runAuditDiagUp),
  cmd('insert-diagdown-stroke', 'Insert Diagonal-Down Stroke',
    'Insert \\diagdown at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Diagonal Down Stroke Insert', 'Diagdown Insert', 'Falling Diagonal Stroke Insert'], runInsertDiagDown),
  cmd('flip-diagonal-stroke-at-caret', 'Flip Diagonal Stroke Direction at Caret',
    'Flip the diagonal stroke at the caret between \\diagup and \\diagdown (adds \\usepackage{amssymb} when needed)',
    ['Diagonal Stroke Flip', 'Mirror Diagonal Stroke', 'Diagdown Diagup Flip'], runFlipDiagonalStroke),
  cmd('audit-diagdown-stroke-notation', 'Audit Diagonal-Down Stroke Notation',
    'Check math for pasted Unicode ╲, and spelled-out "diagdown", with Jump buttons (read-only)',
    ['Unicode Diagonal Down Stroke Check', 'Spelled Diagdown Check', 'Falling Diagonal Stroke Check'], runAuditDiagDown),
  cmd('insert-crossed-diagonal-strokes', 'Insert Crossed Diagonal Strokes',
    'Insert \\diagup\\diagdown at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Crossed Diagonal Strokes Insert', 'Diagonal Cross Insert', 'Diagup Diagdown Pair Insert'], runInsertDiagCross),
  cmd('swap-crossed-diagonal-strokes-at-caret', 'Swap Crossed Diagonal Strokes at Caret',
    'Swap the order of adjacent crossed diagonal strokes at the caret, \\diagup \\diagdown and \\diagdown \\diagup (adds \\usepackage{amssymb} when needed)',
    ['Crossed Diagonal Strokes Swap', 'Diagonal Cross Order Swap', 'Diagup Diagdown Pair Swap'], runSwapDiagonalStrokePair),
  cmd('audit-crossed-diagonal-strokes-notation', 'Audit Crossed Diagonal Strokes Notation',
    'Check math for pasted Unicode ╳, and spelled-out "diagup" / "diagdown", with Jump buttons (read-only)',
    ['Unicode Diagonal Cross Check', 'Spelled Diagonal Cross Check', 'Crossed Strokes Check'], runAuditDiagCross),
]);

export const methods = {};
