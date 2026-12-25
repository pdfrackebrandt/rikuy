// Power-user UI/UX wave 300 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. stmaryrd triangle left eq slant symbol notation ergonomics (src/ui/stmarytrianglelefteqslant300.js)
// 2. stmaryrd triangle right eq slant symbol notation ergonomics (src/ui/stmarytrianglerighteqslant300.js)
// 3. stmaryrd obslash symbol notation ergonomics (src/ui/stmaryobslash300.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertstmarytrianglelefteqslant300Edits, cyclestmarytrianglelefteqslant300Edits, openstmarytrianglelefteqslant300Audit } from '../ui/stmarytrianglelefteqslant300.js';
import { insertstmarytrianglerighteqslant300Edits, cyclestmarytrianglerighteqslant300Edits, openstmarytrianglerighteqslant300Audit } from '../ui/stmarytrianglerighteqslant300.js';
import { insertStmaryobslash300Edits, cycleStmaryobslash300Edits, openStmaryobslash300Audit } from '../ui/stmaryobslash300.js';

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
















// ---- 1. Stmaryrd Triangle Left Eq Slant Symbol --------------------

function runInsertstmarytrianglelefteqslant300(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertstmarytrianglelefteqslant300Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-stmaryrd-triangle-left-eq-slant-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\trianglelefteqslant' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCyclestmarytrianglelefteqslant300(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cyclestmarytrianglelefteqslant300Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a stmaryrd triangle left eq slant symbol such as \\trianglelefteqslant or \\trianglerighteqslant.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-stmaryrd-triangle-left-eq-slant-symbol-at-caret', res.pos)) return false;
  toast(app, 'Stmaryrd Triangle Left Eq Slant Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditstmarytrianglelefteqslant300(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openstmarytrianglelefteqslant300Audit(app, ctx.f);
}


// ---- 2. Stmaryrd Triangle Right Eq Slant Symbol --------------------

function runInsertstmarytrianglerighteqslant300(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertstmarytrianglerighteqslant300Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-stmaryrd-triangle-right-eq-slant-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\trianglerighteqslant' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCyclestmarytrianglerighteqslant300(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cyclestmarytrianglerighteqslant300Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a stmaryrd triangle right eq slant symbol such as \\trianglerighteqslant or \\trianglelefteqslant.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-stmaryrd-triangle-right-eq-slant-symbol-at-caret', res.pos)) return false;
  toast(app, 'Stmaryrd Triangle Right Eq Slant Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditstmarytrianglerighteqslant300(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openstmarytrianglerighteqslant300Audit(app, ctx.f);
}


// ---- 3. Stmaryrd Obslash Symbol --------------------

function runInsertStmaryobslash300(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertStmaryobslash300Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-stmaryrd-obslash-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\obslash' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleStmaryobslash300(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleStmaryobslash300Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a stmaryrd obslash symbol such as \\obslash or \\olessthan.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-stmaryrd-obslash-symbol-at-caret', res.pos)) return false;
  toast(app, 'Stmaryrd Obslash Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditStmaryobslash300(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openStmaryobslash300Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-stmaryrd-triangle-left-eq-slant-symbol', 'Insert Stmaryrd Triangle Left Eq Slant Symbol',
    'Insert \\trianglelefteqslant at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['trianglelefteqslant Insert', 'Stmaryrd Triangle Left Eq Slant Symbol Insert', 'trianglelefteqslant Insert'], runInsertstmarytrianglelefteqslant300),
  cmd('cycle-stmaryrd-triangle-left-eq-slant-symbol-at-caret', 'Cycle Stmaryrd Triangle Left Eq Slant Symbol at Caret',
    'Cycle the stmaryrd triangle left eq slant symbol at the caret between \\trianglelefteqslant and \\trianglerighteqslant (adds \\usepackage{amssymb} when needed)',
    ['trianglelefteqslant trianglerighteqslant Cycle', 'Stmaryrd Triangle Left Eq Slant Symbol Cycle', 'trianglelefteqslant Cycle'], runCyclestmarytrianglelefteqslant300),
  cmd('audit-stmaryrd-triangle-left-eq-slant-symbol-notation', 'Audit Stmaryrd Triangle Left Eq Slant Symbol Notation',
    'Check math for pasted Unicode ⊴, and spelled-out "stmaryrd triangle left eq slant symbol" / "stmaryrd triangle left eq slant", with Jump buttons (read-only)',
    ['Unicode Stmaryrd Triangle Left Eq Slant Symbol Check', 'Spelled Stmaryrd Triangle Left Eq Slant Symbol Check', 'trianglelefteqslant Check'], runAuditstmarytrianglelefteqslant300),
  cmd('insert-stmaryrd-triangle-right-eq-slant-symbol', 'Insert Stmaryrd Triangle Right Eq Slant Symbol',
    'Insert \\trianglerighteqslant at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['trianglerighteqslant Insert', 'Stmaryrd Triangle Right Eq Slant Symbol Insert', 'trianglerighteqslant Insert'], runInsertstmarytrianglerighteqslant300),
  cmd('cycle-stmaryrd-triangle-right-eq-slant-symbol-at-caret', 'Cycle Stmaryrd Triangle Right Eq Slant Symbol at Caret',
    'Cycle the stmaryrd triangle right eq slant symbol at the caret between \\trianglerighteqslant and \\trianglelefteqslant (adds \\usepackage{amssymb} when needed)',
    ['trianglerighteqslant trianglelefteqslant Cycle', 'Stmaryrd Triangle Right Eq Slant Symbol Cycle', 'trianglerighteqslant Cycle'], runCyclestmarytrianglerighteqslant300),
  cmd('audit-stmaryrd-triangle-right-eq-slant-symbol-notation', 'Audit Stmaryrd Triangle Right Eq Slant Symbol Notation',
    'Check math for pasted Unicode ⊵, and spelled-out "stmaryrd triangle right eq slant symbol" / "stmaryrd triangle right eq slant", with Jump buttons (read-only)',
    ['Unicode Stmaryrd Triangle Right Eq Slant Symbol Check', 'Spelled Stmaryrd Triangle Right Eq Slant Symbol Check', 'trianglerighteqslant Check'], runAuditstmarytrianglerighteqslant300),
  cmd('insert-stmaryrd-obslash-symbol', 'Insert Stmaryrd Obslash Symbol',
    'Insert \\obslash at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['obslash Insert', 'Stmaryrd Obslash Symbol Insert', 'obslash Insert'], runInsertStmaryobslash300),
  cmd('cycle-stmaryrd-obslash-symbol-at-caret', 'Cycle Stmaryrd Obslash Symbol at Caret',
    'Cycle the stmaryrd obslash symbol at the caret between \\obslash and \\olessthan (adds \\usepackage{amssymb} when needed)',
    ['obslash olessthan Cycle', 'Stmaryrd Obslash Symbol Cycle', 'obslash Cycle'], runCycleStmaryobslash300),
  cmd('audit-stmaryrd-obslash-symbol-notation', 'Audit Stmaryrd Obslash Symbol Notation',
    'Check math for pasted Unicode ⦸, and spelled-out "stmaryrd obslash symbol" / "stmaryrd obslash", with Jump buttons (read-only)',
    ['Unicode Stmaryrd Obslash Symbol Check', 'Spelled Stmaryrd Obslash Symbol Check', 'obslash Check'], runAuditStmaryobslash300),
]);

export const methods = {};
