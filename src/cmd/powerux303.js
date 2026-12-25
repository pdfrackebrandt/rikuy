// Power-user UI/UX wave 303 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. stmaryrd llceil symbol notation ergonomics (src/ui/stmaryllceil303.js)
// 2. stmaryrd rrceil symbol notation ergonomics (src/ui/stmaryrrceil303.js)
// 3. stmaryrd llparenthesis symbol notation ergonomics (src/ui/stmaryllparenthesis303.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertstmaryllceil303Edits, cyclestmaryllceil303Edits, openstmaryllceil303Audit } from '../ui/stmaryllceil303.js';
import { insertstmaryrrceil303Edits, cyclestmaryrrceil303Edits, openstmaryrrceil303Audit } from '../ui/stmaryrrceil303.js';
import { insertStmaryllparenthesis303Edits, cycleStmaryllparenthesis303Edits, openStmaryllparenthesis303Audit } from '../ui/stmaryllparenthesis303.js';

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
















// ---- 1. Stmaryrd Llceil Symbol --------------------

function runInsertstmaryllceil303(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertstmaryllceil303Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-stmaryrd-llceil-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\llceil' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCyclestmaryllceil303(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cyclestmaryllceil303Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a stmaryrd llceil symbol such as \\llceil or \\rrceil.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-stmaryrd-llceil-symbol-at-caret', res.pos)) return false;
  toast(app, 'Stmaryrd Llceil Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditstmaryllceil303(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openstmaryllceil303Audit(app, ctx.f);
}


// ---- 2. Stmaryrd Rrceil Symbol --------------------

function runInsertstmaryrrceil303(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertstmaryrrceil303Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-stmaryrd-rrceil-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\rrceil' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCyclestmaryrrceil303(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cyclestmaryrrceil303Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a stmaryrd rrceil symbol such as \\rrceil or \\llceil.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-stmaryrd-rrceil-symbol-at-caret', res.pos)) return false;
  toast(app, 'Stmaryrd Rrceil Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditstmaryrrceil303(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openstmaryrrceil303Audit(app, ctx.f);
}


// ---- 3. Stmaryrd Llparenthesis Symbol --------------------

function runInsertStmaryllparenthesis303(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertStmaryllparenthesis303Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-stmaryrd-llparenthesis-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\llparenthesis' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleStmaryllparenthesis303(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleStmaryllparenthesis303Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a stmaryrd llparenthesis symbol such as \\llparenthesis or \\rrparenthesis.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-stmaryrd-llparenthesis-symbol-at-caret', res.pos)) return false;
  toast(app, 'Stmaryrd Llparenthesis Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditStmaryllparenthesis303(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openStmaryllparenthesis303Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-stmaryrd-llceil-symbol', 'Insert Stmaryrd Llceil Symbol',
    'Insert \\llceil at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['llceil Insert', 'Stmaryrd Llceil Symbol Insert', 'llceil Insert'], runInsertstmaryllceil303),
  cmd('cycle-stmaryrd-llceil-symbol-at-caret', 'Cycle Stmaryrd Llceil Symbol at Caret',
    'Cycle the stmaryrd llceil symbol at the caret between \\llceil and \\rrceil (adds \\usepackage{amssymb} when needed)',
    ['llceil rrceil Cycle', 'Stmaryrd Llceil Symbol Cycle', 'llceil Cycle'], runCyclestmaryllceil303),
  cmd('audit-stmaryrd-llceil-symbol-notation', 'Audit Stmaryrd Llceil Symbol Notation',
    'Check math for pasted Unicode ⌈, and spelled-out "stmaryrd llceil symbol" / "stmaryrd llceil", with Jump buttons (read-only)',
    ['Unicode Stmaryrd Llceil Symbol Check', 'Spelled Stmaryrd Llceil Symbol Check', 'llceil Check'], runAuditstmaryllceil303),
  cmd('insert-stmaryrd-rrceil-symbol', 'Insert Stmaryrd Rrceil Symbol',
    'Insert \\rrceil at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['rrceil Insert', 'Stmaryrd Rrceil Symbol Insert', 'rrceil Insert'], runInsertstmaryrrceil303),
  cmd('cycle-stmaryrd-rrceil-symbol-at-caret', 'Cycle Stmaryrd Rrceil Symbol at Caret',
    'Cycle the stmaryrd rrceil symbol at the caret between \\rrceil and \\llceil (adds \\usepackage{amssymb} when needed)',
    ['rrceil llceil Cycle', 'Stmaryrd Rrceil Symbol Cycle', 'rrceil Cycle'], runCyclestmaryrrceil303),
  cmd('audit-stmaryrd-rrceil-symbol-notation', 'Audit Stmaryrd Rrceil Symbol Notation',
    'Check math for pasted Unicode ⌉, and spelled-out "stmaryrd rrceil symbol" / "stmaryrd rrceil", with Jump buttons (read-only)',
    ['Unicode Stmaryrd Rrceil Symbol Check', 'Spelled Stmaryrd Rrceil Symbol Check', 'rrceil Check'], runAuditstmaryrrceil303),
  cmd('insert-stmaryrd-llparenthesis-symbol', 'Insert Stmaryrd Llparenthesis Symbol',
    'Insert \\llparenthesis at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['llparenthesis Insert', 'Stmaryrd Llparenthesis Symbol Insert', 'llparenthesis Insert'], runInsertStmaryllparenthesis303),
  cmd('cycle-stmaryrd-llparenthesis-symbol-at-caret', 'Cycle Stmaryrd Llparenthesis Symbol at Caret',
    'Cycle the stmaryrd llparenthesis symbol at the caret between \\llparenthesis and \\rrparenthesis (adds \\usepackage{amssymb} when needed)',
    ['llparenthesis rrparenthesis Cycle', 'Stmaryrd Llparenthesis Symbol Cycle', 'llparenthesis Cycle'], runCycleStmaryllparenthesis303),
  cmd('audit-stmaryrd-llparenthesis-symbol-notation', 'Audit Stmaryrd Llparenthesis Symbol Notation',
    'Check math for pasted Unicode ⦅, and spelled-out "stmaryrd llparenthesis symbol" / "stmaryrd llparenthesis", with Jump buttons (read-only)',
    ['Unicode Stmaryrd Llparenthesis Symbol Check', 'Spelled Stmaryrd Llparenthesis Symbol Check', 'llparenthesis Check'], runAuditStmaryllparenthesis303),
]);

export const methods = {};
