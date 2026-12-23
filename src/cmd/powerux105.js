// Power-user UI/UX wave 105 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. Less-equal-greater / greater-equal-less relation notation ergonomics (src/ui/lesseqqgtr105.js)
// 2. Not double less/greater or equal relation notation ergonomics (src/ui/nleqq105.js)
// 3. Triple contour integral notation ergonomics (src/ui/oiiint105.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertLessEqQGtrEdits, cycleLessEqQGtrEdits, openLessEqQGtrAudit } from '../ui/lesseqqgtr105.js';
import { insertNotLeqQEdits, cycleNotLeqQEdits, openNotLeqQAudit } from '../ui/nleqq105.js';
import { insertTripleContourEdits, cycleTripleContourEdits, openTripleContourAudit } from '../ui/oiiint105.js';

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


// ---- 1. Less-Equal-Greater / Greater-Equal-Less relations --------------------

function runInsertLessEqQGtr(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertLessEqQGtrEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-lesseqqgtr-relation', null, res.sel)) return false;
  toast(app, 'Inserted \\lesseqqgtr' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleLessEqQGtr(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleLessEqQGtrEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a less-equal-greater relation such as \\lesseqqgtr or \\gtreqqless.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-lesseqqgtr-relation-at-caret', res.pos)) return false;
  toast(app, 'Less-Equal-Greater: ' + res.from + ' \u2192 ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditLessEqQGtr(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openLessEqQGtrAudit(app, ctx.f);
}

// ---- 2. Not Double Less/Greater-Or-Equal relations --------------------

function runInsertNotLeqQ(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertNotLeqQEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-nleqq-relation', null, res.sel)) return false;
  toast(app, 'Inserted \\nleqq' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleNotLeqQ(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleNotLeqQEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a negated double less/greater-or-equal relation such as \\nleqq or \\ngeqq.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-nleqq-relation-at-caret', res.pos)) return false;
  toast(app, 'Not Double Less/Greater-Or-Equal: ' + res.from + ' \u2192 ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditNotLeqQ(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openNotLeqQAudit(app, ctx.f);
}

// ---- 3. Triple Contour Integral --------------------

function runInsertTripleContour(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertTripleContourEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-oiiint-operator', null, res.sel)) return false;
  toast(app, 'Inserted \\oiiint' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleTripleContour(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleTripleContourEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a contour integral such as \\oiiint, \\oiint, or \\oint.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-oiiint-at-caret', res.pos)) return false;
  toast(app, 'Triple Contour Integral: ' + res.from + ' \u2192 ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditTripleContour(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openTripleContourAudit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-lesseqqgtr-relation', 'Insert Less-Equal-Greater Relation',
    'Insert \\lesseqqgtr at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Less Equal Greater Insert', 'Lesseqqgtr Insert', 'Greater Equal Less Insert'], runInsertLessEqQGtr),
  cmd('cycle-lesseqqgtr-relation-at-caret', 'Cycle Less-Equal-Greater Relation at Caret',
    'Cycle the less-equal-greater relation at the caret through \\lesseqqgtr and \\gtreqqless (adds \\usepackage{amssymb} when needed)',
    ['Less Equal Greater Cycle', 'Lesseqqgtr Gtreqqless Cycle', 'Gtreqqless Cycle'], runCycleLessEqQGtr),
  cmd('audit-lesseqqgtr-relation-notation', 'Audit Less-Equal-Greater Relation Notation',
    'Check math for pasted Unicode ⪋ ⪌, and spelled-out "lesseqqgtr" / "gtreqqless", with Jump buttons (read-only)',
    ['Unicode Less Equal Greater Check', 'Spelled Lesseqqgtr Check', 'Gtreqqless Check'], runAuditLessEqQGtr),
  cmd('insert-nleqq-relation', 'Insert Not-Less-Or-Double-Equal Relation',
    'Insert \\nleqq at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Not Double Less Or Equal Insert', 'Nleqq Insert', 'Negated Less Equal Equal Insert'], runInsertNotLeqQ),
  cmd('cycle-nleqq-relation-at-caret', 'Cycle Not Double Less/Greater-Or-Equal Relation at Caret',
    'Cycle the negated double less/greater-or-equal relation at the caret through \\nleqq and \\ngeqq (adds \\usepackage{amssymb} when needed)',
    ['Not Double Less Or Equal Cycle', 'Nleqq Ngeqq Cycle', 'Ngeqq Cycle'], runCycleNotLeqQ),
  cmd('audit-nleqq-relation-notation', 'Audit Not Double Less/Greater-Or-Equal Relation Notation',
    'Check math for spelled-out "nleqq" / "ngeqq", with Jump buttons (read-only)',
    ['Spelled Nleqq Check', 'Ngeqq Notation Check', 'Negated Double Equal Check'], runAuditNotLeqQ),
  cmd('insert-oiiint-operator', 'Insert Triple Contour Integral',
    'Insert \\oiiint at the caret (replacing the selection; in $...$ outside math)',
    ['Triple Contour Integral Insert', 'Oiiint Insert', 'Volume Integral Insert'], runInsertTripleContour),
  cmd('cycle-oiiint-at-caret', 'Cycle Triple Contour Integral at Caret',
    'Cycle the contour integral at the caret through \\oiiint, \\oiint, and \\oint',
    ['Triple Contour Integral Cycle', 'Oiiint Oiint Cycle', 'Contour Integral Cycle'], runCycleTripleContour),
  cmd('audit-oiiint-notation', 'Audit Triple Contour Integral Notation',
    'Check math for pasted Unicode ∰, and spelled-out "oiiint", with Jump buttons (read-only)',
    ['Unicode Triple Contour Check', 'Spelled Oiiint Check', 'Volume Integral Check'], runAuditTripleContour),
]);

export const methods = {};
