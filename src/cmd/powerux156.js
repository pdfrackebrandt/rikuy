// Power-user UI/UX wave 156 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. left scissors symbol notation ergonomics (src/ui/leftscissors156.js)
// 2. right scissors symbol notation ergonomics (src/ui/rightscissors156.js)
// 3. cutting line symbol notation ergonomics (src/ui/cuttingline156.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertLeftscissors156Edits, cycleLeftscissors156Edits, openLeftscissors156Audit } from '../ui/leftscissors156.js';
import { insertRightscissors156Edits, cycleRightscissors156Edits, openRightscissors156Audit } from '../ui/rightscissors156.js';
import { insertCuttingline156Edits, cycleCuttingline156Edits, openCuttingline156Audit } from '../ui/cuttingline156.js';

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
















// ---- 1. Left Scissors Symbol --------------------

function runInsertLeftscissors156(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertLeftscissors156Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-left-scissors-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\LeftScissors' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleLeftscissors156(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleLeftscissors156Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a left scissors symbol such as \\LeftScissors or \\CutLeft.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-left-scissors-symbol-at-caret', res.pos)) return false;
  toast(app, 'Left Scissors Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditLeftscissors156(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openLeftscissors156Audit(app, ctx.f);
}


// ---- 2. Right Scissors Symbol --------------------

function runInsertRightscissors156(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertRightscissors156Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-right-scissors-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\RightScissors' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleRightscissors156(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleRightscissors156Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a right scissors symbol such as \\RightScissors or \\CutRight.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-right-scissors-symbol-at-caret', res.pos)) return false;
  toast(app, 'Right Scissors Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditRightscissors156(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openRightscissors156Audit(app, ctx.f);
}


// ---- 3. Cutting Line Symbol --------------------

function runInsertCuttingline156(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertCuttingline156Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-cutting-line-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\CuttingLine' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleCuttingline156(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleCuttingline156Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a cutting line symbol such as \\CuttingLine or \\CutLine.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-cutting-line-symbol-at-caret', res.pos)) return false;
  toast(app, 'Cutting Line Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditCuttingline156(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openCuttingline156Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-left-scissors-symbol', 'Insert Left Scissors Symbol',
    'Insert \\LeftScissors at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['LeftScissors Insert', 'Left Scissors Symbol Insert', 'LeftScissors Insert'], runInsertLeftscissors156),
  cmd('cycle-left-scissors-symbol-at-caret', 'Cycle Left Scissors Symbol at Caret',
    'Cycle the left scissors symbol at the caret between \\LeftScissors and \\CutLeft (adds \\usepackage{amssymb} when needed)',
    ['LeftScissors CutLeft Cycle', 'Left Scissors Symbol Cycle', 'LeftScissors Cycle'], runCycleLeftscissors156),
  cmd('audit-left-scissors-symbol-notation', 'Audit Left Scissors Symbol Notation',
    'Check math for pasted Unicode ✂, and spelled-out "left scissors symbol" / "left scissors", with Jump buttons (read-only)',
    ['Unicode Left Scissors Symbol Check', 'Spelled Left Scissors Symbol Check', 'LeftScissors Check'], runAuditLeftscissors156),
  cmd('insert-right-scissors-symbol', 'Insert Right Scissors Symbol',
    'Insert \\RightScissors at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['RightScissors Insert', 'Right Scissors Symbol Insert', 'RightScissors Insert'], runInsertRightscissors156),
  cmd('cycle-right-scissors-symbol-at-caret', 'Cycle Right Scissors Symbol at Caret',
    'Cycle the right scissors symbol at the caret between \\RightScissors and \\CutRight (adds \\usepackage{amssymb} when needed)',
    ['RightScissors CutRight Cycle', 'Right Scissors Symbol Cycle', 'RightScissors Cycle'], runCycleRightscissors156),
  cmd('audit-right-scissors-symbol-notation', 'Audit Right Scissors Symbol Notation',
    'Check math for pasted Unicode ✄, and spelled-out "right scissors symbol" / "right scissors", with Jump buttons (read-only)',
    ['Unicode Right Scissors Symbol Check', 'Spelled Right Scissors Symbol Check', 'RightScissors Check'], runAuditRightscissors156),
  cmd('insert-cutting-line-symbol', 'Insert Cutting Line Symbol',
    'Insert \\CuttingLine at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['CuttingLine Insert', 'Cutting Line Symbol Insert', 'CuttingLine Insert'], runInsertCuttingline156),
  cmd('cycle-cutting-line-symbol-at-caret', 'Cycle Cutting Line Symbol at Caret',
    'Cycle the cutting line symbol at the caret between \\CuttingLine and \\CutLine (adds \\usepackage{amssymb} when needed)',
    ['CuttingLine CutLine Cycle', 'Cutting Line Symbol Cycle', 'CuttingLine Cycle'], runCycleCuttingline156),
  cmd('audit-cutting-line-symbol-notation', 'Audit Cutting Line Symbol Notation',
    'Check math for pasted Unicode ✁, and spelled-out "cutting line symbol" / "cutting line", with Jump buttons (read-only)',
    ['Unicode Cutting Line Symbol Check', 'Spelled Cutting Line Symbol Check', 'CuttingLine Check'], runAuditCuttingline156),
]);

export const methods = {};
