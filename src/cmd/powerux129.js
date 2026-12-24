// Power-user UI/UX wave 129 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. Not less relation notation ergonomics (src/ui/nless129.js)
// 2. Not greater relation notation ergonomics (src/ui/ngtr129.js)
// 3. Does not precede relation notation ergonomics (src/ui/nprec129.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertNless129Edits, cycleNless129Edits, openNless129Audit } from '../ui/nless129.js';
import { insertNgtr129Edits, cycleNgtr129Edits, openNgtr129Audit } from '../ui/ngtr129.js';
import { insertNprec129Edits, cycleNprec129Edits, openNprec129Audit } from '../ui/nprec129.js';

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














// ---- 1. Not Less Relation --------------------

function runInsertNless129(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertNless129Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-not-less-relation', null, res.sel)) return false;
  toast(app, 'Inserted \\nless' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleNless129(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleNless129Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a not less relation such as \\nless or \\nleq.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-not-less-relation-at-caret', res.pos)) return false;
  toast(app, 'Not Less Relation: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditNless129(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openNless129Audit(app, ctx.f);
}


// ---- 2. Not Greater Relation --------------------

function runInsertNgtr129(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertNgtr129Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-not-greater-relation', null, res.sel)) return false;
  toast(app, 'Inserted \\ngtr' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleNgtr129(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleNgtr129Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a not greater relation such as \\ngtr or \\ngeq.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-not-greater-relation-at-caret', res.pos)) return false;
  toast(app, 'Not Greater Relation: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditNgtr129(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openNgtr129Audit(app, ctx.f);
}


// ---- 3. Does Not Precede Relation --------------------

function runInsertNprec129(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertNprec129Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-does-not-precede-relation', null, res.sel)) return false;
  toast(app, 'Inserted \\nprec' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleNprec129(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleNprec129Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a does not precede relation such as \\nprec or \\npreceq.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-does-not-precede-relation-at-caret', res.pos)) return false;
  toast(app, 'Does Not Precede Relation: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditNprec129(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openNprec129Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-not-less-relation', 'Insert Not Less Relation',
    'Insert \\nless at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Nless Insert', 'Not Less Insert', 'Not Less Than Insert'], runInsertNless129),
  cmd('cycle-not-less-relation-at-caret', 'Cycle Not Less Relation at Caret',
    'Cycle the not less relation at the caret between \\nless and \\nleq (adds \\usepackage{amssymb} when needed)',
    ['Nless Nleq Cycle', 'Not Less Cycle', 'Not Less Than Cycle'], runCycleNless129),
  cmd('audit-not-less-relation-notation', 'Audit Not Less Relation Notation',
    'Check math for pasted Unicode ≮, and spelled-out "nless" / "not less" / "not less than", with Jump buttons (read-only)',
    ['Unicode Not Less Check', 'Spelled Not Less Check', 'Nless Check'], runAuditNless129),
  cmd('insert-not-greater-relation', 'Insert Not Greater Relation',
    'Insert \\ngtr at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Ngtr Insert', 'Not Greater Insert', 'Not Greater Than Insert'], runInsertNgtr129),
  cmd('cycle-not-greater-relation-at-caret', 'Cycle Not Greater Relation at Caret',
    'Cycle the not greater relation at the caret between \\ngtr and \\ngeq (adds \\usepackage{amssymb} when needed)',
    ['Ngtr Ngeq Cycle', 'Not Greater Cycle', 'Not Greater Than Cycle'], runCycleNgtr129),
  cmd('audit-not-greater-relation-notation', 'Audit Not Greater Relation Notation',
    'Check math for pasted Unicode ≯, and spelled-out "ngtr" / "not greater" / "not greater than", with Jump buttons (read-only)',
    ['Unicode Not Greater Check', 'Spelled Not Greater Check', 'Ngtr Check'], runAuditNgtr129),
  cmd('insert-does-not-precede-relation', 'Insert Does Not Precede Relation',
    'Insert \\nprec at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Nprec Insert', 'Does Not Precede Insert', 'Not Precedes Insert'], runInsertNprec129),
  cmd('cycle-does-not-precede-relation-at-caret', 'Cycle Does Not Precede Relation at Caret',
    'Cycle the does not precede relation at the caret between \\nprec and \\npreceq (adds \\usepackage{amssymb} when needed)',
    ['Nprec Npreceq Cycle', 'Does Not Precede Cycle', 'Not Precedes Cycle'], runCycleNprec129),
  cmd('audit-does-not-precede-relation-notation', 'Audit Does Not Precede Relation Notation',
    'Check math for pasted Unicode ⊀, and spelled-out "nprec" / "does not precede" / "not precedes", with Jump buttons (read-only)',
    ['Unicode Does Not Precede Check', 'Spelled Does Not Precede Check', 'Nprec Check'], runAuditNprec129),
]);

export const methods = {};
