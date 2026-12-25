// Power-user UI/UX wave 183 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. pointer symbol notation ergonomics (src/ui/pointer183.js)
// 2. long s symbol notation ergonomics (src/ui/longs183.js)
// 3. wasy euro symbol notation ergonomics (src/ui/wasyeuro183.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertPointer183Edits, cyclePointer183Edits, openPointer183Audit } from '../ui/pointer183.js';
import { insertLongs183Edits, cycleLongs183Edits, openLongs183Audit } from '../ui/longs183.js';
import { insertWasyeuro183Edits, cycleWasyeuro183Edits, openWasyeuro183Audit } from '../ui/wasyeuro183.js';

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
















// ---- 1. Pointer Symbol --------------------

function runInsertPointer183(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertPointer183Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-pointer-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\pointer' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCyclePointer183(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cyclePointer183Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a pointer symbol such as \\pointer or \\PointingHand.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-pointer-symbol-at-caret', res.pos)) return false;
  toast(app, 'Pointer Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditPointer183(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openPointer183Audit(app, ctx.f);
}


// ---- 2. Long S Symbol --------------------

function runInsertLongs183(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertLongs183Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-long-s-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\longs' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleLongs183(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleLongs183Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a long s symbol such as \\longs or \\roundz.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-long-s-symbol-at-caret', res.pos)) return false;
  toast(app, 'Long S Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditLongs183(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openLongs183Audit(app, ctx.f);
}


// ---- 3. Wasy Euro Symbol --------------------

function runInsertWasyeuro183(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertWasyeuro183Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-wasy-euro-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\wasyeuro' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleWasyeuro183(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleWasyeuro183Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on an wasy euro symbol such as \\wasyeuro or \\euro.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-wasy-euro-symbol-at-caret', res.pos)) return false;
  toast(app, 'Wasy Euro Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditWasyeuro183(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openWasyeuro183Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-pointer-symbol', 'Insert Pointer Symbol',
    'Insert \\pointer at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['pointer Insert', 'Pointer Symbol Insert', 'pointer Insert'], runInsertPointer183),
  cmd('cycle-pointer-symbol-at-caret', 'Cycle Pointer Symbol at Caret',
    'Cycle the pointer symbol at the caret between \\pointer and \\PointingHand (adds \\usepackage{amssymb} when needed)',
    ['pointer PointingHand Cycle', 'Pointer Symbol Cycle', 'pointer Cycle'], runCyclePointer183),
  cmd('audit-pointer-symbol-notation', 'Audit Pointer Symbol Notation',
    'Check math for pasted Unicode ☛, and spelled-out "pointer symbol" / "pointer", with Jump buttons (read-only)',
    ['Unicode Pointer Symbol Check', 'Spelled Pointer Symbol Check', 'pointer Check'], runAuditPointer183),
  cmd('insert-long-s-symbol', 'Insert Long S Symbol',
    'Insert \\longs at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['longs Insert', 'Long S Symbol Insert', 'longs Insert'], runInsertLongs183),
  cmd('cycle-long-s-symbol-at-caret', 'Cycle Long S Symbol at Caret',
    'Cycle the long s symbol at the caret between \\longs and \\roundz (adds \\usepackage{amssymb} when needed)',
    ['longs roundz Cycle', 'Long S Symbol Cycle', 'longs Cycle'], runCycleLongs183),
  cmd('audit-long-s-symbol-notation', 'Audit Long S Symbol Notation',
    'Check math for pasted Unicode ſ, and spelled-out "long s symbol" / "long s", with Jump buttons (read-only)',
    ['Unicode Long S Symbol Check', 'Spelled Long S Symbol Check', 'longs Check'], runAuditLongs183),
  cmd('insert-wasy-euro-symbol', 'Insert Wasy Euro Symbol',
    'Insert \\wasyeuro at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['wasyeuro Insert', 'Wasy Euro Symbol Insert', 'wasyeuro Insert'], runInsertWasyeuro183),
  cmd('cycle-wasy-euro-symbol-at-caret', 'Cycle Wasy Euro Symbol at Caret',
    'Cycle the wasy euro symbol at the caret between \\wasyeuro and \\euro (adds \\usepackage{amssymb} when needed)',
    ['wasyeuro euro Cycle', 'Wasy Euro Symbol Cycle', 'wasyeuro Cycle'], runCycleWasyeuro183),
  cmd('audit-wasy-euro-symbol-notation', 'Audit Wasy Euro Symbol Notation',
    'Check math for pasted Unicode €, and spelled-out "wasy euro symbol" / "wasy euro", with Jump buttons (read-only)',
    ['Unicode Wasy Euro Symbol Check', 'Spelled Wasy Euro Symbol Check', 'wasyeuro Check'], runAuditWasyeuro183),
]);

export const methods = {};
