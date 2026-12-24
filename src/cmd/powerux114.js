// Power-user UI/UX wave 114 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. Double proper subset-not-equal relation notation ergonomics (src/ui/subsetneqq114.js)
// 2. Variant proper subset relation notation ergonomics (src/ui/varsubsetneq114.js)
// 3. Variant proper superset relation notation ergonomics (src/ui/varsupsetneq114.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertSubsetNeqQEdits, cycleSubsetNeqQEdits, openSubsetNeqQAudit } from '../ui/subsetneqq114.js';
import { insertVarSubsetNeqEdits, cycleVarSubsetNeqEdits, openVarSubsetNeqAudit } from '../ui/varsubsetneq114.js';
import { insertVarSupsetNeqEdits, cycleVarSupsetNeqEdits, openVarSupsetNeqAudit } from '../ui/varsupsetneq114.js';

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


// ---- 1. Double Proper Subset-Not-Equal relations --------------------

function runInsertSubsetNeqQ(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertSubsetNeqQEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-subsetneqq-relation', null, res.sel)) return false;
  toast(app, 'Inserted \\subsetneqq' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleSubsetNeqQ(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleSubsetNeqQEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a double proper subset-not-equal relation such as \\subsetneqq or \\supsetneqq.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-subsetneqq-relation-at-caret', res.pos)) return false;
  toast(app, 'Double Proper Subset-Not-Equal: ' + res.from + ' \u2192 ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditSubsetNeqQ(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openSubsetNeqQAudit(app, ctx.f);
}

// ---- 2. Variant Proper Subset relations --------------------

function runInsertVarSubsetNeq(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertVarSubsetNeqEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-varsubsetneq-relation', null, res.sel)) return false;
  toast(app, 'Inserted \\varsubsetneq' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleVarSubsetNeq(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleVarSubsetNeqEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a proper subset relation such as \\varsubsetneq or \\subsetneq.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-varsubsetneq-relation-at-caret', res.pos)) return false;
  toast(app, 'Variant Proper Subset: ' + res.from + ' \u2192 ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditVarSubsetNeq(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openVarSubsetNeqAudit(app, ctx.f);
}

// ---- 3. Variant Proper Superset relations --------------------

function runInsertVarSupsetNeq(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertVarSupsetNeqEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-varsupsetneq-relation', null, res.sel)) return false;
  toast(app, 'Inserted \\varsupsetneq' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleVarSupsetNeq(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleVarSupsetNeqEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a proper superset relation such as \\varsupsetneq or \\supsetneq.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-varsupsetneq-relation-at-caret', res.pos)) return false;
  toast(app, 'Variant Proper Superset: ' + res.from + ' \u2192 ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditVarSupsetNeq(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openVarSupsetNeqAudit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-subsetneqq-relation', 'Insert Double Subset-Not-Equal Relation',
    'Insert \\subsetneqq at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Double Proper Subset Relation Insert', 'Subsetneqq Insert', 'Double Proper Inclusion Insert'], runInsertSubsetNeqQ),
  cmd('cycle-subsetneqq-relation-at-caret', 'Cycle Double Proper Subset-Not-Equal Relation at Caret',
    'Cycle the double proper subset-not-equal relation at the caret between \\subsetneqq and \\supsetneqq (adds \\usepackage{amssymb} when needed)',
    ['Double Proper Subset Relation Cycle', 'Subsetneqq Supsetneqq Cycle', 'Supsetneqq Cycle'], runCycleSubsetNeqQ),
  cmd('audit-subsetneqq-relation-notation', 'Audit Double Proper Subset-Not-Equal Relation Notation',
    'Check math for pasted Unicode ⫋ ⫌, and spelled-out "subsetneqq" / "supsetneqq", with Jump buttons (read-only)',
    ['Unicode Double Proper Subset Check', 'Spelled Subsetneqq Check', 'Supsetneqq Notation Check'], runAuditSubsetNeqQ),
  cmd('insert-varsubsetneq-relation', 'Insert Variant Proper Subset Relation',
    'Insert \\varsubsetneq at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Variant Proper Subset Insert', 'Varsubsetneq Insert', 'Variant Strict Inclusion Insert'], runInsertVarSubsetNeq),
  cmd('cycle-varsubsetneq-relation-at-caret', 'Cycle Variant Proper Subset Relation at Caret',
    'Cycle the proper subset relation at the caret between \\varsubsetneq and \\subsetneq (adds \\usepackage{amssymb} when needed)',
    ['Variant Proper Subset Cycle', 'Varsubsetneq Subsetneq Cycle', 'Variant Strict Inclusion Cycle'], runCycleVarSubsetNeq),
  cmd('audit-varsubsetneq-relation-notation', 'Audit Variant Proper Subset Relation Notation',
    'Check math for spelled-out "varsubsetneq", with Jump buttons (read-only)',
    ['Spelled Varsubsetneq Check', 'Variant Proper Subset Check', 'Variant Strict Inclusion Check'], runAuditVarSubsetNeq),
  cmd('insert-varsupsetneq-relation', 'Insert Variant Proper Superset Relation',
    'Insert \\varsupsetneq at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Variant Proper Superset Insert', 'Varsupsetneq Insert', 'Variant Strict Reverse Inclusion Insert'], runInsertVarSupsetNeq),
  cmd('cycle-varsupsetneq-relation-at-caret', 'Cycle Variant Proper Superset Relation at Caret',
    'Cycle the proper superset relation at the caret between \\varsupsetneq and \\supsetneq (adds \\usepackage{amssymb} when needed)',
    ['Variant Proper Superset Cycle', 'Varsupsetneq Supsetneq Cycle', 'Variant Strict Reverse Inclusion Cycle'], runCycleVarSupsetNeq),
  cmd('audit-varsupsetneq-relation-notation', 'Audit Variant Proper Superset Relation Notation',
    'Check math for spelled-out "varsupsetneq", with Jump buttons (read-only)',
    ['Spelled Varsupsetneq Check', 'Variant Proper Superset Check', 'Variant Strict Reverse Inclusion Check'], runAuditVarSupsetNeq),
]);

export const methods = {};
