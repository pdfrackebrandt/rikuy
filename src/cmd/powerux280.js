// Power-user UI/UX wave 280 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. big curly vee symbol notation ergonomics (src/ui/bigcurlyvee280.js)
// 2. big curly wedge symbol notation ergonomics (src/ui/bigcurlywedge280.js)
// 3. big parallel symbol notation ergonomics (src/ui/bigparallel280.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertbigcurlyvee280Edits, cyclebigcurlyvee280Edits, openbigcurlyvee280Audit } from '../ui/bigcurlyvee280.js';
import { insertbigcurlywedge280Edits, cyclebigcurlywedge280Edits, openbigcurlywedge280Audit } from '../ui/bigcurlywedge280.js';
import { insertBigparallel280Edits, cycleBigparallel280Edits, openBigparallel280Audit } from '../ui/bigparallel280.js';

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
















// ---- 1. Big Curly Vee Symbol --------------------

function runInsertbigcurlyvee280(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertbigcurlyvee280Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-big-curly-vee-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\bigcurlyvee' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCyclebigcurlyvee280(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cyclebigcurlyvee280Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a big curly vee symbol such as \\bigcurlyvee or \\bigcurlywedge.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-big-curly-vee-symbol-at-caret', res.pos)) return false;
  toast(app, 'Big Curly Vee Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditbigcurlyvee280(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openbigcurlyvee280Audit(app, ctx.f);
}


// ---- 2. Big Curly Wedge Symbol --------------------

function runInsertbigcurlywedge280(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertbigcurlywedge280Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-big-curly-wedge-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\bigcurlywedge' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCyclebigcurlywedge280(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cyclebigcurlywedge280Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a big curly wedge symbol such as \\bigcurlywedge or \\bigcurlyvee.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-big-curly-wedge-symbol-at-caret', res.pos)) return false;
  toast(app, 'Big Curly Wedge Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditbigcurlywedge280(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openbigcurlywedge280Audit(app, ctx.f);
}


// ---- 3. Big Parallel Symbol --------------------

function runInsertBigparallel280(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertBigparallel280Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-big-parallel-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\bigparallel' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleBigparallel280(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleBigparallel280Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a big parallel symbol such as \\bigparallel or \\parallel.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-big-parallel-symbol-at-caret', res.pos)) return false;
  toast(app, 'Big Parallel Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditBigparallel280(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openBigparallel280Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-big-curly-vee-symbol', 'Insert Big Curly Vee Symbol',
    'Insert \\bigcurlyvee at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['bigcurlyvee Insert', 'Big Curly Vee Symbol Insert', 'bigcurlyvee Insert'], runInsertbigcurlyvee280),
  cmd('cycle-big-curly-vee-symbol-at-caret', 'Cycle Big Curly Vee Symbol at Caret',
    'Cycle the big curly vee symbol at the caret between \\bigcurlyvee and \\bigcurlywedge (adds \\usepackage{amssymb} when needed)',
    ['bigcurlyvee bigcurlywedge Cycle', 'Big Curly Vee Symbol Cycle', 'bigcurlyvee Cycle'], runCyclebigcurlyvee280),
  cmd('audit-big-curly-vee-symbol-notation', 'Audit Big Curly Vee Symbol Notation',
    'Check math for pasted Unicode ⋁, and spelled-out "big curly vee symbol" / "big curly vee", with Jump buttons (read-only)',
    ['Unicode Big Curly Vee Symbol Check', 'Spelled Big Curly Vee Symbol Check', 'bigcurlyvee Check'], runAuditbigcurlyvee280),
  cmd('insert-big-curly-wedge-symbol', 'Insert Big Curly Wedge Symbol',
    'Insert \\bigcurlywedge at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['bigcurlywedge Insert', 'Big Curly Wedge Symbol Insert', 'bigcurlywedge Insert'], runInsertbigcurlywedge280),
  cmd('cycle-big-curly-wedge-symbol-at-caret', 'Cycle Big Curly Wedge Symbol at Caret',
    'Cycle the big curly wedge symbol at the caret between \\bigcurlywedge and \\bigcurlyvee (adds \\usepackage{amssymb} when needed)',
    ['bigcurlywedge bigcurlyvee Cycle', 'Big Curly Wedge Symbol Cycle', 'bigcurlywedge Cycle'], runCyclebigcurlywedge280),
  cmd('audit-big-curly-wedge-symbol-notation', 'Audit Big Curly Wedge Symbol Notation',
    'Check math for pasted Unicode ⋀, and spelled-out "big curly wedge symbol" / "big curly wedge", with Jump buttons (read-only)',
    ['Unicode Big Curly Wedge Symbol Check', 'Spelled Big Curly Wedge Symbol Check', 'bigcurlywedge Check'], runAuditbigcurlywedge280),
  cmd('insert-big-parallel-symbol', 'Insert Big Parallel Symbol',
    'Insert \\bigparallel at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['bigparallel Insert', 'Big Parallel Symbol Insert', 'bigparallel Insert'], runInsertBigparallel280),
  cmd('cycle-big-parallel-symbol-at-caret', 'Cycle Big Parallel Symbol at Caret',
    'Cycle the big parallel symbol at the caret between \\bigparallel and \\parallel (adds \\usepackage{amssymb} when needed)',
    ['bigparallel parallel Cycle', 'Big Parallel Symbol Cycle', 'bigparallel Cycle'], runCycleBigparallel280),
  cmd('audit-big-parallel-symbol-notation', 'Audit Big Parallel Symbol Notation',
    'Check math for pasted Unicode ∥, and spelled-out "big parallel symbol" / "big parallel", with Jump buttons (read-only)',
    ['Unicode Big Parallel Symbol Check', 'Spelled Big Parallel Symbol Check', 'bigparallel Check'], runAuditBigparallel280),
]);

export const methods = {};
