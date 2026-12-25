// Power-user UI/UX wave 289 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. stmaryrd y right symbol notation ergonomics (src/ui/stmaryyright289.js)
// 2. stmaryrd y up symbol notation ergonomics (src/ui/stmaryyup289.js)
// 3. stmaryrd y down symbol notation ergonomics (src/ui/stmaryydown289.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertstmaryyright289Edits, cyclestmaryyright289Edits, openstmaryyright289Audit } from '../ui/stmaryyright289.js';
import { insertstmaryyup289Edits, cyclestmaryyup289Edits, openstmaryyup289Audit } from '../ui/stmaryyup289.js';
import { insertStmaryydown289Edits, cycleStmaryydown289Edits, openStmaryydown289Audit } from '../ui/stmaryydown289.js';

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
















// ---- 1. Stmaryrd Y Right Symbol --------------------

function runInsertstmaryyright289(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertstmaryyright289Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-stmaryrd-y-right-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\Yright' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCyclestmaryyright289(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cyclestmaryyright289Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a stmaryrd y right symbol such as \\Yright or \\Yleft.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-stmaryrd-y-right-symbol-at-caret', res.pos)) return false;
  toast(app, 'Stmaryrd Y Right Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditstmaryyright289(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openstmaryyright289Audit(app, ctx.f);
}


// ---- 2. Stmaryrd Y Up Symbol --------------------

function runInsertstmaryyup289(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertstmaryyup289Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-stmaryrd-y-up-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\Yup' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCyclestmaryyup289(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cyclestmaryyup289Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a stmaryrd y up symbol such as \\Yup or \\Ydown.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-stmaryrd-y-up-symbol-at-caret', res.pos)) return false;
  toast(app, 'Stmaryrd Y Up Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditstmaryyup289(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openstmaryyup289Audit(app, ctx.f);
}


// ---- 3. Stmaryrd Y Down Symbol --------------------

function runInsertStmaryydown289(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertStmaryydown289Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-stmaryrd-y-down-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\Ydown' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleStmaryydown289(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleStmaryydown289Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a stmaryrd y down symbol such as \\Ydown or \\Yup.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-stmaryrd-y-down-symbol-at-caret', res.pos)) return false;
  toast(app, 'Stmaryrd Y Down Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditStmaryydown289(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openStmaryydown289Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-stmaryrd-y-right-symbol', 'Insert Stmaryrd Y Right Symbol',
    'Insert \\Yright at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Yright Insert', 'Stmaryrd Y Right Symbol Insert', 'Yright Insert'], runInsertstmaryyright289),
  cmd('cycle-stmaryrd-y-right-symbol-at-caret', 'Cycle Stmaryrd Y Right Symbol at Caret',
    'Cycle the stmaryrd y right symbol at the caret between \\Yright and \\Yleft (adds \\usepackage{amssymb} when needed)',
    ['Yright Yleft Cycle', 'Stmaryrd Y Right Symbol Cycle', 'Yright Cycle'], runCyclestmaryyright289),
  cmd('audit-stmaryrd-y-right-symbol-notation', 'Audit Stmaryrd Y Right Symbol Notation',
    'Check math for pasted Unicode ⇒, and spelled-out "stmaryrd y right symbol" / "stmaryrd y right", with Jump buttons (read-only)',
    ['Unicode Stmaryrd Y Right Symbol Check', 'Spelled Stmaryrd Y Right Symbol Check', 'Yright Check'], runAuditstmaryyright289),
  cmd('insert-stmaryrd-y-up-symbol', 'Insert Stmaryrd Y Up Symbol',
    'Insert \\Yup at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Yup Insert', 'Stmaryrd Y Up Symbol Insert', 'Yup Insert'], runInsertstmaryyup289),
  cmd('cycle-stmaryrd-y-up-symbol-at-caret', 'Cycle Stmaryrd Y Up Symbol at Caret',
    'Cycle the stmaryrd y up symbol at the caret between \\Yup and \\Ydown (adds \\usepackage{amssymb} when needed)',
    ['Yup Ydown Cycle', 'Stmaryrd Y Up Symbol Cycle', 'Yup Cycle'], runCyclestmaryyup289),
  cmd('audit-stmaryrd-y-up-symbol-notation', 'Audit Stmaryrd Y Up Symbol Notation',
    'Check math for pasted Unicode ⇑, and spelled-out "stmaryrd y up symbol" / "stmaryrd y up", with Jump buttons (read-only)',
    ['Unicode Stmaryrd Y Up Symbol Check', 'Spelled Stmaryrd Y Up Symbol Check', 'Yup Check'], runAuditstmaryyup289),
  cmd('insert-stmaryrd-y-down-symbol', 'Insert Stmaryrd Y Down Symbol',
    'Insert \\Ydown at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Ydown Insert', 'Stmaryrd Y Down Symbol Insert', 'Ydown Insert'], runInsertStmaryydown289),
  cmd('cycle-stmaryrd-y-down-symbol-at-caret', 'Cycle Stmaryrd Y Down Symbol at Caret',
    'Cycle the stmaryrd y down symbol at the caret between \\Ydown and \\Yup (adds \\usepackage{amssymb} when needed)',
    ['Ydown Yup Cycle', 'Stmaryrd Y Down Symbol Cycle', 'Ydown Cycle'], runCycleStmaryydown289),
  cmd('audit-stmaryrd-y-down-symbol-notation', 'Audit Stmaryrd Y Down Symbol Notation',
    'Check math for pasted Unicode ⇓, and spelled-out "stmaryrd y down symbol" / "stmaryrd y down", with Jump buttons (read-only)',
    ['Unicode Stmaryrd Y Down Symbol Check', 'Spelled Stmaryrd Y Down Symbol Check', 'Ydown Check'], runAuditStmaryydown289),
]);

export const methods = {};
