// Power-user UI/UX wave 301 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. stmaryrd oless than symbol notation ergonomics (src/ui/stmaryolessthan301.js)
// 2. stmaryrd ogreater than symbol notation ergonomics (src/ui/stmaryogreaterthan301.js)
// 3. stmaryrd ovee symbol notation ergonomics (src/ui/stmaryovee301.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertstmaryolessthan301Edits, cyclestmaryolessthan301Edits, openstmaryolessthan301Audit } from '../ui/stmaryolessthan301.js';
import { insertstmaryogreaterthan301Edits, cyclestmaryogreaterthan301Edits, openstmaryogreaterthan301Audit } from '../ui/stmaryogreaterthan301.js';
import { insertStmaryovee301Edits, cycleStmaryovee301Edits, openStmaryovee301Audit } from '../ui/stmaryovee301.js';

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
















// ---- 1. Stmaryrd Oless Than Symbol --------------------

function runInsertstmaryolessthan301(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertstmaryolessthan301Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-stmaryrd-oless-than-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\olessthan' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCyclestmaryolessthan301(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cyclestmaryolessthan301Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a stmaryrd oless than symbol such as \\olessthan or \\ogreaterthan.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-stmaryrd-oless-than-symbol-at-caret', res.pos)) return false;
  toast(app, 'Stmaryrd Oless Than Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditstmaryolessthan301(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openstmaryolessthan301Audit(app, ctx.f);
}


// ---- 2. Stmaryrd Ogreater Than Symbol --------------------

function runInsertstmaryogreaterthan301(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertstmaryogreaterthan301Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-stmaryrd-ogreater-than-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\ogreaterthan' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCyclestmaryogreaterthan301(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cyclestmaryogreaterthan301Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a stmaryrd ogreater than symbol such as \\ogreaterthan or \\olessthan.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-stmaryrd-ogreater-than-symbol-at-caret', res.pos)) return false;
  toast(app, 'Stmaryrd Ogreater Than Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditstmaryogreaterthan301(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openstmaryogreaterthan301Audit(app, ctx.f);
}


// ---- 3. Stmaryrd Ovee Symbol --------------------

function runInsertStmaryovee301(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertStmaryovee301Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-stmaryrd-ovee-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\ovee' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleStmaryovee301(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleStmaryovee301Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a stmaryrd ovee symbol such as \\ovee or \\owedge.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-stmaryrd-ovee-symbol-at-caret', res.pos)) return false;
  toast(app, 'Stmaryrd Ovee Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditStmaryovee301(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openStmaryovee301Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-stmaryrd-oless-than-symbol', 'Insert Stmaryrd Oless Than Symbol',
    'Insert \\olessthan at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['olessthan Insert', 'Stmaryrd Oless Than Symbol Insert', 'olessthan Insert'], runInsertstmaryolessthan301),
  cmd('cycle-stmaryrd-oless-than-symbol-at-caret', 'Cycle Stmaryrd Oless Than Symbol at Caret',
    'Cycle the stmaryrd oless than symbol at the caret between \\olessthan and \\ogreaterthan (adds \\usepackage{amssymb} when needed)',
    ['olessthan ogreaterthan Cycle', 'Stmaryrd Oless Than Symbol Cycle', 'olessthan Cycle'], runCyclestmaryolessthan301),
  cmd('audit-stmaryrd-oless-than-symbol-notation', 'Audit Stmaryrd Oless Than Symbol Notation',
    'Check math for pasted Unicode ⧀, and spelled-out "stmaryrd oless than symbol" / "stmaryrd oless than", with Jump buttons (read-only)',
    ['Unicode Stmaryrd Oless Than Symbol Check', 'Spelled Stmaryrd Oless Than Symbol Check', 'olessthan Check'], runAuditstmaryolessthan301),
  cmd('insert-stmaryrd-ogreater-than-symbol', 'Insert Stmaryrd Ogreater Than Symbol',
    'Insert \\ogreaterthan at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['ogreaterthan Insert', 'Stmaryrd Ogreater Than Symbol Insert', 'ogreaterthan Insert'], runInsertstmaryogreaterthan301),
  cmd('cycle-stmaryrd-ogreater-than-symbol-at-caret', 'Cycle Stmaryrd Ogreater Than Symbol at Caret',
    'Cycle the stmaryrd ogreater than symbol at the caret between \\ogreaterthan and \\olessthan (adds \\usepackage{amssymb} when needed)',
    ['ogreaterthan olessthan Cycle', 'Stmaryrd Ogreater Than Symbol Cycle', 'ogreaterthan Cycle'], runCyclestmaryogreaterthan301),
  cmd('audit-stmaryrd-ogreater-than-symbol-notation', 'Audit Stmaryrd Ogreater Than Symbol Notation',
    'Check math for pasted Unicode ⧁, and spelled-out "stmaryrd ogreater than symbol" / "stmaryrd ogreater than", with Jump buttons (read-only)',
    ['Unicode Stmaryrd Ogreater Than Symbol Check', 'Spelled Stmaryrd Ogreater Than Symbol Check', 'ogreaterthan Check'], runAuditstmaryogreaterthan301),
  cmd('insert-stmaryrd-ovee-symbol', 'Insert Stmaryrd Ovee Symbol',
    'Insert \\ovee at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['ovee Insert', 'Stmaryrd Ovee Symbol Insert', 'ovee Insert'], runInsertStmaryovee301),
  cmd('cycle-stmaryrd-ovee-symbol-at-caret', 'Cycle Stmaryrd Ovee Symbol at Caret',
    'Cycle the stmaryrd ovee symbol at the caret between \\ovee and \\owedge (adds \\usepackage{amssymb} when needed)',
    ['ovee owedge Cycle', 'Stmaryrd Ovee Symbol Cycle', 'ovee Cycle'], runCycleStmaryovee301),
  cmd('audit-stmaryrd-ovee-symbol-notation', 'Audit Stmaryrd Ovee Symbol Notation',
    'Check math for pasted Unicode ⟇, and spelled-out "stmaryrd ovee symbol" / "stmaryrd ovee", with Jump buttons (read-only)',
    ['Unicode Stmaryrd Ovee Symbol Check', 'Spelled Stmaryrd Ovee Symbol Check', 'ovee Check'], runAuditStmaryovee301),
]);

export const methods = {};
