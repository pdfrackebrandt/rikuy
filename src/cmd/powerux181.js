// Power-user UI/UX wave 181 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. left half circle symbol notation ergonomics (src/ui/leftcircle181.js)
// 2. right half circle symbol notation ergonomics (src/ui/rightcircle181.js)
// 3. atari box symbol notation ergonomics (src/ui/ataribox181.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertLeftcircle181Edits, cycleLeftcircle181Edits, openLeftcircle181Audit } from '../ui/leftcircle181.js';
import { insertRightcircle181Edits, cycleRightcircle181Edits, openRightcircle181Audit } from '../ui/rightcircle181.js';
import { insertAtaribox181Edits, cycleAtaribox181Edits, openAtaribox181Audit } from '../ui/ataribox181.js';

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
















// ---- 1. Left Half Circle Symbol --------------------

function runInsertLeftcircle181(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertLeftcircle181Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-left-half-circle-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\LEFTCIRCLE' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleLeftcircle181(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleLeftcircle181Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a left half circle symbol such as \\LEFTCIRCLE or \\RIGHTCIRCLE.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-left-half-circle-symbol-at-caret', res.pos)) return false;
  toast(app, 'Left Half Circle Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditLeftcircle181(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openLeftcircle181Audit(app, ctx.f);
}


// ---- 2. Right Half Circle Symbol --------------------

function runInsertRightcircle181(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertRightcircle181Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-right-half-circle-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\RIGHTCIRCLE' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleRightcircle181(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleRightcircle181Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a right half circle symbol such as \\RIGHTCIRCLE or \\LEFTCIRCLE.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-right-half-circle-symbol-at-caret', res.pos)) return false;
  toast(app, 'Right Half Circle Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditRightcircle181(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openRightcircle181Audit(app, ctx.f);
}


// ---- 3. Atari Box Symbol --------------------

function runInsertAtaribox181(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertAtaribox181Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-atari-box-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\ataribox' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleAtaribox181(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleAtaribox181Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on an atari box symbol such as \\ataribox or \\APLbox.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-atari-box-symbol-at-caret', res.pos)) return false;
  toast(app, 'Atari Box Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditAtaribox181(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openAtaribox181Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-left-half-circle-symbol', 'Insert Left Half Circle Symbol',
    'Insert \\LEFTCIRCLE at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['LEFTCIRCLE Insert', 'Left Half Circle Symbol Insert', 'LEFTCIRCLE Insert'], runInsertLeftcircle181),
  cmd('cycle-left-half-circle-symbol-at-caret', 'Cycle Left Half Circle Symbol at Caret',
    'Cycle the left half circle symbol at the caret between \\LEFTCIRCLE and \\RIGHTCIRCLE (adds \\usepackage{amssymb} when needed)',
    ['LEFTCIRCLE RIGHTCIRCLE Cycle', 'Left Half Circle Symbol Cycle', 'LEFTCIRCLE Cycle'], runCycleLeftcircle181),
  cmd('audit-left-half-circle-symbol-notation', 'Audit Left Half Circle Symbol Notation',
    'Check math for pasted Unicode ◐, and spelled-out "left half circle symbol" / "left half circle", with Jump buttons (read-only)',
    ['Unicode Left Half Circle Symbol Check', 'Spelled Left Half Circle Symbol Check', 'LEFTCIRCLE Check'], runAuditLeftcircle181),
  cmd('insert-right-half-circle-symbol', 'Insert Right Half Circle Symbol',
    'Insert \\RIGHTCIRCLE at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['RIGHTCIRCLE Insert', 'Right Half Circle Symbol Insert', 'RIGHTCIRCLE Insert'], runInsertRightcircle181),
  cmd('cycle-right-half-circle-symbol-at-caret', 'Cycle Right Half Circle Symbol at Caret',
    'Cycle the right half circle symbol at the caret between \\RIGHTCIRCLE and \\LEFTCIRCLE (adds \\usepackage{amssymb} when needed)',
    ['RIGHTCIRCLE LEFTCIRCLE Cycle', 'Right Half Circle Symbol Cycle', 'RIGHTCIRCLE Cycle'], runCycleRightcircle181),
  cmd('audit-right-half-circle-symbol-notation', 'Audit Right Half Circle Symbol Notation',
    'Check math for pasted Unicode ◑, and spelled-out "right half circle symbol" / "right half circle", with Jump buttons (read-only)',
    ['Unicode Right Half Circle Symbol Check', 'Spelled Right Half Circle Symbol Check', 'RIGHTCIRCLE Check'], runAuditRightcircle181),
  cmd('insert-atari-box-symbol', 'Insert Atari Box Symbol',
    'Insert \\ataribox at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['ataribox Insert', 'Atari Box Symbol Insert', 'ataribox Insert'], runInsertAtaribox181),
  cmd('cycle-atari-box-symbol-at-caret', 'Cycle Atari Box Symbol at Caret',
    'Cycle the atari box symbol at the caret between \\ataribox and \\APLbox (adds \\usepackage{amssymb} when needed)',
    ['ataribox APLbox Cycle', 'Atari Box Symbol Cycle', 'ataribox Cycle'], runCycleAtaribox181),
  cmd('audit-atari-box-symbol-notation', 'Audit Atari Box Symbol Notation',
    'Check math for pasted Unicode ⌧, and spelled-out "atari box symbol" / "atari box", with Jump buttons (read-only)',
    ['Unicode Atari Box Symbol Check', 'Spelled Atari Box Symbol Check', 'ataribox Check'], runAuditAtaribox181),
]);

export const methods = {};
