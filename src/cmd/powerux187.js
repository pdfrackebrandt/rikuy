// Power-user UI/UX wave 187 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. left circle symbol notation ergonomics (src/ui/leftcircle187.js)
// 2. right circle symbol notation ergonomics (src/ui/rightcircle187.js)
// 3. apl minus symbol notation ergonomics (src/ui/aplminus187.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertLeftcircle187Edits, cycleLeftcircle187Edits, openLeftcircle187Audit } from '../ui/leftcircle187.js';
import { insertRightcircle187Edits, cycleRightcircle187Edits, openRightcircle187Audit } from '../ui/rightcircle187.js';
import { insertAplminus187Edits, cycleAplminus187Edits, openAplminus187Audit } from '../ui/aplminus187.js';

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
















// ---- 1. Left Circle Symbol --------------------

function runInsertLeftcircle187(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertLeftcircle187Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-left-circle-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\Leftcircle' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleLeftcircle187(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleLeftcircle187Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a left circle symbol such as \\Leftcircle or \\LEFTcircle.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-left-circle-symbol-at-caret', res.pos)) return false;
  toast(app, 'Left Circle Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditLeftcircle187(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openLeftcircle187Audit(app, ctx.f);
}


// ---- 2. Right Circle Symbol --------------------

function runInsertRightcircle187(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertRightcircle187Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-right-circle-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\Rightcircle' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleRightcircle187(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleRightcircle187Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a right circle symbol such as \\Rightcircle or \\RIGHTcircle.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-right-circle-symbol-at-caret', res.pos)) return false;
  toast(app, 'Right Circle Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditRightcircle187(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openRightcircle187Audit(app, ctx.f);
}


// ---- 3. APL Minus Symbol --------------------

function runInsertAplminus187(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertAplminus187Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-apl-minus-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\APLminus' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleAplminus187(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleAplminus187Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on an apl minus symbol such as \\APLminus or \\APLdown.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-apl-minus-symbol-at-caret', res.pos)) return false;
  toast(app, 'APL Minus Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditAplminus187(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openAplminus187Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-left-circle-symbol', 'Insert Left Circle Symbol',
    'Insert \\Leftcircle at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Leftcircle Insert', 'Left Circle Symbol Insert', 'Leftcircle Insert'], runInsertLeftcircle187),
  cmd('cycle-left-circle-symbol-at-caret', 'Cycle Left Circle Symbol at Caret',
    'Cycle the left circle symbol at the caret between \\Leftcircle and \\LEFTcircle (adds \\usepackage{amssymb} when needed)',
    ['Leftcircle LEFTcircle Cycle', 'Left Circle Symbol Cycle', 'Leftcircle Cycle'], runCycleLeftcircle187),
  cmd('audit-left-circle-symbol-notation', 'Audit Left Circle Symbol Notation',
    'Check math for pasted Unicode ◖, and spelled-out "left circle symbol" / "left circle", with Jump buttons (read-only)',
    ['Unicode Left Circle Symbol Check', 'Spelled Left Circle Symbol Check', 'Leftcircle Check'], runAuditLeftcircle187),
  cmd('insert-right-circle-symbol', 'Insert Right Circle Symbol',
    'Insert \\Rightcircle at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Rightcircle Insert', 'Right Circle Symbol Insert', 'Rightcircle Insert'], runInsertRightcircle187),
  cmd('cycle-right-circle-symbol-at-caret', 'Cycle Right Circle Symbol at Caret',
    'Cycle the right circle symbol at the caret between \\Rightcircle and \\RIGHTcircle (adds \\usepackage{amssymb} when needed)',
    ['Rightcircle RIGHTcircle Cycle', 'Right Circle Symbol Cycle', 'Rightcircle Cycle'], runCycleRightcircle187),
  cmd('audit-right-circle-symbol-notation', 'Audit Right Circle Symbol Notation',
    'Check math for pasted Unicode ◗, and spelled-out "right circle symbol" / "right circle", with Jump buttons (read-only)',
    ['Unicode Right Circle Symbol Check', 'Spelled Right Circle Symbol Check', 'Rightcircle Check'], runAuditRightcircle187),
  cmd('insert-apl-minus-symbol', 'Insert APL Minus Symbol',
    'Insert \\APLminus at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['APLminus Insert', 'APL Minus Symbol Insert', 'APLminus Insert'], runInsertAplminus187),
  cmd('cycle-apl-minus-symbol-at-caret', 'Cycle APL Minus Symbol at Caret',
    'Cycle the apl minus symbol at the caret between \\APLminus and \\APLdown (adds \\usepackage{amssymb} when needed)',
    ['APLminus APLdown Cycle', 'APL Minus Symbol Cycle', 'APLminus Cycle'], runCycleAplminus187),
  cmd('audit-apl-minus-symbol-notation', 'Audit APL Minus Symbol Notation',
    'Check math for pasted Unicode ⁻, and spelled-out "apl minus symbol" / "apl minus", with Jump buttons (read-only)',
    ['Unicode APL Minus Symbol Check', 'Spelled APL Minus Symbol Check', 'APLminus Check'], runAuditAplminus187),
]);

export const methods = {};
