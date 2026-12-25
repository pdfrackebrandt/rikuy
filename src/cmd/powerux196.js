// Power-user UI/UX wave 196 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. wasy not slash symbol notation ergonomics (src/ui/wasynotslash196.js)
// 2. wasy not backslash symbol notation ergonomics (src/ui/wasynotbackslash196.js)
// 3. wasy agemo symbol notation ergonomics (src/ui/wasyagemo196.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertWasynotslash196Edits, cycleWasynotslash196Edits, openWasynotslash196Audit } from '../ui/wasynotslash196.js';
import { insertWasynotbackslash196Edits, cycleWasynotbackslash196Edits, openWasynotbackslash196Audit } from '../ui/wasynotbackslash196.js';
import { insertWasyagemo196Edits, cycleWasyagemo196Edits, openWasyagemo196Audit } from '../ui/wasyagemo196.js';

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
















// ---- 1. Wasy Not Slash Symbol --------------------

function runInsertWasynotslash196(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertWasynotslash196Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-wasy-not-slash-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\notslash' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleWasynotslash196(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleWasynotslash196Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a wasy not slash symbol such as \\notslash or \\nmid.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-wasy-not-slash-symbol-at-caret', res.pos)) return false;
  toast(app, 'Wasy Not Slash Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditWasynotslash196(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openWasynotslash196Audit(app, ctx.f);
}


// ---- 2. Wasy Not Backslash Symbol --------------------

function runInsertWasynotbackslash196(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertWasynotbackslash196Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-wasy-not-backslash-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\notbackslash' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleWasynotbackslash196(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleWasynotbackslash196Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a wasy not backslash symbol such as \\notbackslash or \\setminus.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-wasy-not-backslash-symbol-at-caret', res.pos)) return false;
  toast(app, 'Wasy Not Backslash Symbol: ' + res.from + ' ╲ ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditWasynotbackslash196(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openWasynotbackslash196Audit(app, ctx.f);
}


// ---- 3. Wasy AgemO Symbol --------------------

function runInsertWasyagemo196(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertWasyagemo196Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-wasy-agemo-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\agemO' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleWasyagemo196(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleWasyagemo196Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a wasy agemo symbol such as \\agemO or \\mho.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-wasy-agemo-symbol-at-caret', res.pos)) return false;
  toast(app, 'Wasy AgemO Symbol: ' + res.from + ' ℧ ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditWasyagemo196(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openWasyagemo196Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-wasy-not-slash-symbol', 'Insert Wasy Not Slash Symbol',
    'Insert \\notslash at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['notslash Insert', 'Wasy Not Slash Symbol Insert', 'notslash Insert'], runInsertWasynotslash196),
  cmd('cycle-wasy-not-slash-symbol-at-caret', 'Cycle Wasy Not Slash Symbol at Caret',
    'Cycle the wasy not slash symbol at the caret between \\notslash and \\nmid (adds \\usepackage{amssymb} when needed)',
    ['notslash nmid Cycle', 'Wasy Not Slash Symbol Cycle', 'notslash Cycle'], runCycleWasynotslash196),
  cmd('audit-wasy-not-slash-symbol-notation', 'Audit Wasy Not Slash Symbol Notation',
    'Check math for pasted Unicode ╱, and spelled-out "wasy not slash symbol" / "wasy not slash", with Jump buttons (read-only)',
    ['Unicode Wasy Not Slash Symbol Check', 'Spelled Wasy Not Slash Symbol Check', 'notslash Check'], runAuditWasynotslash196),
  cmd('insert-wasy-not-backslash-symbol', 'Insert Wasy Not Backslash Symbol',
    'Insert \\notbackslash at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['notbackslash Insert', 'Wasy Not Backslash Symbol Insert', 'notbackslash Insert'], runInsertWasynotbackslash196),
  cmd('cycle-wasy-not-backslash-symbol-at-caret', 'Cycle Wasy Not Backslash Symbol at Caret',
    'Cycle the wasy not backslash symbol at the caret between \\notbackslash and \\setminus (adds \\usepackage{amssymb} when needed)',
    ['notbackslash setminus Cycle', 'Wasy Not Backslash Symbol Cycle', 'notbackslash Cycle'], runCycleWasynotbackslash196),
  cmd('audit-wasy-not-backslash-symbol-notation', 'Audit Wasy Not Backslash Symbol Notation',
    'Check math for pasted Unicode ╲, and spelled-out "wasy not backslash symbol" / "wasy not backslash", with Jump buttons (read-only)',
    ['Unicode Wasy Not Backslash Symbol Check', 'Spelled Wasy Not Backslash Symbol Check', 'notbackslash Check'], runAuditWasynotbackslash196),
  cmd('insert-wasy-agemo-symbol', 'Insert Wasy AgemO Symbol',
    'Insert \\agemO at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['agemO Insert', 'Wasy AgemO Symbol Insert', 'agemO Insert'], runInsertWasyagemo196),
  cmd('cycle-wasy-agemo-symbol-at-caret', 'Cycle Wasy AgemO Symbol at Caret',
    'Cycle the wasy agemo symbol at the caret between \\agemO and \\mho (adds \\usepackage{amssymb} when needed)',
    ['agemO mho Cycle', 'Wasy AgemO Symbol Cycle', 'agemO Cycle'], runCycleWasyagemo196),
  cmd('audit-wasy-agemo-symbol-notation', 'Audit Wasy AgemO Symbol Notation',
    'Check math for pasted Unicode ℧, and spelled-out "wasy agemo symbol" / "wasy agemo", with Jump buttons (read-only)',
    ['Unicode Wasy AgemO Symbol Check', 'Spelled Wasy AgemO Symbol Check', 'agemO Check'], runAuditWasyagemo196),
]);

export const methods = {};
