// Power-user UI/UX wave 193 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. marvosym not congruent symbol notation ergonomics (src/ui/notcongruent193.js)
// 2. marvosym larger or equal symbol notation ergonomics (src/ui/largerorequal193.js)
// 3. marvosym less or equal symbol notation ergonomics (src/ui/lessorequal193.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertNotcongruent193Edits, cycleNotcongruent193Edits, openNotcongruent193Audit } from '../ui/notcongruent193.js';
import { insertLargerorequal193Edits, cycleLargerorequal193Edits, openLargerorequal193Audit } from '../ui/largerorequal193.js';
import { insertLessorequal193Edits, cycleLessorequal193Edits, openLessorequal193Audit } from '../ui/lessorequal193.js';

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
















// ---- 1. Marvosym Not Congruent Symbol --------------------

function runInsertNotcongruent193(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertNotcongruent193Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-marvosym-not-congruent-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\NotCongruent' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleNotcongruent193(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleNotcongruent193Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a marvosym not congruent symbol such as \\NotCongruent or \\ncong.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-marvosym-not-congruent-symbol-at-caret', res.pos)) return false;
  toast(app, 'Marvosym Not Congruent Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditNotcongruent193(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openNotcongruent193Audit(app, ctx.f);
}


// ---- 2. Marvosym Larger Or Equal Symbol --------------------

function runInsertLargerorequal193(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertLargerorequal193Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-marvosym-larger-or-equal-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\LargerOrEqual' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleLargerorequal193(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleLargerorequal193Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a marvosym larger or equal symbol such as \\LargerOrEqual or \\geq.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-marvosym-larger-or-equal-symbol-at-caret', res.pos)) return false;
  toast(app, 'Marvosym Larger Or Equal Symbol: ' + res.from + ' ≥ ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditLargerorequal193(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openLargerorequal193Audit(app, ctx.f);
}


// ---- 3. Marvosym Less Or Equal Symbol --------------------

function runInsertLessorequal193(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertLessorequal193Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-marvosym-less-or-equal-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\LessOrEqual' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleLessorequal193(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleLessorequal193Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a marvosym less or equal symbol such as \\LessOrEqual or \\leq.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-marvosym-less-or-equal-symbol-at-caret', res.pos)) return false;
  toast(app, 'Marvosym Less Or Equal Symbol: ' + res.from + ' ≤ ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditLessorequal193(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openLessorequal193Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-marvosym-not-congruent-symbol', 'Insert Marvosym Not Congruent Symbol',
    'Insert \\NotCongruent at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['NotCongruent Insert', 'Marvosym Not Congruent Symbol Insert', 'NotCongruent Insert'], runInsertNotcongruent193),
  cmd('cycle-marvosym-not-congruent-symbol-at-caret', 'Cycle Marvosym Not Congruent Symbol at Caret',
    'Cycle the marvosym not congruent symbol at the caret between \\NotCongruent and \\ncong (adds \\usepackage{amssymb} when needed)',
    ['NotCongruent ncong Cycle', 'Marvosym Not Congruent Symbol Cycle', 'NotCongruent Cycle'], runCycleNotcongruent193),
  cmd('audit-marvosym-not-congruent-symbol-notation', 'Audit Marvosym Not Congruent Symbol Notation',
    'Check math for pasted Unicode ≇, and spelled-out "marvosym not congruent symbol" / "marvosym not congruent", with Jump buttons (read-only)',
    ['Unicode Marvosym Not Congruent Symbol Check', 'Spelled Marvosym Not Congruent Symbol Check', 'NotCongruent Check'], runAuditNotcongruent193),
  cmd('insert-marvosym-larger-or-equal-symbol', 'Insert Marvosym Larger Or Equal Symbol',
    'Insert \\LargerOrEqual at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['LargerOrEqual Insert', 'Marvosym Larger Or Equal Symbol Insert', 'LargerOrEqual Insert'], runInsertLargerorequal193),
  cmd('cycle-marvosym-larger-or-equal-symbol-at-caret', 'Cycle Marvosym Larger Or Equal Symbol at Caret',
    'Cycle the marvosym larger or equal symbol at the caret between \\LargerOrEqual and \\geq (adds \\usepackage{amssymb} when needed)',
    ['LargerOrEqual geq Cycle', 'Marvosym Larger Or Equal Symbol Cycle', 'LargerOrEqual Cycle'], runCycleLargerorequal193),
  cmd('audit-marvosym-larger-or-equal-symbol-notation', 'Audit Marvosym Larger Or Equal Symbol Notation',
    'Check math for pasted Unicode ≥, and spelled-out "marvosym larger or equal symbol" / "marvosym larger or equal", with Jump buttons (read-only)',
    ['Unicode Marvosym Larger Or Equal Symbol Check', 'Spelled Marvosym Larger Or Equal Symbol Check', 'LargerOrEqual Check'], runAuditLargerorequal193),
  cmd('insert-marvosym-less-or-equal-symbol', 'Insert Marvosym Less Or Equal Symbol',
    'Insert \\LessOrEqual at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['LessOrEqual Insert', 'Marvosym Less Or Equal Symbol Insert', 'LessOrEqual Insert'], runInsertLessorequal193),
  cmd('cycle-marvosym-less-or-equal-symbol-at-caret', 'Cycle Marvosym Less Or Equal Symbol at Caret',
    'Cycle the marvosym less or equal symbol at the caret between \\LessOrEqual and \\leq (adds \\usepackage{amssymb} when needed)',
    ['LessOrEqual leq Cycle', 'Marvosym Less Or Equal Symbol Cycle', 'LessOrEqual Cycle'], runCycleLessorequal193),
  cmd('audit-marvosym-less-or-equal-symbol-notation', 'Audit Marvosym Less Or Equal Symbol Notation',
    'Check math for pasted Unicode ≤, and spelled-out "marvosym less or equal symbol" / "marvosym less or equal", with Jump buttons (read-only)',
    ['Unicode Marvosym Less Or Equal Symbol Check', 'Spelled Marvosym Less Or Equal Symbol Check', 'LessOrEqual Check'], runAuditLessorequal193),
]);

export const methods = {};
