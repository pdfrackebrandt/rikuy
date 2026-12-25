// Power-user UI/UX wave 188 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. logof symbol notation ergonomics (src/ui/logof188.js)
// 2. left half filled circle symbol notation ergonomics (src/ui/leftcirclefilled188.js)
// 3. right half filled circle symbol notation ergonomics (src/ui/rightcirclefilled188.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertLogof188Edits, cycleLogof188Edits, openLogof188Audit } from '../ui/logof188.js';
import { insertLeftcirclefilled188Edits, cycleLeftcirclefilled188Edits, openLeftcirclefilled188Audit } from '../ui/leftcirclefilled188.js';
import { insertRightcirclefilled188Edits, cycleRightcirclefilled188Edits, openRightcirclefilled188Audit } from '../ui/rightcirclefilled188.js';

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
















// ---- 1. Logof Symbol --------------------

function runInsertLogof188(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertLogof188Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-logof-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\logof' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleLogof188(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleLogof188Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a logof symbol such as \\logof or \\APLstar.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-logof-symbol-at-caret', res.pos)) return false;
  toast(app, 'Logof Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditLogof188(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openLogof188Audit(app, ctx.f);
}


// ---- 2. Left Half Filled Circle Symbol --------------------

function runInsertLeftcirclefilled188(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertLeftcirclefilled188Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-left-half-filled-circle-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\LEFTcircle' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleLeftcirclefilled188(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleLeftcirclefilled188Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a left half filled circle symbol such as \\LEFTcircle or \\Leftcircle.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-left-half-filled-circle-symbol-at-caret', res.pos)) return false;
  toast(app, 'Left Half Filled Circle Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditLeftcirclefilled188(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openLeftcirclefilled188Audit(app, ctx.f);
}


// ---- 3. Right Half Filled Circle Symbol --------------------

function runInsertRightcirclefilled188(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertRightcirclefilled188Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-right-half-filled-circle-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\RIGHTcircle' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleRightcirclefilled188(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleRightcirclefilled188Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a right half filled circle symbol such as \\RIGHTcircle or \\Rightcircle.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-right-half-filled-circle-symbol-at-caret', res.pos)) return false;
  toast(app, 'Right Half Filled Circle Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditRightcirclefilled188(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openRightcirclefilled188Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-logof-symbol', 'Insert Logof Symbol',
    'Insert \\logof at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['logof Insert', 'Logof Symbol Insert', 'logof Insert'], runInsertLogof188),
  cmd('cycle-logof-symbol-at-caret', 'Cycle Logof Symbol at Caret',
    'Cycle the logof symbol at the caret between \\logof and \\APLstar (adds \\usepackage{amssymb} when needed)',
    ['logof APLstar Cycle', 'Logof Symbol Cycle', 'logof Cycle'], runCycleLogof188),
  cmd('audit-logof-symbol-notation', 'Audit Logof Symbol Notation',
    'Check math for pasted Unicode ⍟, and spelled-out "logof symbol" / "logof", with Jump buttons (read-only)',
    ['Unicode Logof Symbol Check', 'Spelled Logof Symbol Check', 'logof Check'], runAuditLogof188),
  cmd('insert-left-half-filled-circle-symbol', 'Insert Left Half Filled Circle Symbol',
    'Insert \\LEFTcircle at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['LEFTcircle Insert', 'Left Half Filled Circle Symbol Insert', 'LEFTcircle Insert'], runInsertLeftcirclefilled188),
  cmd('cycle-left-half-filled-circle-symbol-at-caret', 'Cycle Left Half Filled Circle Symbol at Caret',
    'Cycle the left half filled circle symbol at the caret between \\LEFTcircle and \\Leftcircle (adds \\usepackage{amssymb} when needed)',
    ['LEFTcircle Leftcircle Cycle', 'Left Half Filled Circle Symbol Cycle', 'LEFTcircle Cycle'], runCycleLeftcirclefilled188),
  cmd('audit-left-half-filled-circle-symbol-notation', 'Audit Left Half Filled Circle Symbol Notation',
    'Check math for pasted Unicode ◐, and spelled-out "left half filled circle symbol" / "left half filled circle", with Jump buttons (read-only)',
    ['Unicode Left Half Filled Circle Symbol Check', 'Spelled Left Half Filled Circle Symbol Check', 'LEFTcircle Check'], runAuditLeftcirclefilled188),
  cmd('insert-right-half-filled-circle-symbol', 'Insert Right Half Filled Circle Symbol',
    'Insert \\RIGHTcircle at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['RIGHTcircle Insert', 'Right Half Filled Circle Symbol Insert', 'RIGHTcircle Insert'], runInsertRightcirclefilled188),
  cmd('cycle-right-half-filled-circle-symbol-at-caret', 'Cycle Right Half Filled Circle Symbol at Caret',
    'Cycle the right half filled circle symbol at the caret between \\RIGHTcircle and \\Rightcircle (adds \\usepackage{amssymb} when needed)',
    ['RIGHTcircle Rightcircle Cycle', 'Right Half Filled Circle Symbol Cycle', 'RIGHTcircle Cycle'], runCycleRightcirclefilled188),
  cmd('audit-right-half-filled-circle-symbol-notation', 'Audit Right Half Filled Circle Symbol Notation',
    'Check math for pasted Unicode ◑, and spelled-out "right half filled circle symbol" / "right half filled circle", with Jump buttons (read-only)',
    ['Unicode Right Half Filled Circle Symbol Check', 'Spelled Right Half Filled Circle Symbol Check', 'RIGHTcircle Check'], runAuditRightcirclefilled188),
]);

export const methods = {};
