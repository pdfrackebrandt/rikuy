// Power-user UI/UX wave 162 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. circle steel symbol notation ergonomics (src/ui/circsteel162.js)
// 2. square steel symbol notation ergonomics (src/ui/squaresteel162.js)
// 3. flat steel symbol notation ergonomics (src/ui/flatsteel162.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertCircsteel162Edits, cycleCircsteel162Edits, openCircsteel162Audit } from '../ui/circsteel162.js';
import { insertSquaresteel162Edits, cycleSquaresteel162Edits, openSquaresteel162Audit } from '../ui/squaresteel162.js';
import { insertFlatsteel162Edits, cycleFlatsteel162Edits, openFlatsteel162Audit } from '../ui/flatsteel162.js';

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
















// ---- 1. Circle Steel Symbol --------------------

function runInsertCircsteel162(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertCircsteel162Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-circle-steel-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\CircSteel' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleCircsteel162(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleCircsteel162Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a circle steel symbol such as \\CircSteel or \\Circsteel.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-circle-steel-symbol-at-caret', res.pos)) return false;
  toast(app, 'Circle Steel Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditCircsteel162(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openCircsteel162Audit(app, ctx.f);
}


// ---- 2. Square Steel Symbol --------------------

function runInsertSquaresteel162(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertSquaresteel162Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-square-steel-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\SquareSteel' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleSquaresteel162(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleSquaresteel162Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a square steel symbol such as \\SquareSteel or \\Squaresteel.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-square-steel-symbol-at-caret', res.pos)) return false;
  toast(app, 'Square Steel Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditSquaresteel162(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openSquaresteel162Audit(app, ctx.f);
}


// ---- 3. Flat Steel Symbol --------------------

function runInsertFlatsteel162(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertFlatsteel162Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-flat-steel-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\FlatSteel' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleFlatsteel162(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleFlatsteel162Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a flat steel symbol such as \\FlatSteel or \\Flatsteel.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-flat-steel-symbol-at-caret', res.pos)) return false;
  toast(app, 'Flat Steel Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditFlatsteel162(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openFlatsteel162Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-circle-steel-symbol', 'Insert Circle Steel Symbol',
    'Insert \\CircSteel at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['CircSteel Insert', 'Circle Steel Symbol Insert', 'CircSteel Insert'], runInsertCircsteel162),
  cmd('cycle-circle-steel-symbol-at-caret', 'Cycle Circle Steel Symbol at Caret',
    'Cycle the circle steel symbol at the caret between \\CircSteel and \\Circsteel (adds \\usepackage{amssymb} when needed)',
    ['CircSteel Circsteel Cycle', 'Circle Steel Symbol Cycle', 'CircSteel Cycle'], runCycleCircsteel162),
  cmd('audit-circle-steel-symbol-notation', 'Audit Circle Steel Symbol Notation',
    'Check math for pasted Unicode ◯, and spelled-out "circle steel symbol" / "circle steel", with Jump buttons (read-only)',
    ['Unicode Circle Steel Symbol Check', 'Spelled Circle Steel Symbol Check', 'CircSteel Check'], runAuditCircsteel162),
  cmd('insert-square-steel-symbol', 'Insert Square Steel Symbol',
    'Insert \\SquareSteel at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['SquareSteel Insert', 'Square Steel Symbol Insert', 'SquareSteel Insert'], runInsertSquaresteel162),
  cmd('cycle-square-steel-symbol-at-caret', 'Cycle Square Steel Symbol at Caret',
    'Cycle the square steel symbol at the caret between \\SquareSteel and \\Squaresteel (adds \\usepackage{amssymb} when needed)',
    ['SquareSteel Squaresteel Cycle', 'Square Steel Symbol Cycle', 'SquareSteel Cycle'], runCycleSquaresteel162),
  cmd('audit-square-steel-symbol-notation', 'Audit Square Steel Symbol Notation',
    'Check math for pasted Unicode ◻, and spelled-out "square steel symbol" / "square steel", with Jump buttons (read-only)',
    ['Unicode Square Steel Symbol Check', 'Spelled Square Steel Symbol Check', 'SquareSteel Check'], runAuditSquaresteel162),
  cmd('insert-flat-steel-symbol', 'Insert Flat Steel Symbol',
    'Insert \\FlatSteel at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['FlatSteel Insert', 'Flat Steel Symbol Insert', 'FlatSteel Insert'], runInsertFlatsteel162),
  cmd('cycle-flat-steel-symbol-at-caret', 'Cycle Flat Steel Symbol at Caret',
    'Cycle the flat steel symbol at the caret between \\FlatSteel and \\Flatsteel (adds \\usepackage{amssymb} when needed)',
    ['FlatSteel Flatsteel Cycle', 'Flat Steel Symbol Cycle', 'FlatSteel Cycle'], runCycleFlatsteel162),
  cmd('audit-flat-steel-symbol-notation', 'Audit Flat Steel Symbol Notation',
    'Check math for pasted Unicode ▬, and spelled-out "flat steel symbol" / "flat steel", with Jump buttons (read-only)',
    ['Unicode Flat Steel Symbol Check', 'Spelled Flat Steel Symbol Check', 'FlatSteel Check'], runAuditFlatsteel162),
]);

export const methods = {};
