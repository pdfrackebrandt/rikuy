// Power-user UI/UX wave 287 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. varo backslash symbol notation ergonomics (src/ui/varobslash287.js)
// 2. varo less than symbol notation ergonomics (src/ui/varolessthan287.js)
// 3. varo greater than symbol notation ergonomics (src/ui/varogreaterthan287.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertvarobslash287Edits, cyclevarobslash287Edits, openvarobslash287Audit } from '../ui/varobslash287.js';
import { insertvarolessthan287Edits, cyclevarolessthan287Edits, openvarolessthan287Audit } from '../ui/varolessthan287.js';
import { insertVarogreaterthan287Edits, cycleVarogreaterthan287Edits, openVarogreaterthan287Audit } from '../ui/varogreaterthan287.js';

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
















// ---- 1. Varo Backslash Symbol --------------------

function runInsertvarobslash287(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertvarobslash287Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-varo-backslash-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\varobslash' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCyclevarobslash287(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cyclevarobslash287Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a varo backslash symbol such as \\varobslash or \\varoslash.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-varo-backslash-symbol-at-caret', res.pos)) return false;
  toast(app, 'Varo Backslash Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditvarobslash287(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openvarobslash287Audit(app, ctx.f);
}


// ---- 2. Varo Less Than Symbol --------------------

function runInsertvarolessthan287(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertvarolessthan287Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-varo-less-than-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\varolessthan' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCyclevarolessthan287(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cyclevarolessthan287Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a varo less than symbol such as \\varolessthan or \\varogreaterthan.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-varo-less-than-symbol-at-caret', res.pos)) return false;
  toast(app, 'Varo Less Than Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditvarolessthan287(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openvarolessthan287Audit(app, ctx.f);
}


// ---- 3. Varo Greater Than Symbol --------------------

function runInsertVarogreaterthan287(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertVarogreaterthan287Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-varo-greater-than-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\varogreaterthan' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleVarogreaterthan287(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleVarogreaterthan287Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a varo greater than symbol such as \\varogreaterthan or \\varolessthan.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-varo-greater-than-symbol-at-caret', res.pos)) return false;
  toast(app, 'Varo Greater Than Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditVarogreaterthan287(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openVarogreaterthan287Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-varo-backslash-symbol', 'Insert Varo Backslash Symbol',
    'Insert \\varobslash at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['varobslash Insert', 'Varo Backslash Symbol Insert', 'varobslash Insert'], runInsertvarobslash287),
  cmd('cycle-varo-backslash-symbol-at-caret', 'Cycle Varo Backslash Symbol at Caret',
    'Cycle the varo backslash symbol at the caret between \\varobslash and \\varoslash (adds \\usepackage{amssymb} when needed)',
    ['varobslash varoslash Cycle', 'Varo Backslash Symbol Cycle', 'varobslash Cycle'], runCyclevarobslash287),
  cmd('audit-varo-backslash-symbol-notation', 'Audit Varo Backslash Symbol Notation',
    'Check math for pasted Unicode ⦸, and spelled-out "varo backslash symbol" / "varo backslash", with Jump buttons (read-only)',
    ['Unicode Varo Backslash Symbol Check', 'Spelled Varo Backslash Symbol Check', 'varobslash Check'], runAuditvarobslash287),
  cmd('insert-varo-less-than-symbol', 'Insert Varo Less Than Symbol',
    'Insert \\varolessthan at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['varolessthan Insert', 'Varo Less Than Symbol Insert', 'varolessthan Insert'], runInsertvarolessthan287),
  cmd('cycle-varo-less-than-symbol-at-caret', 'Cycle Varo Less Than Symbol at Caret',
    'Cycle the varo less than symbol at the caret between \\varolessthan and \\varogreaterthan (adds \\usepackage{amssymb} when needed)',
    ['varolessthan varogreaterthan Cycle', 'Varo Less Than Symbol Cycle', 'varolessthan Cycle'], runCyclevarolessthan287),
  cmd('audit-varo-less-than-symbol-notation', 'Audit Varo Less Than Symbol Notation',
    'Check math for pasted Unicode ⧀, and spelled-out "varo less than symbol" / "varo less than", with Jump buttons (read-only)',
    ['Unicode Varo Less Than Symbol Check', 'Spelled Varo Less Than Symbol Check', 'varolessthan Check'], runAuditvarolessthan287),
  cmd('insert-varo-greater-than-symbol', 'Insert Varo Greater Than Symbol',
    'Insert \\varogreaterthan at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['varogreaterthan Insert', 'Varo Greater Than Symbol Insert', 'varogreaterthan Insert'], runInsertVarogreaterthan287),
  cmd('cycle-varo-greater-than-symbol-at-caret', 'Cycle Varo Greater Than Symbol at Caret',
    'Cycle the varo greater than symbol at the caret between \\varogreaterthan and \\varolessthan (adds \\usepackage{amssymb} when needed)',
    ['varogreaterthan varolessthan Cycle', 'Varo Greater Than Symbol Cycle', 'varogreaterthan Cycle'], runCycleVarogreaterthan287),
  cmd('audit-varo-greater-than-symbol-notation', 'Audit Varo Greater Than Symbol Notation',
    'Check math for pasted Unicode ⧁, and spelled-out "varo greater than symbol" / "varo greater than", with Jump buttons (read-only)',
    ['Unicode Varo Greater Than Symbol Check', 'Spelled Varo Greater Than Symbol Check', 'varogreaterthan Check'], runAuditVarogreaterthan287),
]);

export const methods = {};
