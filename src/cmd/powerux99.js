// Power-user UI/UX wave 99 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. Less-dot / greater-dot relation notation ergonomics (src/ui/lessdot99.js)
// 2. Double intersection / double union notation ergonomics (src/ui/doublecap99.js)
// 3. Divide-on-times operator notation ergonomics (src/ui/divideontimes99.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertLessdotEdits, cycleLessdotEdits, openLessdotAudit } from '../ui/lessdot99.js';
import { insertDoubleCapEdits, cycleDoubleCapEdits, openDoubleCapAudit } from '../ui/doublecap99.js';
import { insertDivideOnTimesEdits, cycleDivideOnTimesEdits, openDivideOnTimesAudit } from '../ui/divideontimes99.js';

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


// ---- 1. Less-Dot / Greater-Dot relations --------------------

function runInsertLessdot(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertLessdotEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-lessdot-relation', null, res.sel)) return false;
  toast(app, 'Inserted \\lessdot' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleLessdot(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleLessdotEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a less-dot or greater-dot relation such as \\lessdot or \\gtrdot.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-lessdot-relation-at-caret', res.pos)) return false;
  toast(app, 'Less-Dot / Greater-Dot: ' + res.from + ' \u2192 ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditLessdot(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openLessdotAudit(app, ctx.f);
}

// ---- 2. Double Intersection / Union --------------------

function runInsertDoubleCap(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertDoubleCapEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-double-intersection', null, res.sel)) return false;
  toast(app, 'Inserted \\Cap' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleDoubleCap(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleDoubleCapEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a double intersection or union such as \\Cap, \\Cup, \\doublecap, or \\doublecup.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-double-intersection-union-at-caret', res.pos)) return false;
  toast(app, 'Double Intersection / Union: ' + res.from + ' \u2192 ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditDoubleCap(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openDoubleCapAudit(app, ctx.f);
}

// ---- 3. Divide-On-Times operator --------------------

function runInsertDivideOnTimes(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertDivideOnTimesEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-divideontimes-operator', null, res.sel)) return false;
  toast(app, 'Inserted \\divideontimes' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleDivideOnTimes(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleDivideOnTimesEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a divide-on-times operator such as \\divideontimes or \\dotplus.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-divideontimes-operator-at-caret', res.pos)) return false;
  toast(app, 'Divide-On-Times: ' + res.from + ' \u2192 ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditDivideOnTimes(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openDivideOnTimesAudit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-lessdot-relation', 'Insert Less-Dot Relation',
    'Insert \\lessdot at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Less-Dot Relation Insert', 'Lessdot Insert', 'Less Than With Dot Insert'], runInsertLessdot),
  cmd('cycle-lessdot-relation-at-caret', 'Cycle Less-Dot / Greater-Dot Relation at Caret',
    'Cycle the less-dot / greater-dot relation at the caret through \\lessdot and \\gtrdot (adds \\usepackage{amssymb} when needed)',
    ['Less-Dot Relation Cycle', 'Greater-Dot Cycle', 'Gtrdot Cycle'], runCycleLessdot),
  cmd('audit-lessdot-relation-notation', 'Audit Less-Dot / Greater-Dot Relation Notation',
    'Check math for pasted Unicode ⋖ ⋗, and spelled-out "lessdot" / "gtrdot", with Jump buttons (read-only)',
    ['Unicode Less-Dot Check', 'Spelled Lessdot Check', 'Gtrdot Check'], runAuditLessdot),
  cmd('insert-double-intersection', 'Insert Double Intersection',
    'Insert \\Cap at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Double Intersection Insert', 'Double Cap Insert', 'Doublecap Insert'], runInsertDoubleCap),
  cmd('cycle-double-intersection-union-at-caret', 'Cycle Double Intersection / Union at Caret',
    'Cycle the double intersection / union at the caret through \\Cap and \\Cup (the aliases \\doublecap / \\doublecup count as \\Cap / \\Cup; adds \\usepackage{amssymb} when needed)',
    ['Double Intersection Cycle', 'Double Union Cycle', 'Double Cup Cycle'], runCycleDoubleCap),
  cmd('audit-double-intersection-union-notation', 'Audit Double Intersection / Union Notation',
    'Check math for pasted Unicode ⋒ ⋓, and spelled-out "doublecap" / "doublecup", with Jump buttons (read-only)',
    ['Unicode Double Intersection Check', 'Spelled Doublecap Check', 'Doublecup Check'], runAuditDoubleCap),
  cmd('insert-divideontimes-operator', 'Insert Divide-On-Times Operator',
    'Insert \\divideontimes at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Divide-On-Times Insert', 'Divideontimes Insert', 'Division Times Insert'], runInsertDivideOnTimes),
  cmd('cycle-divideontimes-operator-at-caret', 'Cycle Divide-On-Times Operator at Caret',
    'Cycle the divide-on-times operator at the caret through \\divideontimes and \\dotplus (adds \\usepackage{amssymb} when needed)',
    ['Divide-On-Times Cycle', 'Divideontimes Dotplus Cycle', 'Dot Plus Cycle'], runCycleDivideOnTimes),
  cmd('audit-divideontimes-operator-notation', 'Audit Divide-On-Times Operator Notation',
    'Check math for pasted Unicode ⋇ ∔, and spelled-out "divideontimes" / "dotplus", with Jump buttons (read-only)',
    ['Unicode Divide-On-Times Check', 'Spelled Divideontimes Check', 'Dotplus Check'], runAuditDivideOnTimes),
]);

export const methods = {};
