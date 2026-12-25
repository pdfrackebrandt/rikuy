// Power-user UI/UX wave 164 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. square pipe symbol notation ergonomics (src/ui/squarepipe164.js)
// 2. rectangle pipe symbol notation ergonomics (src/ui/rectpipe164.js)
// 3. circle pipe symbol notation ergonomics (src/ui/circpipe164.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertSquarepipe164Edits, cycleSquarepipe164Edits, openSquarepipe164Audit } from '../ui/squarepipe164.js';
import { insertRectpipe164Edits, cycleRectpipe164Edits, openRectpipe164Audit } from '../ui/rectpipe164.js';
import { insertCircpipe164Edits, cycleCircpipe164Edits, openCircpipe164Audit } from '../ui/circpipe164.js';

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
















// ---- 1. Square Pipe Symbol --------------------

function runInsertSquarepipe164(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertSquarepipe164Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-square-pipe-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\SquarePipe' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleSquarepipe164(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleSquarepipe164Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a square pipe symbol such as \\SquarePipe or \\Squarepipe.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-square-pipe-symbol-at-caret', res.pos)) return false;
  toast(app, 'Square Pipe Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditSquarepipe164(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openSquarepipe164Audit(app, ctx.f);
}


// ---- 2. Rectangle Pipe Symbol --------------------

function runInsertRectpipe164(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertRectpipe164Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-rectangle-pipe-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\RectPipe' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleRectpipe164(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleRectpipe164Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a rectangle pipe symbol such as \\RectPipe or \\Rectpipe.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-rectangle-pipe-symbol-at-caret', res.pos)) return false;
  toast(app, 'Rectangle Pipe Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditRectpipe164(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openRectpipe164Audit(app, ctx.f);
}


// ---- 3. Circle Pipe Symbol --------------------

function runInsertCircpipe164(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertCircpipe164Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-circle-pipe-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\CircPipe' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleCircpipe164(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleCircpipe164Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a circle pipe symbol such as \\CircPipe or \\Circpipe.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-circle-pipe-symbol-at-caret', res.pos)) return false;
  toast(app, 'Circle Pipe Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditCircpipe164(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openCircpipe164Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-square-pipe-symbol', 'Insert Square Pipe Symbol',
    'Insert \\SquarePipe at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['SquarePipe Insert', 'Square Pipe Symbol Insert', 'SquarePipe Insert'], runInsertSquarepipe164),
  cmd('cycle-square-pipe-symbol-at-caret', 'Cycle Square Pipe Symbol at Caret',
    'Cycle the square pipe symbol at the caret between \\SquarePipe and \\Squarepipe (adds \\usepackage{amssymb} when needed)',
    ['SquarePipe Squarepipe Cycle', 'Square Pipe Symbol Cycle', 'SquarePipe Cycle'], runCycleSquarepipe164),
  cmd('audit-square-pipe-symbol-notation', 'Audit Square Pipe Symbol Notation',
    'Check math for pasted Unicode ▯, and spelled-out "square pipe symbol" / "square pipe", with Jump buttons (read-only)',
    ['Unicode Square Pipe Symbol Check', 'Spelled Square Pipe Symbol Check', 'SquarePipe Check'], runAuditSquarepipe164),
  cmd('insert-rectangle-pipe-symbol', 'Insert Rectangle Pipe Symbol',
    'Insert \\RectPipe at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['RectPipe Insert', 'Rectangle Pipe Symbol Insert', 'RectPipe Insert'], runInsertRectpipe164),
  cmd('cycle-rectangle-pipe-symbol-at-caret', 'Cycle Rectangle Pipe Symbol at Caret',
    'Cycle the rectangle pipe symbol at the caret between \\RectPipe and \\Rectpipe (adds \\usepackage{amssymb} when needed)',
    ['RectPipe Rectpipe Cycle', 'Rectangle Pipe Symbol Cycle', 'RectPipe Cycle'], runCycleRectpipe164),
  cmd('audit-rectangle-pipe-symbol-notation', 'Audit Rectangle Pipe Symbol Notation',
    'Check math for pasted Unicode ▯, and spelled-out "rectangle pipe symbol" / "rectangle pipe", with Jump buttons (read-only)',
    ['Unicode Rectangle Pipe Symbol Check', 'Spelled Rectangle Pipe Symbol Check', 'RectPipe Check'], runAuditRectpipe164),
  cmd('insert-circle-pipe-symbol', 'Insert Circle Pipe Symbol',
    'Insert \\CircPipe at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['CircPipe Insert', 'Circle Pipe Symbol Insert', 'CircPipe Insert'], runInsertCircpipe164),
  cmd('cycle-circle-pipe-symbol-at-caret', 'Cycle Circle Pipe Symbol at Caret',
    'Cycle the circle pipe symbol at the caret between \\CircPipe and \\Circpipe (adds \\usepackage{amssymb} when needed)',
    ['CircPipe Circpipe Cycle', 'Circle Pipe Symbol Cycle', 'CircPipe Cycle'], runCycleCircpipe164),
  cmd('audit-circle-pipe-symbol-notation', 'Audit Circle Pipe Symbol Notation',
    'Check math for pasted Unicode ◎, and spelled-out "circle pipe symbol" / "circle pipe", with Jump buttons (read-only)',
    ['Unicode Circle Pipe Symbol Check', 'Spelled Circle Pipe Symbol Check', 'CircPipe Check'], runAuditCircpipe164),
]);

export const methods = {};
