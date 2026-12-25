// Power-user UI/UX wave 211 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. wasy apl log symbol notation ergonomics (src/ui/wasyapllog211.js)
// 2. wasy apl down symbol notation ergonomics (src/ui/wasyapldown211.js)
// 3. wasy apl comment symbol notation ergonomics (src/ui/wasyaplcomment211.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertWasyapllog211Edits, cycleWasyapllog211Edits, openWasyapllog211Audit } from '../ui/wasyapllog211.js';
import { insertWasyapldown211Edits, cycleWasyapldown211Edits, openWasyapldown211Audit } from '../ui/wasyapldown211.js';
import { insertWasyaplcomment211Edits, cycleWasyaplcomment211Edits, openWasyaplcomment211Audit } from '../ui/wasyaplcomment211.js';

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
















// ---- 1. Wasy APL Log Symbol --------------------

function runInsertWasyapllog211(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertWasyapllog211Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-wasy-apl-log-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\APLlog' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleWasyapllog211(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleWasyapllog211Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a wasy apl log symbol such as \\APLlog or \\log.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-wasy-apl-log-symbol-at-caret', res.pos)) return false;
  toast(app, 'Wasy APL Log Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditWasyapllog211(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openWasyapllog211Audit(app, ctx.f);
}


// ---- 2. Wasy APL Down Symbol --------------------

function runInsertWasyapldown211(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertWasyapldown211Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-wasy-apl-down-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\APLdown' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleWasyapldown211(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleWasyapldown211Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a wasy apl down symbol such as \\APLdown or \\downarrow.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-wasy-apl-down-symbol-at-caret', res.pos)) return false;
  toast(app, 'Wasy APL Down Symbol: ' + res.from + ' ∇ ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditWasyapldown211(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openWasyapldown211Audit(app, ctx.f);
}


// ---- 3. Wasy APL Comment Symbol --------------------

function runInsertWasyaplcomment211(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertWasyaplcomment211Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-wasy-apl-comment-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\APLcomment' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleWasyaplcomment211(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleWasyaplcomment211Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a wasy apl comment symbol such as \\APLcomment or \\APLup.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-wasy-apl-comment-symbol-at-caret', res.pos)) return false;
  toast(app, 'Wasy APL Comment Symbol: ' + res.from + ' ⍝ ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditWasyaplcomment211(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openWasyaplcomment211Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-wasy-apl-log-symbol', 'Insert Wasy APL Log Symbol',
    'Insert \\APLlog at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['APLlog Insert', 'Wasy APL Log Symbol Insert', 'APLlog Insert'], runInsertWasyapllog211),
  cmd('cycle-wasy-apl-log-symbol-at-caret', 'Cycle Wasy APL Log Symbol at Caret',
    'Cycle the wasy apl log symbol at the caret between \\APLlog and \\log (adds \\usepackage{amssymb} when needed)',
    ['APLlog log Cycle', 'Wasy APL Log Symbol Cycle', 'APLlog Cycle'], runCycleWasyapllog211),
  cmd('audit-wasy-apl-log-symbol-notation', 'Audit Wasy APL Log Symbol Notation',
    'Check math for pasted Unicode ⍟, and spelled-out "wasy apl log symbol" / "wasy apl log", with Jump buttons (read-only)',
    ['Unicode Wasy APL Log Symbol Check', 'Spelled Wasy APL Log Symbol Check', 'APLlog Check'], runAuditWasyapllog211),
  cmd('insert-wasy-apl-down-symbol', 'Insert Wasy APL Down Symbol',
    'Insert \\APLdown at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['APLdown Insert', 'Wasy APL Down Symbol Insert', 'APLdown Insert'], runInsertWasyapldown211),
  cmd('cycle-wasy-apl-down-symbol-at-caret', 'Cycle Wasy APL Down Symbol at Caret',
    'Cycle the wasy apl down symbol at the caret between \\APLdown and \\downarrow (adds \\usepackage{amssymb} when needed)',
    ['APLdown downarrow Cycle', 'Wasy APL Down Symbol Cycle', 'APLdown Cycle'], runCycleWasyapldown211),
  cmd('audit-wasy-apl-down-symbol-notation', 'Audit Wasy APL Down Symbol Notation',
    'Check math for pasted Unicode ∇, and spelled-out "wasy apl down symbol" / "wasy apl down", with Jump buttons (read-only)',
    ['Unicode Wasy APL Down Symbol Check', 'Spelled Wasy APL Down Symbol Check', 'APLdown Check'], runAuditWasyapldown211),
  cmd('insert-wasy-apl-comment-symbol', 'Insert Wasy APL Comment Symbol',
    'Insert \\APLcomment at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['APLcomment Insert', 'Wasy APL Comment Symbol Insert', 'APLcomment Insert'], runInsertWasyaplcomment211),
  cmd('cycle-wasy-apl-comment-symbol-at-caret', 'Cycle Wasy APL Comment Symbol at Caret',
    'Cycle the wasy apl comment symbol at the caret between \\APLcomment and \\APLup (adds \\usepackage{amssymb} when needed)',
    ['APLcomment APLup Cycle', 'Wasy APL Comment Symbol Cycle', 'APLcomment Cycle'], runCycleWasyaplcomment211),
  cmd('audit-wasy-apl-comment-symbol-notation', 'Audit Wasy APL Comment Symbol Notation',
    'Check math for pasted Unicode ⍝, and spelled-out "wasy apl comment symbol" / "wasy apl comment", with Jump buttons (read-only)',
    ['Unicode Wasy APL Comment Symbol Check', 'Spelled Wasy APL Comment Symbol Check', 'APLcomment Check'], runAuditWasyaplcomment211),
]);

export const methods = {};
