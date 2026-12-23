// Power-user UI/UX wave 92 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. Parallel vertical arrow notation ergonomics (src/ui/pararrows92.js)
// 2. Square subset relation notation ergonomics (src/ui/sqsubset92.js)
// 3. Barred logical operator notation ergonomics (src/ui/barredlogic92.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertParUpArrowsEdits, cycleParArrowsEdits, openParArrowsAudit } from '../ui/pararrows92.js';
import { insertSqsubseteqEdits, cycleSqSubsetEdits, openSqSubsetAudit } from '../ui/sqsubset92.js';
import { insertBarwedgeEdits, cycleBarredLogicEdits, openBarredLogicAudit } from '../ui/barredlogic92.js';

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



// ---- 1. Parallel vertical arrows ------------------------------------------------------------

function runInsertParUpArrows(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertParUpArrowsEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-parallel-up-arrows', null, res.sel)) return false;
  toast(app, 'Inserted \\upuparrows' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleParArrows(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleParArrowsEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a parallel vertical arrow such as \\upuparrows or \\downdownarrows.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-parallel-vertical-arrow-at-caret', res.pos)) return false;
  toast(app, 'Parallel vertical arrow: ' + res.from + ' \u2192 ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditParArrows(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openParArrowsAudit(app, ctx.f);
}

// ---- 2. Square subset relations ------------------------------------------------------------

function runInsertSqsubseteq(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertSqsubseteqEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-square-subset-or-equal', null, res.sel)) return false;
  toast(app, 'Inserted \\sqsubseteq.');
  return true;
}

function runCycleSqSubset(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleSqSubsetEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a square subset relation such as \\sqsubseteq or \\sqsupseteq.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-square-subset-relation-at-caret', res.pos)) return false;
  toast(app, 'Square subset relation: ' + res.from + ' \u2192 ' + res.to + '.');
  return true;
}

function runAuditSqSubset(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openSqSubsetAudit(app, ctx.f);
}

// ---- 3. Barred logical operators ------------------------------------------------------------

function runInsertBarwedge(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertBarwedgeEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-barred-logical-and', null, res.sel)) return false;
  toast(app, 'Inserted \\barwedge' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleBarredLogic(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleBarredLogicEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a barred logical operator such as \\barwedge, \\doublebarwedge or \\veebar.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-barred-logical-operator-at-caret', res.pos)) return false;
  toast(app, 'Barred logical operator: ' + res.from + ' \u2192 ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditBarredLogic(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openBarredLogicAudit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-parallel-up-arrows', 'Insert Parallel Up Arrows',
    'Insert \\upuparrows at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Parallel Up Arrows Insert', 'Parallel Vertical Arrow Insert', 'Upuparrows Insert'], runInsertParUpArrows),
  cmd('cycle-parallel-vertical-arrow-at-caret', 'Cycle Parallel Vertical Arrow at Caret',
    'Cycle the parallel vertical arrow at the caret between \\upuparrows and \\downdownarrows (adds \\usepackage{amssymb} when needed)',
    ['Parallel Vertical Arrow Cycle', 'Upuparrows Downdownarrows Cycle', 'Parallel Arrow Direction Cycle'], runCycleParArrows),
  cmd('audit-parallel-vertical-arrow-notation', 'Audit Parallel Vertical Arrow Notation',
    'Check math for pasted Unicode \u21c8 \u21ca, and spelled-out "upuparrows" / "downdownarrows" / "parallel vertical arrow" / "double up arrows", with Jump buttons (read-only)',
    ['Unicode Parallel Vertical Arrow Check', 'Spelled Parallel Vertical Arrow Check', 'Upuparrows Check'], runAuditParArrows),
  cmd('insert-square-subset-or-equal', 'Insert Square Subset Or Equal',
    'Insert \\sqsubseteq at the caret (replacing the selection; in $...$ outside math)',
    ['Square Subset Or Equal Insert', 'Square Subset Relation Insert', 'Sqsubseteq Insert'], runInsertSqsubseteq),
  cmd('cycle-square-subset-relation-at-caret', 'Cycle Square Subset Relation at Caret',
    'Cycle the square subset relation at the caret between \\sqsubseteq and \\sqsupseteq',
    ['Square Subset Relation Cycle', 'Sqsubseteq Sqsupseteq Cycle', 'Square Subset Direction Cycle'], runCycleSqSubset),
  cmd('audit-square-subset-relation-notation', 'Audit Square Subset Relation Notation',
    'Check math for pasted Unicode \u2291 \u2292, and spelled-out "sqsubseteq" / "sqsupseteq" / "square subset" / "square superset", with Jump buttons (read-only)',
    ['Unicode Square Subset Check', 'Spelled Square Superset Check', 'Sqsubseteq Check'], runAuditSqSubset),
  cmd('insert-barred-logical-and', 'Insert Barred Logical And',
    'Insert \\barwedge at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Barred Logical And Insert', 'Barred Wedge Insert', 'Barwedge Insert'], runInsertBarwedge),
  cmd('cycle-barred-logical-operator-at-caret', 'Cycle Barred Logical Operator at Caret',
    'Cycle the barred logical operator at the caret through \\barwedge, \\doublebarwedge and \\veebar (adds \\usepackage{amssymb} when needed)',
    ['Barred Logical Operator Cycle', 'Barwedge Doublebarwedge Veebar Cycle', 'Barred Wedge Veebar Cycle'], runCycleBarredLogic),
  cmd('audit-barred-logical-operator-notation', 'Audit Barred Logical Operator Notation',
    'Check math for pasted Unicode \u22bc \u2a5e \u22bb, and spelled-out "barwedge" / "doublebarwedge" / "veebar" / "barred wedge" / "vee bar", with Jump buttons (read-only)',
    ['Unicode Barwedge Check', 'Spelled Veebar Check', 'Barred Wedge Check'], runAuditBarredLogic),
]);

export const methods = {};
