// Power-user UI/UX wave 222 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. manfnt triangle up symbol notation ergonomics (src/ui/mantriangleup222.js)
// 2. manfnt triangle right symbol notation ergonomics (src/ui/mantriangleright222.js)
// 3. manfnt triangle down symbol notation ergonomics (src/ui/mantriangledown222.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertMantriangleup222Edits, cycleMantriangleup222Edits, openMantriangleup222Audit } from '../ui/mantriangleup222.js';
import { insertMantriangleright222Edits, cycleMantriangleright222Edits, openMantriangleright222Audit } from '../ui/mantriangleright222.js';
import { insertMantriangledown222Edits, cycleMantriangledown222Edits, openMantriangledown222Audit } from '../ui/mantriangledown222.js';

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
















// ---- 1. Manfnt Triangle Up Symbol --------------------

function runInsertMantriangleup222(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertMantriangleup222Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-manfnt-triangle-up-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\mantriangleup' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleMantriangleup222(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleMantriangleup222Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a manfnt triangle up symbol such as \\mantriangleup or \\blacktriangle.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-manfnt-triangle-up-symbol-at-caret', res.pos)) return false;
  toast(app, 'Manfnt Triangle Up Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditMantriangleup222(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openMantriangleup222Audit(app, ctx.f);
}


// ---- 2. Manfnt Triangle Right Symbol --------------------

function runInsertMantriangleright222(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertMantriangleright222Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-manfnt-triangle-right-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\mantriangleright' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleMantriangleright222(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleMantriangleright222Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a manfnt triangle right symbol such as \\mantriangleright or \\blacktriangleright.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-manfnt-triangle-right-symbol-at-caret', res.pos)) return false;
  toast(app, 'Manfnt Triangle Right Symbol: ' + res.from + ' ▶ ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditMantriangleright222(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openMantriangleright222Audit(app, ctx.f);
}


// ---- 3. Manfnt Triangle Down Symbol --------------------

function runInsertMantriangledown222(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertMantriangledown222Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-manfnt-triangle-down-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\mantriangledown' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleMantriangledown222(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleMantriangledown222Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a manfnt triangle down symbol such as \\mantriangledown or \\blacktriangledown.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-manfnt-triangle-down-symbol-at-caret', res.pos)) return false;
  toast(app, 'Manfnt Triangle Down Symbol: ' + res.from + ' ▼ ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditMantriangledown222(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openMantriangledown222Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-manfnt-triangle-up-symbol', 'Insert Manfnt Triangle Up Symbol',
    'Insert \\mantriangleup at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['mantriangleup Insert', 'Manfnt Triangle Up Symbol Insert', 'mantriangleup Insert'], runInsertMantriangleup222),
  cmd('cycle-manfnt-triangle-up-symbol-at-caret', 'Cycle Manfnt Triangle Up Symbol at Caret',
    'Cycle the manfnt triangle up symbol at the caret between \\mantriangleup and \\blacktriangle (adds \\usepackage{amssymb} when needed)',
    ['mantriangleup blacktriangle Cycle', 'Manfnt Triangle Up Symbol Cycle', 'mantriangleup Cycle'], runCycleMantriangleup222),
  cmd('audit-manfnt-triangle-up-symbol-notation', 'Audit Manfnt Triangle Up Symbol Notation',
    'Check math for pasted Unicode ▲, and spelled-out "manfnt triangle up symbol" / "manfnt triangle up", with Jump buttons (read-only)',
    ['Unicode Manfnt Triangle Up Symbol Check', 'Spelled Manfnt Triangle Up Symbol Check', 'mantriangleup Check'], runAuditMantriangleup222),
  cmd('insert-manfnt-triangle-right-symbol', 'Insert Manfnt Triangle Right Symbol',
    'Insert \\mantriangleright at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['mantriangleright Insert', 'Manfnt Triangle Right Symbol Insert', 'mantriangleright Insert'], runInsertMantriangleright222),
  cmd('cycle-manfnt-triangle-right-symbol-at-caret', 'Cycle Manfnt Triangle Right Symbol at Caret',
    'Cycle the manfnt triangle right symbol at the caret between \\mantriangleright and \\blacktriangleright (adds \\usepackage{amssymb} when needed)',
    ['mantriangleright blacktriangleright Cycle', 'Manfnt Triangle Right Symbol Cycle', 'mantriangleright Cycle'], runCycleMantriangleright222),
  cmd('audit-manfnt-triangle-right-symbol-notation', 'Audit Manfnt Triangle Right Symbol Notation',
    'Check math for pasted Unicode ▶, and spelled-out "manfnt triangle right symbol" / "manfnt triangle right", with Jump buttons (read-only)',
    ['Unicode Manfnt Triangle Right Symbol Check', 'Spelled Manfnt Triangle Right Symbol Check', 'mantriangleright Check'], runAuditMantriangleright222),
  cmd('insert-manfnt-triangle-down-symbol', 'Insert Manfnt Triangle Down Symbol',
    'Insert \\mantriangledown at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['mantriangledown Insert', 'Manfnt Triangle Down Symbol Insert', 'mantriangledown Insert'], runInsertMantriangledown222),
  cmd('cycle-manfnt-triangle-down-symbol-at-caret', 'Cycle Manfnt Triangle Down Symbol at Caret',
    'Cycle the manfnt triangle down symbol at the caret between \\mantriangledown and \\blacktriangledown (adds \\usepackage{amssymb} when needed)',
    ['mantriangledown blacktriangledown Cycle', 'Manfnt Triangle Down Symbol Cycle', 'mantriangledown Cycle'], runCycleMantriangledown222),
  cmd('audit-manfnt-triangle-down-symbol-notation', 'Audit Manfnt Triangle Down Symbol Notation',
    'Check math for pasted Unicode ▼, and spelled-out "manfnt triangle down symbol" / "manfnt triangle down", with Jump buttons (read-only)',
    ['Unicode Manfnt Triangle Down Symbol Check', 'Spelled Manfnt Triangle Down Symbol Check', 'mantriangledown Check'], runAuditMantriangledown222),
]);

export const methods = {};
