// Power-user UI/UX wave 288 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. varo vee symbol notation ergonomics (src/ui/varovee288.js)
// 2. varo wedge symbol notation ergonomics (src/ui/varowedge288.js)
// 3. stmaryrd y left symbol notation ergonomics (src/ui/stmaryyleft288.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertvarovee288Edits, cyclevarovee288Edits, openvarovee288Audit } from '../ui/varovee288.js';
import { insertvarowedge288Edits, cyclevarowedge288Edits, openvarowedge288Audit } from '../ui/varowedge288.js';
import { insertStmaryyleft288Edits, cycleStmaryyleft288Edits, openStmaryyleft288Audit } from '../ui/stmaryyleft288.js';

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
















// ---- 1. Varo Vee Symbol --------------------

function runInsertvarovee288(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertvarovee288Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-varo-vee-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\varovee' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCyclevarovee288(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cyclevarovee288Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a varo vee symbol such as \\varovee or \\varowedge.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-varo-vee-symbol-at-caret', res.pos)) return false;
  toast(app, 'Varo Vee Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditvarovee288(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openvarovee288Audit(app, ctx.f);
}


// ---- 2. Varo Wedge Symbol --------------------

function runInsertvarowedge288(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertvarowedge288Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-varo-wedge-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\varowedge' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCyclevarowedge288(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cyclevarowedge288Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a varo wedge symbol such as \\varowedge or \\varovee.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-varo-wedge-symbol-at-caret', res.pos)) return false;
  toast(app, 'Varo Wedge Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditvarowedge288(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openvarowedge288Audit(app, ctx.f);
}


// ---- 3. Stmaryrd Y Left Symbol --------------------

function runInsertStmaryyleft288(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertStmaryyleft288Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-stmaryrd-y-left-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\Yleft' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleStmaryyleft288(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleStmaryyleft288Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a stmaryrd y left symbol such as \\Yleft or \\Yright.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-stmaryrd-y-left-symbol-at-caret', res.pos)) return false;
  toast(app, 'Stmaryrd Y Left Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditStmaryyleft288(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openStmaryyleft288Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-varo-vee-symbol', 'Insert Varo Vee Symbol',
    'Insert \\varovee at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['varovee Insert', 'Varo Vee Symbol Insert', 'varovee Insert'], runInsertvarovee288),
  cmd('cycle-varo-vee-symbol-at-caret', 'Cycle Varo Vee Symbol at Caret',
    'Cycle the varo vee symbol at the caret between \\varovee and \\varowedge (adds \\usepackage{amssymb} when needed)',
    ['varovee varowedge Cycle', 'Varo Vee Symbol Cycle', 'varovee Cycle'], runCyclevarovee288),
  cmd('audit-varo-vee-symbol-notation', 'Audit Varo Vee Symbol Notation',
    'Check math for pasted Unicode ⟇, and spelled-out "varo vee symbol" / "varo vee", with Jump buttons (read-only)',
    ['Unicode Varo Vee Symbol Check', 'Spelled Varo Vee Symbol Check', 'varovee Check'], runAuditvarovee288),
  cmd('insert-varo-wedge-symbol', 'Insert Varo Wedge Symbol',
    'Insert \\varowedge at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['varowedge Insert', 'Varo Wedge Symbol Insert', 'varowedge Insert'], runInsertvarowedge288),
  cmd('cycle-varo-wedge-symbol-at-caret', 'Cycle Varo Wedge Symbol at Caret',
    'Cycle the varo wedge symbol at the caret between \\varowedge and \\varovee (adds \\usepackage{amssymb} when needed)',
    ['varowedge varovee Cycle', 'Varo Wedge Symbol Cycle', 'varowedge Cycle'], runCyclevarowedge288),
  cmd('audit-varo-wedge-symbol-notation', 'Audit Varo Wedge Symbol Notation',
    'Check math for pasted Unicode ⟑, and spelled-out "varo wedge symbol" / "varo wedge", with Jump buttons (read-only)',
    ['Unicode Varo Wedge Symbol Check', 'Spelled Varo Wedge Symbol Check', 'varowedge Check'], runAuditvarowedge288),
  cmd('insert-stmaryrd-y-left-symbol', 'Insert Stmaryrd Y Left Symbol',
    'Insert \\Yleft at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Yleft Insert', 'Stmaryrd Y Left Symbol Insert', 'Yleft Insert'], runInsertStmaryyleft288),
  cmd('cycle-stmaryrd-y-left-symbol-at-caret', 'Cycle Stmaryrd Y Left Symbol at Caret',
    'Cycle the stmaryrd y left symbol at the caret between \\Yleft and \\Yright (adds \\usepackage{amssymb} when needed)',
    ['Yleft Yright Cycle', 'Stmaryrd Y Left Symbol Cycle', 'Yleft Cycle'], runCycleStmaryyleft288),
  cmd('audit-stmaryrd-y-left-symbol-notation', 'Audit Stmaryrd Y Left Symbol Notation',
    'Check math for pasted Unicode ⇐, and spelled-out "stmaryrd y left symbol" / "stmaryrd y left", with Jump buttons (read-only)',
    ['Unicode Stmaryrd Y Left Symbol Check', 'Spelled Stmaryrd Y Left Symbol Check', 'Yleft Check'], runAuditStmaryyleft288),
]);

export const methods = {};
