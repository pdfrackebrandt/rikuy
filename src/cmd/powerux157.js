// Power-user UI/UX wave 157 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. ironing symbol notation ergonomics (src/ui/ironing157.js)
// 2. wash cotton symbol notation ergonomics (src/ui/washcotton157.js)
// 3. move up symbol notation ergonomics (src/ui/moveup157.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertIroning157Edits, cycleIroning157Edits, openIroning157Audit } from '../ui/ironing157.js';
import { insertWashcotton157Edits, cycleWashcotton157Edits, openWashcotton157Audit } from '../ui/washcotton157.js';
import { insertMoveup157Edits, cycleMoveup157Edits, openMoveup157Audit } from '../ui/moveup157.js';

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
















// ---- 1. Ironing Symbol --------------------

function runInsertIroning157(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertIroning157Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-ironing-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\Ironing' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleIroning157(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleIroning157Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on an ironing symbol such as \\Ironing or \\NoIroning.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-ironing-symbol-at-caret', res.pos)) return false;
  toast(app, 'Ironing Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditIroning157(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openIroning157Audit(app, ctx.f);
}


// ---- 2. Wash Cotton Symbol --------------------

function runInsertWashcotton157(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertWashcotton157Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-wash-cotton-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\WashCotton' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleWashcotton157(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleWashcotton157Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a wash cotton symbol such as \\WashCotton or \\WashWool.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-wash-cotton-symbol-at-caret', res.pos)) return false;
  toast(app, 'Wash Cotton Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditWashcotton157(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openWashcotton157Audit(app, ctx.f);
}


// ---- 3. Move Up Symbol --------------------

function runInsertMoveup157(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertMoveup157Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-move-up-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\MoveUp' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleMoveup157(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleMoveup157Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a move up symbol such as \\MoveUp or \\MoveDown.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-move-up-symbol-at-caret', res.pos)) return false;
  toast(app, 'Move Up Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditMoveup157(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openMoveup157Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-ironing-symbol', 'Insert Ironing Symbol',
    'Insert \\Ironing at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Ironing Insert', 'Ironing Symbol Insert', 'Ironing Insert'], runInsertIroning157),
  cmd('cycle-ironing-symbol-at-caret', 'Cycle Ironing Symbol at Caret',
    'Cycle the ironing symbol at the caret between \\Ironing and \\NoIroning (adds \\usepackage{amssymb} when needed)',
    ['Ironing NoIroning Cycle', 'Ironing Symbol Cycle', 'Ironing Cycle'], runCycleIroning157),
  cmd('audit-ironing-symbol-notation', 'Audit Ironing Symbol Notation',
    'Check math for pasted Unicode ♨, and spelled-out "ironing symbol" / "ironing", with Jump buttons (read-only)',
    ['Unicode Ironing Symbol Check', 'Spelled Ironing Symbol Check', 'Ironing Check'], runAuditIroning157),
  cmd('insert-wash-cotton-symbol', 'Insert Wash Cotton Symbol',
    'Insert \\WashCotton at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['WashCotton Insert', 'Wash Cotton Symbol Insert', 'WashCotton Insert'], runInsertWashcotton157),
  cmd('cycle-wash-cotton-symbol-at-caret', 'Cycle Wash Cotton Symbol at Caret',
    'Cycle the wash cotton symbol at the caret between \\WashCotton and \\WashWool (adds \\usepackage{amssymb} when needed)',
    ['WashCotton WashWool Cycle', 'Wash Cotton Symbol Cycle', 'WashCotton Cycle'], runCycleWashcotton157),
  cmd('audit-wash-cotton-symbol-notation', 'Audit Wash Cotton Symbol Notation',
    'Check math for pasted Unicode ⚿, and spelled-out "wash cotton symbol" / "wash cotton", with Jump buttons (read-only)',
    ['Unicode Wash Cotton Symbol Check', 'Spelled Wash Cotton Symbol Check', 'WashCotton Check'], runAuditWashcotton157),
  cmd('insert-move-up-symbol', 'Insert Move Up Symbol',
    'Insert \\MoveUp at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['MoveUp Insert', 'Move Up Symbol Insert', 'MoveUp Insert'], runInsertMoveup157),
  cmd('cycle-move-up-symbol-at-caret', 'Cycle Move Up Symbol at Caret',
    'Cycle the move up symbol at the caret between \\MoveUp and \\MoveDown (adds \\usepackage{amssymb} when needed)',
    ['MoveUp MoveDown Cycle', 'Move Up Symbol Cycle', 'MoveUp Cycle'], runCycleMoveup157),
  cmd('audit-move-up-symbol-notation', 'Audit Move Up Symbol Notation',
    'Check math for pasted Unicode ▲, and spelled-out "move up symbol" / "move up", with Jump buttons (read-only)',
    ['Unicode Move Up Symbol Check', 'Spelled Move Up Symbol Check', 'MoveUp Check'], runAuditMoveup157),
]);

export const methods = {};
