// Power-user UI/UX wave 122 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. Very much less relation notation ergonomics (src/ui/llless122.js)
// 2. Very much greater relation notation ergonomics (src/ui/gggtr122.js)
// 3. Double subset relation notation ergonomics (src/ui/Subset122.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertLlless122Edits, cycleLlless122Edits, openLlless122Audit } from '../ui/llless122.js';
import { insertGggtr122Edits, cycleGggtr122Edits, openGggtr122Audit } from '../ui/gggtr122.js';
import { insertSubset122Edits, cycleSubset122Edits, openSubset122Audit } from '../ui/Subset122.js';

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







// ---- 1. Very Much Less Relation --------------------

function runInsertLlless122(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertLlless122Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-very-much-less-relation', null, res.sel)) return false;
  toast(app, 'Inserted \\llless' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleLlless122(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleLlless122Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a very much less relation such as \\llless or \\lll.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-very-much-less-relation-at-caret', res.pos)) return false;
  toast(app, 'Very Much Less: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditLlless122(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openLlless122Audit(app, ctx.f);
}


// ---- 2. Very Much Greater Relation --------------------

function runInsertGggtr122(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertGggtr122Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-very-much-greater-relation', null, res.sel)) return false;
  toast(app, 'Inserted \\gggtr' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleGggtr122(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleGggtr122Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a very much greater relation such as \\gggtr or \\ggg.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-very-much-greater-relation-at-caret', res.pos)) return false;
  toast(app, 'Very Much Greater: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditGggtr122(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openGggtr122Audit(app, ctx.f);
}


// ---- 3. Double Subset Relation --------------------

function runInsertSubset122(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertSubset122Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-double-subset-relation', null, res.sel)) return false;
  toast(app, 'Inserted \\Subset' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleSubset122(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleSubset122Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a double subset relation such as \\Subset or \\subset.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-double-subset-relation-at-caret', res.pos)) return false;
  toast(app, 'Double Subset: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditSubset122(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openSubset122Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-very-much-less-relation', 'Insert Very Much Less Relation',
    'Insert \\llless at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Llless Insert', 'Very Much Less Insert', 'Triple Less Insert'], runInsertLlless122),
  cmd('cycle-very-much-less-relation-at-caret', 'Cycle Very Much Less Relation at Caret',
    'Cycle the very much less relation at the caret between \\llless and \\lll (adds \\usepackage{amssymb} when needed)',
    ['Llless Lll Cycle', 'Very Much Less Cycle', 'Triple Less Cycle'], runCycleLlless122),
  cmd('audit-very-much-less-relation-notation', 'Audit Very Much Less Relation Notation',
    'Check math for pasted Unicode ⋘, and spelled-out "llless" / "very much less" / "much much less", with Jump buttons (read-only)',
    ['Unicode Very Much Less Check', 'Spelled Very Much Less Check', 'Llless Check'], runAuditLlless122),
  cmd('insert-very-much-greater-relation', 'Insert Very Much Greater Relation',
    'Insert \\gggtr at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Gggtr Insert', 'Very Much Greater Insert', 'Triple Greater Insert'], runInsertGggtr122),
  cmd('cycle-very-much-greater-relation-at-caret', 'Cycle Very Much Greater Relation at Caret',
    'Cycle the very much greater relation at the caret between \\gggtr and \\ggg (adds \\usepackage{amssymb} when needed)',
    ['Gggtr Ggg Cycle', 'Very Much Greater Cycle', 'Triple Greater Cycle'], runCycleGggtr122),
  cmd('audit-very-much-greater-relation-notation', 'Audit Very Much Greater Relation Notation',
    'Check math for pasted Unicode ⋙, and spelled-out "gggtr" / "very much greater" / "much much greater", with Jump buttons (read-only)',
    ['Unicode Very Much Greater Check', 'Spelled Very Much Greater Check', 'Gggtr Check'], runAuditGggtr122),
  cmd('insert-double-subset-relation', 'Insert Double Subset Relation',
    'Insert \\Subset at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Subset Insert', 'Double Subset Insert', 'Double Included In Insert'], runInsertSubset122),
  cmd('cycle-double-subset-relation-at-caret', 'Cycle Double Subset Relation at Caret',
    'Cycle the double subset relation at the caret between \\Subset and \\subset (adds \\usepackage{amssymb} when needed)',
    ['Subset Subset Cycle', 'Double Subset Cycle', 'Double Included In Cycle'], runCycleSubset122),
  cmd('audit-double-subset-relation-notation', 'Audit Double Subset Relation Notation',
    'Check math for pasted Unicode ⋐, and spelled-out "Subset" / "double subset" / "double included in", with Jump buttons (read-only)',
    ['Unicode Double Subset Check', 'Spelled Double Subset Check', 'Double Subset Relation Check'], runAuditSubset122),
]);

export const methods = {};
