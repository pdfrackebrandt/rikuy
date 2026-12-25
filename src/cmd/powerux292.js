// Power-user UI/UX wave 292 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. stmaryrd bbslash symbol notation ergonomics (src/ui/stmarybbslash292.js)
// 2. stmaryrd minuso symbol notation ergonomics (src/ui/stmaryminuso292.js)
// 3. stmaryrd moo symbol notation ergonomics (src/ui/stmarymoo292.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertstmarybbslash292Edits, cyclestmarybbslash292Edits, openstmarybbslash292Audit } from '../ui/stmarybbslash292.js';
import { insertstmaryminuso292Edits, cyclestmaryminuso292Edits, openstmaryminuso292Audit } from '../ui/stmaryminuso292.js';
import { insertStmarymoo292Edits, cycleStmarymoo292Edits, openStmarymoo292Audit } from '../ui/stmarymoo292.js';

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
















// ---- 1. Stmaryrd Bbslash Symbol --------------------

function runInsertstmarybbslash292(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertstmarybbslash292Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-stmaryrd-bbslash-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\bbslash' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCyclestmarybbslash292(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cyclestmarybbslash292Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a stmaryrd bbslash symbol such as \\bbslash or \\sslash.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-stmaryrd-bbslash-symbol-at-caret', res.pos)) return false;
  toast(app, 'Stmaryrd Bbslash Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditstmarybbslash292(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openstmarybbslash292Audit(app, ctx.f);
}


// ---- 2. Stmaryrd Minuso Symbol --------------------

function runInsertstmaryminuso292(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertstmaryminuso292Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-stmaryrd-minuso-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\minuso' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCyclestmaryminuso292(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cyclestmaryminuso292Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a stmaryrd minuso symbol such as \\minuso or \\moo.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-stmaryrd-minuso-symbol-at-caret', res.pos)) return false;
  toast(app, 'Stmaryrd Minuso Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditstmaryminuso292(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openstmaryminuso292Audit(app, ctx.f);
}


// ---- 3. Stmaryrd Moo Symbol --------------------

function runInsertStmarymoo292(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertStmarymoo292Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-stmaryrd-moo-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\moo' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleStmarymoo292(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleStmarymoo292Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a stmaryrd moo symbol such as \\moo or \\minuso.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-stmaryrd-moo-symbol-at-caret', res.pos)) return false;
  toast(app, 'Stmaryrd Moo Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditStmarymoo292(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openStmarymoo292Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-stmaryrd-bbslash-symbol', 'Insert Stmaryrd Bbslash Symbol',
    'Insert \\bbslash at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['bbslash Insert', 'Stmaryrd Bbslash Symbol Insert', 'bbslash Insert'], runInsertstmarybbslash292),
  cmd('cycle-stmaryrd-bbslash-symbol-at-caret', 'Cycle Stmaryrd Bbslash Symbol at Caret',
    'Cycle the stmaryrd bbslash symbol at the caret between \\bbslash and \\sslash (adds \\usepackage{amssymb} when needed)',
    ['bbslash sslash Cycle', 'Stmaryrd Bbslash Symbol Cycle', 'bbslash Cycle'], runCyclestmarybbslash292),
  cmd('audit-stmaryrd-bbslash-symbol-notation', 'Audit Stmaryrd Bbslash Symbol Notation',
    'Check math for pasted Unicode ∖, and spelled-out "stmaryrd bbslash symbol" / "stmaryrd bbslash", with Jump buttons (read-only)',
    ['Unicode Stmaryrd Bbslash Symbol Check', 'Spelled Stmaryrd Bbslash Symbol Check', 'bbslash Check'], runAuditstmarybbslash292),
  cmd('insert-stmaryrd-minuso-symbol', 'Insert Stmaryrd Minuso Symbol',
    'Insert \\minuso at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['minuso Insert', 'Stmaryrd Minuso Symbol Insert', 'minuso Insert'], runInsertstmaryminuso292),
  cmd('cycle-stmaryrd-minuso-symbol-at-caret', 'Cycle Stmaryrd Minuso Symbol at Caret',
    'Cycle the stmaryrd minuso symbol at the caret between \\minuso and \\moo (adds \\usepackage{amssymb} when needed)',
    ['minuso moo Cycle', 'Stmaryrd Minuso Symbol Cycle', 'minuso Cycle'], runCyclestmaryminuso292),
  cmd('audit-stmaryrd-minuso-symbol-notation', 'Audit Stmaryrd Minuso Symbol Notation',
    'Check math for pasted Unicode ⊖, and spelled-out "stmaryrd minuso symbol" / "stmaryrd minuso", with Jump buttons (read-only)',
    ['Unicode Stmaryrd Minuso Symbol Check', 'Spelled Stmaryrd Minuso Symbol Check', 'minuso Check'], runAuditstmaryminuso292),
  cmd('insert-stmaryrd-moo-symbol', 'Insert Stmaryrd Moo Symbol',
    'Insert \\moo at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['moo Insert', 'Stmaryrd Moo Symbol Insert', 'moo Insert'], runInsertStmarymoo292),
  cmd('cycle-stmaryrd-moo-symbol-at-caret', 'Cycle Stmaryrd Moo Symbol at Caret',
    'Cycle the stmaryrd moo symbol at the caret between \\moo and \\minuso (adds \\usepackage{amssymb} when needed)',
    ['moo minuso Cycle', 'Stmaryrd Moo Symbol Cycle', 'moo Cycle'], runCycleStmarymoo292),
  cmd('audit-stmaryrd-moo-symbol-notation', 'Audit Stmaryrd Moo Symbol Notation',
    'Check math for pasted Unicode ∞, and spelled-out "stmaryrd moo symbol" / "stmaryrd moo", with Jump buttons (read-only)',
    ['Unicode Stmaryrd Moo Symbol Check', 'Spelled Stmaryrd Moo Symbol Check', 'moo Check'], runAuditStmarymoo292),
]);

export const methods = {};
