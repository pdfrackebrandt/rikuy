// Power-user UI/UX wave 100 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. Negated slanted less / greater relation notation ergonomics (src/ui/nleqslant100.js)
// 2. Double less / greater-or-equal relation notation ergonomics (src/ui/leqq100.js)
// 3. Double less / greater-not-equal relation notation ergonomics (src/ui/lneqq100.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertNleqslantEdits, cycleNleqslantEdits, openNleqslantAudit } from '../ui/nleqslant100.js';
import { insertLeqqEdits, cycleLeqqEdits, openLeqqAudit } from '../ui/leqq100.js';
import { insertLneqqEdits, cycleLneqqEdits, openLneqqAudit } from '../ui/lneqq100.js';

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


// ---- 1. Negated Slanted Less / Greater relations --------------------

function runInsertNleqslant(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertNleqslantEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-nleqslant-relation', null, res.sel)) return false;
  toast(app, 'Inserted \\nleqslant' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleNleqslant(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleNleqslantEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a negated slanted less / greater relation such as \\nleqslant or \\ngeqslant.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-nleqslant-relation-at-caret', res.pos)) return false;
  toast(app, 'Negated Slanted Less / Greater: ' + res.from + ' \u2192 ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditNleqslant(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openNleqslantAudit(app, ctx.f);
}

// ---- 2. Double Less / Greater-Or-Equal relations --------------------

function runInsertLeqq(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertLeqqEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-leqq-relation', null, res.sel)) return false;
  toast(app, 'Inserted \\leqq' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleLeqq(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleLeqqEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a double less / greater-or-equal relation such as \\leqq or \\geqq.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-leqq-relation-at-caret', res.pos)) return false;
  toast(app, 'Double Less / Greater-Or-Equal: ' + res.from + ' \u2192 ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditLeqq(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openLeqqAudit(app, ctx.f);
}

// ---- 3. Double Less / Greater-Not-Equal relations --------------------

function runInsertLneqq(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertLneqqEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-lneqq-relation', null, res.sel)) return false;
  toast(app, 'Inserted \\lneqq' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleLneqq(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleLneqqEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a double less / greater-not-equal relation such as \\lneqq or \\gneqq.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-lneqq-relation-at-caret', res.pos)) return false;
  toast(app, 'Double Less / Greater-Not-Equal: ' + res.from + ' \u2192 ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditLneqq(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openLneqqAudit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-nleqslant-relation', 'Insert Negated Slanted Less-Or-Equal Relation',
    'Insert \\nleqslant at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Negated Slanted Less Relation Insert', 'Nleqslant Insert', 'Not Less Slanted Equal Insert'], runInsertNleqslant),
  cmd('cycle-nleqslant-relation-at-caret', 'Cycle Negated Slanted Less / Greater Relation at Caret',
    'Cycle the negated slanted less / greater relation at the caret through \\nleqslant and \\ngeqslant (adds \\usepackage{amssymb} when needed)',
    ['Negated Slanted Less Relation Cycle', 'Nleqslant Ngeqslant Cycle', 'Ngeqslant Cycle'], runCycleNleqslant),
  cmd('audit-nleqslant-relation-notation', 'Audit Negated Slanted Less / Greater Relation Notation',
    'Check math for pasted Unicode \u2a7d\u0338 \u2a7e\u0338, and spelled-out "nleqslant" / "ngeqslant", with Jump buttons (read-only)',
    ['Unicode Negated Slanted Less Check', 'Spelled Nleqslant Check', 'Ngeqslant Check'], runAuditNleqslant),
  cmd('insert-leqq-relation', 'Insert Double Less-Or-Equal Relation',
    'Insert \\leqq at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Double Less-Or-Equal Insert', 'Leqq Insert', 'Less Over Equal Insert'], runInsertLeqq),
  cmd('cycle-leqq-relation-at-caret', 'Cycle Double Less / Greater-Or-Equal Relation at Caret',
    'Cycle the double less / greater-or-equal relation at the caret through \\leqq and \\geqq (adds \\usepackage{amssymb} when needed)',
    ['Double Less-Or-Equal Cycle', 'Leqq Geqq Cycle', 'Geqq Cycle'], runCycleLeqq),
  cmd('audit-leqq-relation-notation', 'Audit Double Less / Greater-Or-Equal Relation Notation',
    'Check math for pasted Unicode \u2266 \u2267, and spelled-out "leqq" / "geqq", with Jump buttons (read-only)',
    ['Unicode Double Less-Or-Equal Check', 'Spelled Leqq Check', 'Geqq Notation Check'], runAuditLeqq),
  cmd('insert-lneqq-relation', 'Insert Double Less-But-Not-Equal Relation',
    'Insert \\lneqq at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Double Less-Not-Equal Insert', 'Lneqq Insert', 'Less Not Double Equal Insert'], runInsertLneqq),
  cmd('cycle-lneqq-relation-at-caret', 'Cycle Double Less / Greater-Not-Equal Relation at Caret',
    'Cycle the double less / greater-not-equal relation at the caret through \\lneqq and \\gneqq (adds \\usepackage{amssymb} when needed)',
    ['Double Less-Not-Equal Cycle', 'Lneqq Gneqq Cycle', 'Gneqq Cycle'], runCycleLneqq),
  cmd('audit-lneqq-relation-notation', 'Audit Double Less / Greater-Not-Equal Relation Notation',
    'Check math for pasted Unicode \u2268 \u2269, and spelled-out "lneqq" / "gneqq", with Jump buttons (read-only)',
    ['Unicode Double Less-Not-Equal Check', 'Spelled Lneqq Check', 'Gneqq Notation Check'], runAuditLneqq),
]);

export const methods = {};
