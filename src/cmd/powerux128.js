// Power-user UI/UX wave 128 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. Precedence not approximately relation notation ergonomics (src/ui/precnapprox128.js)
// 2. Succession not approximately relation notation ergonomics (src/ui/succnapprox128.js)
// 3. Less-greater relation notation ergonomics (src/ui/lessgtr128.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertPrecnapprox128Edits, cyclePrecnapprox128Edits, openPrecnapprox128Audit } from '../ui/precnapprox128.js';
import { insertSuccnapprox128Edits, cycleSuccnapprox128Edits, openSuccnapprox128Audit } from '../ui/succnapprox128.js';
import { insertLessgtr128Edits, cycleLessgtr128Edits, openLessgtr128Audit } from '../ui/lessgtr128.js';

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













// ---- 1. Precedence Not Approximately Relation --------------------

function runInsertPrecnapprox128(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertPrecnapprox128Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-precedence-not-approximately-relation', null, res.sel)) return false;
  toast(app, 'Inserted \\precnapprox' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCyclePrecnapprox128(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cyclePrecnapprox128Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a precedence not approximately relation such as \\precnapprox or \\precapprox.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-precedence-not-approximately-relation-at-caret', res.pos)) return false;
  toast(app, 'Precedence Not Approximately Relation: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditPrecnapprox128(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openPrecnapprox128Audit(app, ctx.f);
}


// ---- 2. Succession Not Approximately Relation --------------------

function runInsertSuccnapprox128(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertSuccnapprox128Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-succession-not-approximately-relation', null, res.sel)) return false;
  toast(app, 'Inserted \\succnapprox' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleSuccnapprox128(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleSuccnapprox128Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a succession not approximately relation such as \\succnapprox or \\succapprox.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-succession-not-approximately-relation-at-caret', res.pos)) return false;
  toast(app, 'Succession Not Approximately Relation: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditSuccnapprox128(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openSuccnapprox128Audit(app, ctx.f);
}


// ---- 3. Less-Greater Relation --------------------

function runInsertLessgtr128(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertLessgtr128Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-less-greater-relation', null, res.sel)) return false;
  toast(app, 'Inserted \\lessgtr' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleLessgtr128(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleLessgtr128Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a less-greater relation such as \\lessgtr or \\gtrless.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-less-greater-relation-at-caret', res.pos)) return false;
  toast(app, 'Less-Greater Relation: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditLessgtr128(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openLessgtr128Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-precedence-not-approximately-relation', 'Insert Precedence Not Approximately Relation',
    'Insert \\precnapprox at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Precnapprox Insert', 'Precedence Not Approximately Insert', 'Precedes Not Approximately Insert'], runInsertPrecnapprox128),
  cmd('cycle-precedence-not-approximately-relation-at-caret', 'Cycle Precedence Not Approximately Relation at Caret',
    'Cycle the precedence not approximately relation at the caret between \\precnapprox and \\precapprox (adds \\usepackage{amssymb} when needed)',
    ['Precnapprox Precapprox Cycle', 'Precedence Not Approximately Cycle', 'Precedes Not Approximately Cycle'], runCyclePrecnapprox128),
  cmd('audit-precedence-not-approximately-relation-notation', 'Audit Precedence Not Approximately Relation Notation',
    'Check math for pasted Unicode ⪹, and spelled-out "precnapprox" / "precedence not approximately" / "precedes not approximately", with Jump buttons (read-only)',
    ['Unicode Precedence Not Approximately Check', 'Spelled Precedence Not Approximately Check', 'Precnapprox Check'], runAuditPrecnapprox128),
  cmd('insert-succession-not-approximately-relation', 'Insert Succession Not Approximately Relation',
    'Insert \\succnapprox at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Succnapprox Insert', 'Succession Not Approximately Insert', 'Succeeds Not Approximately Insert'], runInsertSuccnapprox128),
  cmd('cycle-succession-not-approximately-relation-at-caret', 'Cycle Succession Not Approximately Relation at Caret',
    'Cycle the succession not approximately relation at the caret between \\succnapprox and \\succapprox (adds \\usepackage{amssymb} when needed)',
    ['Succnapprox Succapprox Cycle', 'Succession Not Approximately Cycle', 'Succeeds Not Approximately Cycle'], runCycleSuccnapprox128),
  cmd('audit-succession-not-approximately-relation-notation', 'Audit Succession Not Approximately Relation Notation',
    'Check math for pasted Unicode ⪺, and spelled-out "succnapprox" / "succession not approximately" / "succeeds not approximately", with Jump buttons (read-only)',
    ['Unicode Succession Not Approximately Check', 'Spelled Succession Not Approximately Check', 'Succnapprox Check'], runAuditSuccnapprox128),
  cmd('insert-less-greater-relation', 'Insert Less-Greater Relation',
    'Insert \\lessgtr at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Lessgtr Insert', 'Less Greater Insert', 'Less Than Or Greater Than Insert'], runInsertLessgtr128),
  cmd('cycle-less-greater-relation-at-caret', 'Cycle Less-Greater Relation at Caret',
    'Cycle the less-greater relation at the caret between \\lessgtr and \\gtrless (adds \\usepackage{amssymb} when needed)',
    ['Lessgtr Gtrless Cycle', 'Less Greater Cycle', 'Less Than Or Greater Than Cycle'], runCycleLessgtr128),
  cmd('audit-less-greater-relation-notation', 'Audit Less-Greater Relation Notation',
    'Check math for pasted Unicode ≶, and spelled-out "lessgtr" / "less greater" / "less than or greater than", with Jump buttons (read-only)',
    ['Unicode Less-Greater Check', 'Spelled Less-Greater Check', 'Lessgtr Check'], runAuditLessgtr128),
]);

export const methods = {};
