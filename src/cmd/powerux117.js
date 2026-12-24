// Power-user UI/UX wave 117 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. Strict square subset relation notation ergonomics (src/ui/sqsubset117.js)
// 2. Not subset relation notation ergonomics (src/ui/nsubseteq117.js)
// 3. Does not divide relation notation ergonomics (src/ui/nmid117.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertSqsubset117Edits, cycleSqsubset117Edits, openSqsubset117Audit } from '../ui/sqsubset117.js';
import { insertNsubseteq117Edits, cycleNsubseteq117Edits, openNsubseteq117Audit } from '../ui/nsubseteq117.js';
import { insertNmid117Edits, cycleNmid117Edits, openNmid117Audit } from '../ui/nmid117.js';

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


// ---- 1. Strict Square Subset Relation --------------------

function runInsertSqsubset117(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertSqsubset117Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-strict-square-subset-relation', null, res.sel)) return false;
  toast(app, 'Inserted \\sqsubset' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleSqsubset117(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleSqsubset117Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a strict square subset relation such as \\sqsubset or \\sqsupset.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-strict-square-subset-relation-at-caret', res.pos)) return false;
  toast(app, 'Strict Square Subset: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditSqsubset117(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openSqsubset117Audit(app, ctx.f);
}


// ---- 2. Not Subset Relation --------------------

function runInsertNsubseteq117(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertNsubseteq117Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-not-subset-relation', null, res.sel)) return false;
  toast(app, 'Inserted \\nsubseteq' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleNsubseteq117(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleNsubseteq117Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a not subset relation such as \\nsubseteq or \\nsupseteq.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-not-subset-relation-at-caret', res.pos)) return false;
  toast(app, 'Not Subset: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditNsubseteq117(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openNsubseteq117Audit(app, ctx.f);
}


// ---- 3. Does Not Divide Relation --------------------

function runInsertNmid117(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertNmid117Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-does-not-divide-relation', null, res.sel)) return false;
  toast(app, 'Inserted \\nmid' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleNmid117(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleNmid117Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a does not divide relation such as \\nmid or \\mid.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-does-not-divide-relation-at-caret', res.pos)) return false;
  toast(app, 'Does Not Divide: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditNmid117(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openNmid117Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-strict-square-subset-relation', 'Insert Strict Square Subset Relation',
    'Insert \\sqsubset at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Sqsubset Insert', 'Strict Square Subset Insert', 'Square Subset Strict Insert'], runInsertSqsubset117),
  cmd('cycle-strict-square-subset-relation-at-caret', 'Cycle Strict Square Subset Relation at Caret',
    'Cycle the strict square subset relation at the caret between \\sqsubset and \\sqsupset (adds \\usepackage{amssymb} when needed)',
    ['Sqsubset Sqsupset Cycle', 'Strict Square Subset Cycle', 'Strict Square Superset Cycle'], runCycleSqsubset117),
  cmd('audit-strict-square-subset-relation-notation', 'Audit Strict Square Subset Relation Notation',
    'Check math for pasted Unicode ⊏ / ⊐, and spelled-out "sqsubset" / "sqsupset" / "strict square subset" / "strict square superset", with Jump buttons (read-only)',
    ['Unicode Sqsubset Check', 'Spelled Strict Square Subset Check', 'Strict Square Superset Check'], runAuditSqsubset117),
  cmd('insert-not-subset-relation', 'Insert Not Subset Relation',
    'Insert \\nsubseteq at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Nsubseteq Insert', 'Not Subset Insert', 'Not A Subset Insert'], runInsertNsubseteq117),
  cmd('cycle-not-subset-relation-at-caret', 'Cycle Not Subset Relation at Caret',
    'Cycle the not subset relation at the caret between \\nsubseteq and \\nsupseteq (adds \\usepackage{amssymb} when needed)',
    ['Nsubseteq Nsupseteq Cycle', 'Not Subset Cycle', 'Not Superset Cycle'], runCycleNsubseteq117),
  cmd('audit-not-subset-relation-notation', 'Audit Not Subset Relation Notation',
    'Check math for pasted Unicode ⊈ / ⊉, and spelled-out "nsubseteq" / "nsupseteq" / "not subset" / "not superset", with Jump buttons (read-only)',
    ['Unicode Not Subset Check', 'Spelled Not Subset Check', 'Not Superset Check'], runAuditNsubseteq117),
  cmd('insert-does-not-divide-relation', 'Insert Does Not Divide Relation',
    'Insert \\nmid at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Nmid Insert', 'Does Not Divide Insert', 'Not Divides Insert'], runInsertNmid117),
  cmd('cycle-does-not-divide-relation-at-caret', 'Cycle Does Not Divide Relation at Caret',
    'Cycle the does not divide relation at the caret between \\nmid and \\mid (adds \\usepackage{amssymb} when needed)',
    ['Nmid Mid Cycle', 'Does Not Divide Cycle', 'Not Divides Cycle'], runCycleNmid117),
  cmd('audit-does-not-divide-relation-notation', 'Audit Does Not Divide Relation Notation',
    'Check math for pasted Unicode ∤, and spelled-out "nmid" / "does not divide" / "doesnt divide", with Jump buttons (read-only)',
    ['Unicode Does Not Divide Check', 'Spelled Does Not Divide Check', 'Nmid Check'], runAuditNmid117),
]);

export const methods = {};
