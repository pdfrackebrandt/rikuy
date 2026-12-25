// Power-user UI/UX wave 224 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. manfnt pen kidney symbol notation ergonomics (src/ui/manpenkidney224.js)
// 2. manfnt left handed pen kidney symbol notation ergonomics (src/ui/manlhpenkidney224.js)
// 3. manfnt bold kidney symbol notation ergonomics (src/ui/manboldkidney224.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertManpenkidney224Edits, cycleManpenkidney224Edits, openManpenkidney224Audit } from '../ui/manpenkidney224.js';
import { insertManlhpenkidney224Edits, cycleManlhpenkidney224Edits, openManlhpenkidney224Audit } from '../ui/manlhpenkidney224.js';
import { insertManboldkidney224Edits, cycleManboldkidney224Edits, openManboldkidney224Audit } from '../ui/manboldkidney224.js';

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
















// ---- 1. Manfnt Pen Kidney Symbol --------------------

function runInsertManpenkidney224(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertManpenkidney224Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-manfnt-pen-kidney-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\manpenkidney' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleManpenkidney224(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleManpenkidney224Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a manfnt pen kidney symbol such as \\manpenkidney or \\manlhpenkidney.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-manfnt-pen-kidney-symbol-at-caret', res.pos)) return false;
  toast(app, 'Manfnt Pen Kidney Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditManpenkidney224(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openManpenkidney224Audit(app, ctx.f);
}


// ---- 2. Manfnt Left Handed Pen Kidney Symbol --------------------

function runInsertManlhpenkidney224(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertManlhpenkidney224Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-manfnt-left-handed-pen-kidney-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\manlhpenkidney' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleManlhpenkidney224(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleManlhpenkidney224Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a manfnt left handed pen kidney symbol such as \\manlhpenkidney or \\manpenkidney.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-manfnt-left-handed-pen-kidney-symbol-at-caret', res.pos)) return false;
  toast(app, 'Manfnt Left Handed Pen Kidney Symbol: ' + res.from + ' ○ ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditManlhpenkidney224(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openManlhpenkidney224Audit(app, ctx.f);
}


// ---- 3. Manfnt Bold Kidney Symbol --------------------

function runInsertManboldkidney224(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertManboldkidney224Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-manfnt-bold-kidney-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\manboldkidney' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleManboldkidney224(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleManboldkidney224Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a manfnt bold kidney symbol such as \\manboldkidney or \\mankidney.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-manfnt-bold-kidney-symbol-at-caret', res.pos)) return false;
  toast(app, 'Manfnt Bold Kidney Symbol: ' + res.from + ' ◗ ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditManboldkidney224(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openManboldkidney224Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-manfnt-pen-kidney-symbol', 'Insert Manfnt Pen Kidney Symbol',
    'Insert \\manpenkidney at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['manpenkidney Insert', 'Manfnt Pen Kidney Symbol Insert', 'manpenkidney Insert'], runInsertManpenkidney224),
  cmd('cycle-manfnt-pen-kidney-symbol-at-caret', 'Cycle Manfnt Pen Kidney Symbol at Caret',
    'Cycle the manfnt pen kidney symbol at the caret between \\manpenkidney and \\manlhpenkidney (adds \\usepackage{amssymb} when needed)',
    ['manpenkidney manlhpenkidney Cycle', 'Manfnt Pen Kidney Symbol Cycle', 'manpenkidney Cycle'], runCycleManpenkidney224),
  cmd('audit-manfnt-pen-kidney-symbol-notation', 'Audit Manfnt Pen Kidney Symbol Notation',
    'Check math for pasted Unicode ○, and spelled-out "manfnt pen kidney symbol" / "manfnt pen kidney", with Jump buttons (read-only)',
    ['Unicode Manfnt Pen Kidney Symbol Check', 'Spelled Manfnt Pen Kidney Symbol Check', 'manpenkidney Check'], runAuditManpenkidney224),
  cmd('insert-manfnt-left-handed-pen-kidney-symbol', 'Insert Manfnt Left Handed Pen Kidney Symbol',
    'Insert \\manlhpenkidney at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['manlhpenkidney Insert', 'Manfnt Left Handed Pen Kidney Symbol Insert', 'manlhpenkidney Insert'], runInsertManlhpenkidney224),
  cmd('cycle-manfnt-left-handed-pen-kidney-symbol-at-caret', 'Cycle Manfnt Left Handed Pen Kidney Symbol at Caret',
    'Cycle the manfnt left handed pen kidney symbol at the caret between \\manlhpenkidney and \\manpenkidney (adds \\usepackage{amssymb} when needed)',
    ['manlhpenkidney manpenkidney Cycle', 'Manfnt Left Handed Pen Kidney Symbol Cycle', 'manlhpenkidney Cycle'], runCycleManlhpenkidney224),
  cmd('audit-manfnt-left-handed-pen-kidney-symbol-notation', 'Audit Manfnt Left Handed Pen Kidney Symbol Notation',
    'Check math for pasted Unicode ○, and spelled-out "manfnt left handed pen kidney symbol" / "manfnt left handed pen kidney", with Jump buttons (read-only)',
    ['Unicode Manfnt Left Handed Pen Kidney Symbol Check', 'Spelled Manfnt Left Handed Pen Kidney Symbol Check', 'manlhpenkidney Check'], runAuditManlhpenkidney224),
  cmd('insert-manfnt-bold-kidney-symbol', 'Insert Manfnt Bold Kidney Symbol',
    'Insert \\manboldkidney at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['manboldkidney Insert', 'Manfnt Bold Kidney Symbol Insert', 'manboldkidney Insert'], runInsertManboldkidney224),
  cmd('cycle-manfnt-bold-kidney-symbol-at-caret', 'Cycle Manfnt Bold Kidney Symbol at Caret',
    'Cycle the manfnt bold kidney symbol at the caret between \\manboldkidney and \\mankidney (adds \\usepackage{amssymb} when needed)',
    ['manboldkidney mankidney Cycle', 'Manfnt Bold Kidney Symbol Cycle', 'manboldkidney Cycle'], runCycleManboldkidney224),
  cmd('audit-manfnt-bold-kidney-symbol-notation', 'Audit Manfnt Bold Kidney Symbol Notation',
    'Check math for pasted Unicode ◗, and spelled-out "manfnt bold kidney symbol" / "manfnt bold kidney", with Jump buttons (read-only)',
    ['Unicode Manfnt Bold Kidney Symbol Check', 'Spelled Manfnt Bold Kidney Symbol Check', 'manboldkidney Check'], runAuditManboldkidney224),
]);

export const methods = {};
