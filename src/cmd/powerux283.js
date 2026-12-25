// Power-user UI/UX wave 283 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. box empty symbol notation ergonomics (src/ui/boxempty283.js)
// 2. box backslash symbol notation ergonomics (src/ui/boxbslash283.js)
// 3. box box symbol notation ergonomics (src/ui/boxbox283.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertboxempty283Edits, cycleboxempty283Edits, openboxempty283Audit } from '../ui/boxempty283.js';
import { insertboxbslash283Edits, cycleboxbslash283Edits, openboxbslash283Audit } from '../ui/boxbslash283.js';
import { insertBoxbox283Edits, cycleBoxbox283Edits, openBoxbox283Audit } from '../ui/boxbox283.js';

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
















// ---- 1. Box Empty Symbol --------------------

function runInsertboxempty283(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertboxempty283Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-box-empty-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\boxempty' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleboxempty283(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleboxempty283Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a box empty symbol such as \\boxempty or \\boxslash.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-box-empty-symbol-at-caret', res.pos)) return false;
  toast(app, 'Box Empty Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditboxempty283(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openboxempty283Audit(app, ctx.f);
}


// ---- 2. Box Backslash Symbol --------------------

function runInsertboxbslash283(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertboxbslash283Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-box-backslash-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\boxbslash' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleboxbslash283(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleboxbslash283Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a box backslash symbol such as \\boxbslash or \\boxslash.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-box-backslash-symbol-at-caret', res.pos)) return false;
  toast(app, 'Box Backslash Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditboxbslash283(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openboxbslash283Audit(app, ctx.f);
}


// ---- 3. Box Box Symbol --------------------

function runInsertBoxbox283(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertBoxbox283Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-box-box-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\boxbox' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleBoxbox283(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleBoxbox283Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a box box symbol such as \\boxbox or \\boxempty.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-box-box-symbol-at-caret', res.pos)) return false;
  toast(app, 'Box Box Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditBoxbox283(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openBoxbox283Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-box-empty-symbol', 'Insert Box Empty Symbol',
    'Insert \\boxempty at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['boxempty Insert', 'Box Empty Symbol Insert', 'boxempty Insert'], runInsertboxempty283),
  cmd('cycle-box-empty-symbol-at-caret', 'Cycle Box Empty Symbol at Caret',
    'Cycle the box empty symbol at the caret between \\boxempty and \\boxslash (adds \\usepackage{amssymb} when needed)',
    ['boxempty boxslash Cycle', 'Box Empty Symbol Cycle', 'boxempty Cycle'], runCycleboxempty283),
  cmd('audit-box-empty-symbol-notation', 'Audit Box Empty Symbol Notation',
    'Check math for pasted Unicode □, and spelled-out "box empty symbol" / "box empty", with Jump buttons (read-only)',
    ['Unicode Box Empty Symbol Check', 'Spelled Box Empty Symbol Check', 'boxempty Check'], runAuditboxempty283),
  cmd('insert-box-backslash-symbol', 'Insert Box Backslash Symbol',
    'Insert \\boxbslash at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['boxbslash Insert', 'Box Backslash Symbol Insert', 'boxbslash Insert'], runInsertboxbslash283),
  cmd('cycle-box-backslash-symbol-at-caret', 'Cycle Box Backslash Symbol at Caret',
    'Cycle the box backslash symbol at the caret between \\boxbslash and \\boxslash (adds \\usepackage{amssymb} when needed)',
    ['boxbslash boxslash Cycle', 'Box Backslash Symbol Cycle', 'boxbslash Cycle'], runCycleboxbslash283),
  cmd('audit-box-backslash-symbol-notation', 'Audit Box Backslash Symbol Notation',
    'Check math for pasted Unicode ⧅, and spelled-out "box backslash symbol" / "box backslash", with Jump buttons (read-only)',
    ['Unicode Box Backslash Symbol Check', 'Spelled Box Backslash Symbol Check', 'boxbslash Check'], runAuditboxbslash283),
  cmd('insert-box-box-symbol', 'Insert Box Box Symbol',
    'Insert \\boxbox at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['boxbox Insert', 'Box Box Symbol Insert', 'boxbox Insert'], runInsertBoxbox283),
  cmd('cycle-box-box-symbol-at-caret', 'Cycle Box Box Symbol at Caret',
    'Cycle the box box symbol at the caret between \\boxbox and \\boxempty (adds \\usepackage{amssymb} when needed)',
    ['boxbox boxempty Cycle', 'Box Box Symbol Cycle', 'boxbox Cycle'], runCycleBoxbox283),
  cmd('audit-box-box-symbol-notation', 'Audit Box Box Symbol Notation',
    'Check math for pasted Unicode ⧈, and spelled-out "box box symbol" / "box box", with Jump buttons (read-only)',
    ['Unicode Box Box Symbol Check', 'Spelled Box Box Symbol Check', 'boxbox Check'], runAuditBoxbox283),
]);

export const methods = {};
