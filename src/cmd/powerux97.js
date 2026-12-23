// Power-user UI/UX wave 97 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. Extended subset relation notation ergonomics (src/ui/subseteqq97.js)
// 2. Curly precedence-or-equal relation notation ergonomics (src/ui/preccurly97.js)
// 3. Circle equality relation notation ergonomics (src/ui/eqcirc97.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertSubsetOrEqualQEdits, cycleSubsetOrEqualQEdits, openSubsetOrEqualQAudit } from '../ui/subseteqq97.js';
import { insertPrecCurlyEqEdits, cyclePrecCurlyEqEdits, openPrecCurlyEqAudit } from '../ui/preccurly97.js';
import { insertEqcircEdits, cycleEqcircEdits, openEqcircAudit } from '../ui/eqcirc97.js';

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


// ---- 1. Extended Subset relations --------------------

function runInsertSubsetOrEqualQ(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertSubsetOrEqualQEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-subseteqq-relation', null, res.sel)) return false;
  toast(app, 'Inserted \\subseteqq' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleSubsetOrEqualQ(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleSubsetOrEqualQEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on an extended subset relation such as \\subseteqq, \\nsubseteqq, \\supseteqq, or \\nsupseteqq.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-subseteqq-relation-at-caret', res.pos)) return false;
  toast(app, 'Extended Subset: ' + res.from + ' \u2192 ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditSubsetOrEqualQ(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openSubsetOrEqualQAudit(app, ctx.f);
}

// ---- 2. Curly Precedence-Or-Equal relations --------------------

function runInsertPrecCurlyEq(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertPrecCurlyEqEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-preccurlyeq-relation', null, res.sel)) return false;
  toast(app, 'Inserted \\preccurlyeq' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCyclePrecCurlyEq(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cyclePrecCurlyEqEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a curly precedence-or-equal relation such as \\preccurlyeq or \\succcurlyeq.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-preccurlyeq-relation-at-caret', res.pos)) return false;
  toast(app, 'Curly Precedence-Or-Equal: ' + res.from + ' \u2192 ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditPrecCurlyEq(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openPrecCurlyEqAudit(app, ctx.f);
}

// ---- 3. Circle Equality relations --------------------

function runInsertEqcirc(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertEqcircEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-eqcirc-relation', null, res.sel)) return false;
  toast(app, 'Inserted \\eqcirc' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleEqcirc(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleEqcircEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a circle equality relation such as \\eqcirc or \\circeq.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-eqcirc-relation-at-caret', res.pos)) return false;
  toast(app, 'Circle Equality: ' + res.from + ' \u2192 ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditEqcirc(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openEqcircAudit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-subseteqq-relation', 'Insert Extended Subset-Or-Equal Relation',
    'Insert \\subseteqq at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Extended Subset Relation Insert', 'Subseteqq Insert', 'Extended Inclusion Insert'], runInsertSubsetOrEqualQ),
  cmd('cycle-subseteqq-relation-at-caret', 'Cycle Extended Subset Relation at Caret',
    'Cycle the extended subset relation at the caret through \\subseteqq, \\nsubseteqq, \\supseteqq, and \\nsupseteqq (adds \\usepackage{amssymb} when needed)',
    ['Extended Subset Relation Cycle', 'Nsubseteqq Cycle', 'Supseteqq Cycle'], runCycleSubsetOrEqualQ),
  cmd('audit-subseteqq-relation-notation', 'Audit Extended Subset Relation Notation',
    'Check math for pasted Unicode ⫅ ⫆, and spelled-out "subseteqq" / "supseteqq" / "nsubseteqq" / "nsupseteqq", with Jump buttons (read-only)',
    ['Unicode Extended Subset Check', 'Spelled Subseteqq Check', 'Supseteqq Check'], runAuditSubsetOrEqualQ),
  cmd('insert-preccurlyeq-relation', 'Insert Precedes-Curly-Or-Equal Relation',
    'Insert \\preccurlyeq at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Curly Precedence-Or-Equal Insert', 'Preccurlyeq Insert', 'Curly Precedes Insert'], runInsertPrecCurlyEq),
  cmd('cycle-preccurlyeq-relation-at-caret', 'Cycle Curly Precedence-Or-Equal Relation at Caret',
    'Cycle the curly precedence-or-equal relation at the caret through \\preccurlyeq and \\succcurlyeq (adds \\usepackage{amssymb} when needed)',
    ['Curly Precedence-Or-Equal Cycle', 'Preccurlyeq Succcurlyeq Cycle', 'Succcurlyeq Cycle'], runCyclePrecCurlyEq),
  cmd('audit-preccurlyeq-relation-notation', 'Audit Curly Precedence-Or-Equal Relation Notation',
    'Check math for spelled-out "preccurlyeq" / "succcurlyeq", with Jump buttons (read-only)',
    ['Spelled Preccurlyeq Check', 'Succcurlyeq Notation Check', 'Curly Precedes Check'], runAuditPrecCurlyEq),
  cmd('insert-eqcirc-relation', 'Insert Equal-With-Circle Relation',
    'Insert \\eqcirc at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Circle Equality Insert', 'Eqcirc Insert', 'Equal Circle Insert'], runInsertEqcirc),
  cmd('cycle-eqcirc-relation-at-caret', 'Cycle Circle Equality Relation at Caret',
    'Cycle the circle equality relation at the caret through \\eqcirc and \\circeq (adds \\usepackage{amssymb} when needed)',
    ['Circle Equality Cycle', 'Eqcirc Circeq Cycle', 'Circeq Cycle'], runCycleEqcirc),
  cmd('audit-eqcirc-relation-notation', 'Audit Circle Equality Relation Notation',
    'Check math for pasted Unicode ≖ ≗, and spelled-out "eqcirc" / "circeq", with Jump buttons (read-only)',
    ['Unicode Circle Equality Check', 'Spelled Eqcirc Check', 'Circeq Check'], runAuditEqcirc),
]);

export const methods = {};
