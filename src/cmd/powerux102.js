// Power-user UI/UX wave 102 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. Negated triangle left/right relation notation ergonomics (src/ui/ntrirel102.js)
// 2. Negated triangle left/right equal relation notation ergonomics (src/ui/ntrieq102.js)
// 3. Negated triangle family relation notation ergonomics (src/ui/ntrifam102.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertNtriangleleftEdits, cycleNTriRelEdits, openNTriRelAudit } from '../ui/ntrirel102.js';
import { insertNtrianglelefteqEdits, cycleNTriEqEdits, openNTriEqAudit } from '../ui/ntrieq102.js';
import { insertNtrianglerightEdits, cycleNTriFamEdits, openNTriFamAudit } from '../ui/ntrifam102.js';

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


// ---- 1. Negated Triangle Left/Right --------------------

function runInsertNTriRel(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertNtriangleleftEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-ntriangleleft-relation', null, res.sel)) return false;
  toast(app, 'Inserted \ntriangleleft' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleNTriRel(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleNTriRelEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a negated triangle left/right relation such as \\ntriangleleft or \\ntriangleright.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-ntriangleleft-relation-at-caret', res.pos)) return false;
  toast(app, 'Negated Triangle Left/Right: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditNTriRel(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openNTriRelAudit(app, ctx.f);
}

// ---- 2. Negated Triangle Left/Right Equal --------------------

function runInsertNTriEq(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertNtrianglelefteqEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-ntrianglelefteq-relation', null, res.sel)) return false;
  toast(app, 'Inserted \ntrianglelefteq' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleNTriEq(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleNTriEqEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a negated triangle left/right equal relation such as \\ntrianglelefteq or \\ntrianglerighteq.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-ntrianglelefteq-relation-at-caret', res.pos)) return false;
  toast(app, 'Negated Triangle Left/Right Equal: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditNTriEq(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openNTriEqAudit(app, ctx.f);
}

// ---- 3. Negated Triangle Family --------------------

function runInsertNTriFam(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertNtrianglerightEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-ntriangleright-relation', null, res.sel)) return false;
  toast(app, 'Inserted \ntriangleright' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleNTriFam(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleNTriFamEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a negated triangle relation such as \\ntriangleleft, \\ntrianglelefteq, \\ntriangleright, or \\ntrianglerighteq.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-ntriangle-family-relation-at-caret', res.pos)) return false;
  toast(app, 'Negated Triangle Family: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditNTriFam(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openNTriFamAudit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-ntriangleleft-relation', 'Insert Not-Triangle-Left Relation',
    'Insert \\ntriangleleft at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Negated Triangle Left Insert', 'Ntriangleleft Insert', 'Not Normal Subgroup Insert'], runInsertNTriRel),
  cmd('cycle-ntriangleleft-relation-at-caret', 'Cycle Negated Triangle Left/Right Relation at Caret',
    'Cycle the negated triangle left/right relation at the caret through \\ntriangleleft and \\ntriangleright (adds \\usepackage{amssymb} when needed)',
    ['Negated Triangle Left/Right Cycle', 'Ntriangleleft Ntriangleright Cycle', 'Ntriangleright Cycle'], runCycleNTriRel),
  cmd('audit-ntriangleleft-relation-notation', 'Audit Negated Triangle Left/Right Relation Notation',
    'Check math for pasted Unicode ⋪ ⋫, and spelled-out "ntriangleleft" / "ntriangleright", with Jump buttons (read-only)',
    ['Unicode Negated Triangle Check', 'Spelled Ntriangleleft Check', 'Ntriangleright Notation Check'], runAuditNTriRel),
  cmd('insert-ntrianglelefteq-relation', 'Insert Not-Triangle-Left-Or-Equal Relation',
    'Insert \\ntrianglelefteq at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Negated Triangle Left Equal Insert', 'Ntrianglelefteq Insert', 'Not Normal Subgroup Or Equal Insert'], runInsertNTriEq),
  cmd('cycle-ntrianglelefteq-relation-at-caret', 'Cycle Negated Triangle Left/Right Equal Relation at Caret',
    'Cycle the negated triangle left/right equal relation at the caret through \\ntrianglelefteq and \\ntrianglerighteq (adds \\usepackage{amssymb} when needed)',
    ['Negated Triangle Left/Right Equal Cycle', 'Ntrianglelefteq Ntrianglerighteq Cycle', 'Ntrianglerighteq Cycle'], runCycleNTriEq),
  cmd('audit-ntrianglelefteq-relation-notation', 'Audit Negated Triangle Left/Right Equal Relation Notation',
    'Check math for pasted Unicode ⋬ ⋭, and spelled-out "ntrianglelefteq" / "ntrianglerighteq", with Jump buttons (read-only)',
    ['Unicode Negated Triangle Equal Check', 'Spelled Ntrianglelefteq Check', 'Ntrianglerighteq Notation Check'], runAuditNTriEq),
  cmd('insert-ntriangleright-relation', 'Insert Not-Triangle-Right Relation',
    'Insert \\ntriangleright at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Negated Triangle Right Insert', 'Ntriangleright Insert', 'Does Not Contain As Normal Subgroup Insert'], runInsertNTriFam),
  cmd('cycle-ntriangle-family-relation-at-caret', 'Cycle Negated Triangle Family Relation at Caret',
    'Cycle the negated triangle relation at the caret through the negated non-equal and negated equal forms \\ntriangleleft, \\ntrianglelefteq, \\ntriangleright, and \\ntrianglerighteq (adds \\usepackage{amssymb} when needed)',
    ['Negated Triangle Family Cycle', 'Negated Triangle Equal And Non-Equal Cycle', 'Ntriangle Family Cycle'], runCycleNTriFam),
  cmd('audit-ntriangle-family-relation-notation', 'Audit Negated Triangle Family Relation Notation',
    'Check math for pasted Unicode ⋪ ⋫ ⋬ ⋭, and spelled-out "ntriangleleft" / "ntriangleright" / "ntrianglelefteq" / "ntrianglerighteq", with Jump buttons (read-only)',
    ['Unicode Negated Triangle Family Check', 'Spelled Negated Triangle Family Check', 'Negated Triangle Notation Check'], runAuditNTriFam),
]);

export const methods = {};
