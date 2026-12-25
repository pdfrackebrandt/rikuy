// Power-user UI/UX wave 302 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. stmaryrd owedge symbol notation ergonomics (src/ui/stmaryowedge302.js)
// 2. stmaryrd llfloor symbol notation ergonomics (src/ui/stmaryllfloor302.js)
// 3. stmaryrd rrfloor symbol notation ergonomics (src/ui/stmaryrrfloor302.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertstmaryowedge302Edits, cyclestmaryowedge302Edits, openstmaryowedge302Audit } from '../ui/stmaryowedge302.js';
import { insertstmaryllfloor302Edits, cyclestmaryllfloor302Edits, openstmaryllfloor302Audit } from '../ui/stmaryllfloor302.js';
import { insertStmaryrrfloor302Edits, cycleStmaryrrfloor302Edits, openStmaryrrfloor302Audit } from '../ui/stmaryrrfloor302.js';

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
















// ---- 1. Stmaryrd Owedge Symbol --------------------

function runInsertstmaryowedge302(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertstmaryowedge302Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-stmaryrd-owedge-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\owedge' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCyclestmaryowedge302(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cyclestmaryowedge302Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a stmaryrd owedge symbol such as \\owedge or \\ovee.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-stmaryrd-owedge-symbol-at-caret', res.pos)) return false;
  toast(app, 'Stmaryrd Owedge Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditstmaryowedge302(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openstmaryowedge302Audit(app, ctx.f);
}


// ---- 2. Stmaryrd Llfloor Symbol --------------------

function runInsertstmaryllfloor302(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertstmaryllfloor302Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-stmaryrd-llfloor-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\llfloor' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCyclestmaryllfloor302(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cyclestmaryllfloor302Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a stmaryrd llfloor symbol such as \\llfloor or \\rrfloor.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-stmaryrd-llfloor-symbol-at-caret', res.pos)) return false;
  toast(app, 'Stmaryrd Llfloor Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditstmaryllfloor302(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openstmaryllfloor302Audit(app, ctx.f);
}


// ---- 3. Stmaryrd Rrfloor Symbol --------------------

function runInsertStmaryrrfloor302(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertStmaryrrfloor302Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-stmaryrd-rrfloor-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\rrfloor' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleStmaryrrfloor302(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleStmaryrrfloor302Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a stmaryrd rrfloor symbol such as \\rrfloor or \\llfloor.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-stmaryrd-rrfloor-symbol-at-caret', res.pos)) return false;
  toast(app, 'Stmaryrd Rrfloor Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditStmaryrrfloor302(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openStmaryrrfloor302Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-stmaryrd-owedge-symbol', 'Insert Stmaryrd Owedge Symbol',
    'Insert \\owedge at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['owedge Insert', 'Stmaryrd Owedge Symbol Insert', 'owedge Insert'], runInsertstmaryowedge302),
  cmd('cycle-stmaryrd-owedge-symbol-at-caret', 'Cycle Stmaryrd Owedge Symbol at Caret',
    'Cycle the stmaryrd owedge symbol at the caret between \\owedge and \\ovee (adds \\usepackage{amssymb} when needed)',
    ['owedge ovee Cycle', 'Stmaryrd Owedge Symbol Cycle', 'owedge Cycle'], runCyclestmaryowedge302),
  cmd('audit-stmaryrd-owedge-symbol-notation', 'Audit Stmaryrd Owedge Symbol Notation',
    'Check math for pasted Unicode ⟑, and spelled-out "stmaryrd owedge symbol" / "stmaryrd owedge", with Jump buttons (read-only)',
    ['Unicode Stmaryrd Owedge Symbol Check', 'Spelled Stmaryrd Owedge Symbol Check', 'owedge Check'], runAuditstmaryowedge302),
  cmd('insert-stmaryrd-llfloor-symbol', 'Insert Stmaryrd Llfloor Symbol',
    'Insert \\llfloor at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['llfloor Insert', 'Stmaryrd Llfloor Symbol Insert', 'llfloor Insert'], runInsertstmaryllfloor302),
  cmd('cycle-stmaryrd-llfloor-symbol-at-caret', 'Cycle Stmaryrd Llfloor Symbol at Caret',
    'Cycle the stmaryrd llfloor symbol at the caret between \\llfloor and \\rrfloor (adds \\usepackage{amssymb} when needed)',
    ['llfloor rrfloor Cycle', 'Stmaryrd Llfloor Symbol Cycle', 'llfloor Cycle'], runCyclestmaryllfloor302),
  cmd('audit-stmaryrd-llfloor-symbol-notation', 'Audit Stmaryrd Llfloor Symbol Notation',
    'Check math for pasted Unicode ⌊, and spelled-out "stmaryrd llfloor symbol" / "stmaryrd llfloor", with Jump buttons (read-only)',
    ['Unicode Stmaryrd Llfloor Symbol Check', 'Spelled Stmaryrd Llfloor Symbol Check', 'llfloor Check'], runAuditstmaryllfloor302),
  cmd('insert-stmaryrd-rrfloor-symbol', 'Insert Stmaryrd Rrfloor Symbol',
    'Insert \\rrfloor at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['rrfloor Insert', 'Stmaryrd Rrfloor Symbol Insert', 'rrfloor Insert'], runInsertStmaryrrfloor302),
  cmd('cycle-stmaryrd-rrfloor-symbol-at-caret', 'Cycle Stmaryrd Rrfloor Symbol at Caret',
    'Cycle the stmaryrd rrfloor symbol at the caret between \\rrfloor and \\llfloor (adds \\usepackage{amssymb} when needed)',
    ['rrfloor llfloor Cycle', 'Stmaryrd Rrfloor Symbol Cycle', 'rrfloor Cycle'], runCycleStmaryrrfloor302),
  cmd('audit-stmaryrd-rrfloor-symbol-notation', 'Audit Stmaryrd Rrfloor Symbol Notation',
    'Check math for pasted Unicode ⌋, and spelled-out "stmaryrd rrfloor symbol" / "stmaryrd rrfloor", with Jump buttons (read-only)',
    ['Unicode Stmaryrd Rrfloor Symbol Check', 'Spelled Stmaryrd Rrfloor Symbol Check', 'rrfloor Check'], runAuditStmaryrrfloor302),
]);

export const methods = {};
