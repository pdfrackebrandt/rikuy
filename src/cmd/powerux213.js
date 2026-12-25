// Power-user UI/UX wave 213 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. marvosym move down symbol notation ergonomics (src/ui/movedown213.js)
// 2. marvosym to bottom symbol notation ergonomics (src/ui/tobottom213.js)
// 3. marvosym rewind to start symbol notation ergonomics (src/ui/rewindtostart213.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertMovedown213Edits, cycleMovedown213Edits, openMovedown213Audit } from '../ui/movedown213.js';
import { insertTobottom213Edits, cycleTobottom213Edits, openTobottom213Audit } from '../ui/tobottom213.js';
import { insertRewindtostart213Edits, cycleRewindtostart213Edits, openRewindtostart213Audit } from '../ui/rewindtostart213.js';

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
















// ---- 1. Marvosym Move Down Symbol --------------------

function runInsertMovedown213(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertMovedown213Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-marvosym-move-down-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\MoveDown' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleMovedown213(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleMovedown213Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a marvosym move down symbol such as \\MoveDown or \\MoveUp.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-marvosym-move-down-symbol-at-caret', res.pos)) return false;
  toast(app, 'Marvosym Move Down Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditMovedown213(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openMovedown213Audit(app, ctx.f);
}


// ---- 2. Marvosym To Bottom Symbol --------------------

function runInsertTobottom213(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertTobottom213Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-marvosym-to-bottom-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\ToBottom' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleTobottom213(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleTobottom213Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a marvosym to bottom symbol such as \\ToBottom or \\ToTop.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-marvosym-to-bottom-symbol-at-caret', res.pos)) return false;
  toast(app, 'Marvosym To Bottom Symbol: ' + res.from + ' ⏬ ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditTobottom213(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openTobottom213Audit(app, ctx.f);
}


// ---- 3. Marvosym Rewind To Start Symbol --------------------

function runInsertRewindtostart213(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertRewindtostart213Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-marvosym-rewind-to-start-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\RewindToStart' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleRewindtostart213(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleRewindtostart213Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a marvosym rewind to start symbol such as \\RewindToStart or \\Rewind.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-marvosym-rewind-to-start-symbol-at-caret', res.pos)) return false;
  toast(app, 'Marvosym Rewind To Start Symbol: ' + res.from + ' ⏮ ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditRewindtostart213(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openRewindtostart213Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-marvosym-move-down-symbol', 'Insert Marvosym Move Down Symbol',
    'Insert \\MoveDown at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['MoveDown Insert', 'Marvosym Move Down Symbol Insert', 'MoveDown Insert'], runInsertMovedown213),
  cmd('cycle-marvosym-move-down-symbol-at-caret', 'Cycle Marvosym Move Down Symbol at Caret',
    'Cycle the marvosym move down symbol at the caret between \\MoveDown and \\MoveUp (adds \\usepackage{amssymb} when needed)',
    ['MoveDown MoveUp Cycle', 'Marvosym Move Down Symbol Cycle', 'MoveDown Cycle'], runCycleMovedown213),
  cmd('audit-marvosym-move-down-symbol-notation', 'Audit Marvosym Move Down Symbol Notation',
    'Check math for pasted Unicode ⬇, and spelled-out "marvosym move down symbol" / "marvosym move down", with Jump buttons (read-only)',
    ['Unicode Marvosym Move Down Symbol Check', 'Spelled Marvosym Move Down Symbol Check', 'MoveDown Check'], runAuditMovedown213),
  cmd('insert-marvosym-to-bottom-symbol', 'Insert Marvosym To Bottom Symbol',
    'Insert \\ToBottom at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['ToBottom Insert', 'Marvosym To Bottom Symbol Insert', 'ToBottom Insert'], runInsertTobottom213),
  cmd('cycle-marvosym-to-bottom-symbol-at-caret', 'Cycle Marvosym To Bottom Symbol at Caret',
    'Cycle the marvosym to bottom symbol at the caret between \\ToBottom and \\ToTop (adds \\usepackage{amssymb} when needed)',
    ['ToBottom ToTop Cycle', 'Marvosym To Bottom Symbol Cycle', 'ToBottom Cycle'], runCycleTobottom213),
  cmd('audit-marvosym-to-bottom-symbol-notation', 'Audit Marvosym To Bottom Symbol Notation',
    'Check math for pasted Unicode ⏬, and spelled-out "marvosym to bottom symbol" / "marvosym to bottom", with Jump buttons (read-only)',
    ['Unicode Marvosym To Bottom Symbol Check', 'Spelled Marvosym To Bottom Symbol Check', 'ToBottom Check'], runAuditTobottom213),
  cmd('insert-marvosym-rewind-to-start-symbol', 'Insert Marvosym Rewind To Start Symbol',
    'Insert \\RewindToStart at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['RewindToStart Insert', 'Marvosym Rewind To Start Symbol Insert', 'RewindToStart Insert'], runInsertRewindtostart213),
  cmd('cycle-marvosym-rewind-to-start-symbol-at-caret', 'Cycle Marvosym Rewind To Start Symbol at Caret',
    'Cycle the marvosym rewind to start symbol at the caret between \\RewindToStart and \\Rewind (adds \\usepackage{amssymb} when needed)',
    ['RewindToStart Rewind Cycle', 'Marvosym Rewind To Start Symbol Cycle', 'RewindToStart Cycle'], runCycleRewindtostart213),
  cmd('audit-marvosym-rewind-to-start-symbol-notation', 'Audit Marvosym Rewind To Start Symbol Notation',
    'Check math for pasted Unicode ⏮, and spelled-out "marvosym rewind to start symbol" / "marvosym rewind to start", with Jump buttons (read-only)',
    ['Unicode Marvosym Rewind To Start Symbol Check', 'Spelled Marvosym Rewind To Start Symbol Check', 'RewindToStart Check'], runAuditRewindtostart213),
]);

export const methods = {};
