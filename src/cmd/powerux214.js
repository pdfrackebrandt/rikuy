// Power-user UI/UX wave 214 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. marvosym forward to end symbol notation ergonomics (src/ui/forwardtoend214.js)
// 2. marvosym forward to index symbol notation ergonomics (src/ui/forwardtoindex214.js)
// 3. marvosym rewind to index symbol notation ergonomics (src/ui/rewindtoindex214.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertForwardtoend214Edits, cycleForwardtoend214Edits, openForwardtoend214Audit } from '../ui/forwardtoend214.js';
import { insertForwardtoindex214Edits, cycleForwardtoindex214Edits, openForwardtoindex214Audit } from '../ui/forwardtoindex214.js';
import { insertRewindtoindex214Edits, cycleRewindtoindex214Edits, openRewindtoindex214Audit } from '../ui/rewindtoindex214.js';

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
















// ---- 1. Marvosym Forward To End Symbol --------------------

function runInsertForwardtoend214(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertForwardtoend214Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-marvosym-forward-to-end-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\ForwardToEnd' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleForwardtoend214(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleForwardtoend214Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a marvosym forward to end symbol such as \\ForwardToEnd or \\Forward.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-marvosym-forward-to-end-symbol-at-caret', res.pos)) return false;
  toast(app, 'Marvosym Forward To End Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditForwardtoend214(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openForwardtoend214Audit(app, ctx.f);
}


// ---- 2. Marvosym Forward To Index Symbol --------------------

function runInsertForwardtoindex214(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertForwardtoindex214Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-marvosym-forward-to-index-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\ForwardToIndex' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleForwardtoindex214(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleForwardtoindex214Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a marvosym forward to index symbol such as \\ForwardToIndex or \\Forward.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-marvosym-forward-to-index-symbol-at-caret', res.pos)) return false;
  toast(app, 'Marvosym Forward To Index Symbol: ' + res.from + ' ⏩ ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditForwardtoindex214(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openForwardtoindex214Audit(app, ctx.f);
}


// ---- 3. Marvosym Rewind To Index Symbol --------------------

function runInsertRewindtoindex214(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertRewindtoindex214Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-marvosym-rewind-to-index-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\RewindToIndex' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleRewindtoindex214(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleRewindtoindex214Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a marvosym rewind to index symbol such as \\RewindToIndex or \\RewindToStart.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-marvosym-rewind-to-index-symbol-at-caret', res.pos)) return false;
  toast(app, 'Marvosym Rewind To Index Symbol: ' + res.from + ' ⏪ ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditRewindtoindex214(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openRewindtoindex214Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-marvosym-forward-to-end-symbol', 'Insert Marvosym Forward To End Symbol',
    'Insert \\ForwardToEnd at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['ForwardToEnd Insert', 'Marvosym Forward To End Symbol Insert', 'ForwardToEnd Insert'], runInsertForwardtoend214),
  cmd('cycle-marvosym-forward-to-end-symbol-at-caret', 'Cycle Marvosym Forward To End Symbol at Caret',
    'Cycle the marvosym forward to end symbol at the caret between \\ForwardToEnd and \\Forward (adds \\usepackage{amssymb} when needed)',
    ['ForwardToEnd Forward Cycle', 'Marvosym Forward To End Symbol Cycle', 'ForwardToEnd Cycle'], runCycleForwardtoend214),
  cmd('audit-marvosym-forward-to-end-symbol-notation', 'Audit Marvosym Forward To End Symbol Notation',
    'Check math for pasted Unicode ⏭, and spelled-out "marvosym forward to end symbol" / "marvosym forward to end", with Jump buttons (read-only)',
    ['Unicode Marvosym Forward To End Symbol Check', 'Spelled Marvosym Forward To End Symbol Check', 'ForwardToEnd Check'], runAuditForwardtoend214),
  cmd('insert-marvosym-forward-to-index-symbol', 'Insert Marvosym Forward To Index Symbol',
    'Insert \\ForwardToIndex at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['ForwardToIndex Insert', 'Marvosym Forward To Index Symbol Insert', 'ForwardToIndex Insert'], runInsertForwardtoindex214),
  cmd('cycle-marvosym-forward-to-index-symbol-at-caret', 'Cycle Marvosym Forward To Index Symbol at Caret',
    'Cycle the marvosym forward to index symbol at the caret between \\ForwardToIndex and \\Forward (adds \\usepackage{amssymb} when needed)',
    ['ForwardToIndex Forward Cycle', 'Marvosym Forward To Index Symbol Cycle', 'ForwardToIndex Cycle'], runCycleForwardtoindex214),
  cmd('audit-marvosym-forward-to-index-symbol-notation', 'Audit Marvosym Forward To Index Symbol Notation',
    'Check math for pasted Unicode ⏩, and spelled-out "marvosym forward to index symbol" / "marvosym forward to index", with Jump buttons (read-only)',
    ['Unicode Marvosym Forward To Index Symbol Check', 'Spelled Marvosym Forward To Index Symbol Check', 'ForwardToIndex Check'], runAuditForwardtoindex214),
  cmd('insert-marvosym-rewind-to-index-symbol', 'Insert Marvosym Rewind To Index Symbol',
    'Insert \\RewindToIndex at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['RewindToIndex Insert', 'Marvosym Rewind To Index Symbol Insert', 'RewindToIndex Insert'], runInsertRewindtoindex214),
  cmd('cycle-marvosym-rewind-to-index-symbol-at-caret', 'Cycle Marvosym Rewind To Index Symbol at Caret',
    'Cycle the marvosym rewind to index symbol at the caret between \\RewindToIndex and \\RewindToStart (adds \\usepackage{amssymb} when needed)',
    ['RewindToIndex RewindToStart Cycle', 'Marvosym Rewind To Index Symbol Cycle', 'RewindToIndex Cycle'], runCycleRewindtoindex214),
  cmd('audit-marvosym-rewind-to-index-symbol-notation', 'Audit Marvosym Rewind To Index Symbol Notation',
    'Check math for pasted Unicode ⏪, and spelled-out "marvosym rewind to index symbol" / "marvosym rewind to index", with Jump buttons (read-only)',
    ['Unicode Marvosym Rewind To Index Symbol Check', 'Spelled Marvosym Rewind To Index Symbol Check', 'RewindToIndex Check'], runAuditRewindtoindex214),
]);

export const methods = {};
