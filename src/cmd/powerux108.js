// Power-user UI/UX wave 108 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. Negated precedence-or-equal relation notation ergonomics (src/ui/npreceq108.js)
// 2. Precedence / succession not-similar relation notation ergonomics (src/ui/precnsim108.js)
// 3. Negated precedence family relation notation ergonomics (src/ui/nprecfam108.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertNpreceqEdits, cycleNPrecEqEdits, openNPrecEqAudit } from '../ui/npreceq108.js';
import { insertPrecNSimEdits, cyclePrecNSimEdits, openPrecNSimAudit } from '../ui/precnsim108.js';
import { insertNsucceqEdits, cycleNPrecFamEdits, openNPrecFamAudit } from '../ui/nprecfam108.js';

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


// ---- 1. Negated Precedence-Or-Equal --------------------

function runInsertNPrecEq(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertNpreceqEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-npreceq-relation', null, res.sel)) return false;
  toast(app, 'Inserted \\npreceq' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleNPrecEq(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleNPrecEqEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a negated precedence-or-equal relation such as \\npreceq or \\nsucceq.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-npreceq-relation-at-caret', res.pos)) return false;
  toast(app, 'Negated Precedence-Or-Equal: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditNPrecEq(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openNPrecEqAudit(app, ctx.f);
}

// ---- 2. Precedence / Succession Not-Similar --------------------

function runInsertPrecNSim(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertPrecNSimEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-precnsim-relation', null, res.sel)) return false;
  toast(app, 'Inserted \\precnsim' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCyclePrecNSim(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cyclePrecNSimEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a precedence / succession not-similar relation such as \\precnsim or \\succnsim.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-precnsim-relation-at-caret', res.pos)) return false;
  toast(app, 'Precedence / Succession Not-Similar: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditPrecNSim(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openPrecNSimAudit(app, ctx.f);
}

// ---- 3. Negated Precedence Family --------------------

function runInsertNPrecFam(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertNsucceqEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-nsucceq-relation', null, res.sel)) return false;
  toast(app, 'Inserted \\nsucceq' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleNPrecFam(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleNPrecFamEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a negated precedence relation such as \\npreceq, \\nsucceq, \\precnsim, or \\succnsim.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-nprec-family-relation-at-caret', res.pos)) return false;
  toast(app, 'Negated Precedence Family: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditNPrecFam(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openNPrecFamAudit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-npreceq-relation', 'Insert Not-Precedes-Or-Equal Relation',
    'Insert \\npreceq at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Negated Precedence-Or-Equal Insert', 'Npreceq Insert', 'Does Not Precede Or Equal Insert'], runInsertNPrecEq),
  cmd('cycle-npreceq-relation-at-caret', 'Cycle Negated Precedence-Or-Equal Relation at Caret',
    'Cycle the negated precedence-or-equal relation at the caret through \\npreceq and \\nsucceq (adds \\usepackage{amssymb} when needed)',
    ['Negated Precedence-Or-Equal Cycle', 'Npreceq Nsucceq Cycle', 'Nsucceq Cycle'], runCycleNPrecEq),
  cmd('audit-npreceq-relation-notation', 'Audit Negated Precedence-Or-Equal Relation Notation',
    'Check math for pasted Unicode ⋠ ⋡, and spelled-out "npreceq" / "nsucceq", with Jump buttons (read-only)',
    ['Unicode Negated Precedence Check', 'Spelled Npreceq Check', 'Nsucceq Notation Check'], runAuditNPrecEq),
  cmd('insert-precnsim-relation', 'Insert Precedes-Not-Similar Relation',
    'Insert \\precnsim at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Precedence Not-Similar Insert', 'Precnsim Insert', 'Precedes But Not Equivalent Insert'], runInsertPrecNSim),
  cmd('cycle-precnsim-relation-at-caret', 'Cycle Precedence / Succession Not-Similar Relation at Caret',
    'Cycle the precedence / succession not-similar relation at the caret through \\precnsim and \\succnsim (adds \\usepackage{amssymb} when needed)',
    ['Precedence / Succession Not-Similar Cycle', 'Precnsim Succnsim Cycle', 'Succnsim Cycle'], runCyclePrecNSim),
  cmd('audit-precnsim-relation-notation', 'Audit Precedence / Succession Not-Similar Relation Notation',
    'Check math for pasted Unicode ⋨ ⋩, and spelled-out "precnsim" / "succnsim", with Jump buttons (read-only)',
    ['Unicode Precedence Not-Similar Check', 'Spelled Precnsim Check', 'Succnsim Notation Check'], runAuditPrecNSim),
  cmd('insert-nsucceq-relation', 'Insert Not-Succeeds-Or-Equal Relation',
    'Insert \\nsucceq at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Negated Succession-Or-Equal Insert', 'Nsucceq Insert', 'Does Not Succeed Or Equal Insert'], runInsertNPrecFam),
  cmd('cycle-nprec-family-relation-at-caret', 'Cycle Negated Precedence Family Relation at Caret',
    'Cycle the negated precedence relation at the caret through the negated precedence-or-equal and not-similar forms \\npreceq, \\nsucceq, \\precnsim, and \\succnsim (adds \\usepackage{amssymb} when needed)',
    ['Negated Precedence Family Cycle', 'Negated Precedence-Or-Equal And Not-Similar Cycle', 'Nprec Family Cycle'], runCycleNPrecFam),
  cmd('audit-nprec-family-relation-notation', 'Audit Negated Precedence Family Relation Notation',
    'Check math for pasted Unicode ⋠ ⋡ ⋨ ⋩, and spelled-out "npreceq" / "nsucceq" / "precnsim" / "succnsim", with Jump buttons (read-only)',
    ['Unicode Negated Precedence Family Check', 'Spelled Negated Precedence Family Check', 'Negated Precedence Notation Check'], runAuditNPrecFam),
]);

export const methods = {};
