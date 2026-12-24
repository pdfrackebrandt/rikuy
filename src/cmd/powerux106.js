// Power-user UI/UX wave 106 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. Negated short mid relation notation ergonomics (src/ui/nshortmid106.js)
// 2. Negated short parallel relation notation ergonomics (src/ui/nshortpar106.js)
// 3. Negated short mid / parallel family notation ergonomics (src/ui/nshortfam106.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertNshortmidEdits, cycleNshortmidEdits, openNshortmidAudit } from '../ui/nshortmid106.js';
import { insertNshortparallelEdits, cycleNshortparallelEdits, openNshortparallelAudit } from '../ui/nshortpar106.js';
import { insertNshortfamEdits, cycleNshortfamEdits, openNshortfamAudit } from '../ui/nshortfam106.js';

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

// ---- 1. Negated Short Mid --------------------

function runInsertNshortmid(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertNshortmidEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-nshortmid-relation', null, res.sel)) return false;
  toast(app, 'Inserted \\nshortmid' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleNshortmid(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleNshortmidEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a negated short relation such as \\nshortmid or \\nshortparallel.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-nshortmid-relation-at-caret', res.pos)) return false;
  toast(app, 'Negated Short Mid: ' + res.from + ' \u2192 ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditNshortmid(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openNshortmidAudit(app, ctx.f);
}


// ---- 2. Negated Short Parallel --------------------

function runInsertNshortparallel(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertNshortparallelEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-nshortparallel-relation', null, res.sel)) return false;
  toast(app, 'Inserted \\nshortparallel' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleNshortparallel(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleNshortparallelEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a negated short relation such as \\nshortmid or \\nshortparallel.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-nshortparallel-relation-at-caret', res.pos)) return false;
  toast(app, 'Negated Short Parallel: ' + res.from + ' \u2192 ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditNshortparallel(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openNshortparallelAudit(app, ctx.f);
}


// ---- 3. Negated Short Mid / Parallel --------------------

function runInsertNshortfam(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertNshortfamEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-nshort-relation-pair', null, res.sel)) return false;
  toast(app, 'Inserted \\nshortmid \\nshortparallel' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleNshortfam(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleNshortfamEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a negated short relation such as \\nshortmid or \\nshortparallel.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-nshort-relation-family-at-caret', res.pos)) return false;
  toast(app, 'Negated Short Mid / Parallel: ' + res.from + ' \u2192 ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditNshortfam(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openNshortfamAudit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-nshortmid-relation', 'Insert Negated Short Mid Relation',
    'Insert \\nshortmid at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Negated Short Mid Insert', 'Nshortmid Insert', 'Not Short Mid Insert'], runInsertNshortmid),
  cmd('cycle-nshortmid-relation-at-caret', 'Cycle Negated Short Mid Relation at Caret',
    'Cycle the negated short relation at the caret between \\nshortmid and \\nshortparallel (adds \\usepackage{amssymb} when needed)',
    ['Negated Short Mid Cycle', 'Nshortmid Nshortparallel Cycle'], runCycleNshortmid),
  cmd('audit-nshortmid-relation-notation', 'Audit Negated Short Mid Relation Notation',
    'Check math for spelled-out "nshortmid" / "nshort mid" / "not short mid" / "negated short mid", with Jump buttons (read-only)',
    ['Spelled Nshortmid Check', 'Not Short Mid Check'], runAuditNshortmid),
  cmd('insert-nshortparallel-relation', 'Insert Negated Short Parallel Relation',
    'Insert \\nshortparallel at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Negated Short Parallel Insert', 'Nshortparallel Insert', 'Not Short Parallel Insert'], runInsertNshortparallel),
  cmd('cycle-nshortparallel-relation-at-caret', 'Cycle Negated Short Parallel Relation at Caret',
    'Cycle the negated short relation at the caret between \\nshortparallel and \\nshortmid (adds \\usepackage{amssymb} when needed)',
    ['Negated Short Parallel Cycle', 'Nshortparallel Nshortmid Cycle'], runCycleNshortparallel),
  cmd('audit-nshortparallel-relation-notation', 'Audit Negated Short Parallel Relation Notation',
    'Check math for spelled-out "nshortparallel" / "nshort parallel" / "not short parallel" / "negated short parallel", with Jump buttons (read-only)',
    ['Spelled Nshortparallel Check', 'Not Short Parallel Check'], runAuditNshortparallel),
  cmd('insert-nshort-relation-pair', 'Insert Negated Short Relation Pair',
    'Insert \\nshortmid \\nshortparallel at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Negated Short Relation Pair Insert', 'Nshortmid Nshortparallel Pair Insert'], runInsertNshortfam),
  cmd('cycle-nshort-relation-family-at-caret', 'Cycle Negated Short Relation Family at Caret',
    'Cycle the negated short relation at the caret between \\nshortmid and \\nshortparallel (adds \\usepackage{amssymb} when needed)',
    ['Negated Short Relation Family Cycle', 'Negated Short Mid Parallel Cycle'], runCycleNshortfam),
  cmd('audit-nshort-relation-family-notation', 'Audit Negated Short Relation Family Notation',
    'Check math for spelled-out "nshortmid" / "nshortparallel" and their "not short ..." / "negated short ..." wordings, with Jump buttons (read-only)',
    ['Spelled Negated Short Family Check', 'Negated Short Mid Parallel Check'], runAuditNshortfam),
]);

export const methods = {};
