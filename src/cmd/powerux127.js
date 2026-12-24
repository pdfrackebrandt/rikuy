// Power-user UI/UX wave 127 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. Neither less nor equal relation notation ergonomics (src/ui/nleq127.js)
// 2. Neither greater nor equal relation notation ergonomics (src/ui/ngeq127.js)
// 3. Circled dash operator notation ergonomics (src/ui/circleddash127.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertNleq127Edits, cycleNleq127Edits, openNleq127Audit } from '../ui/nleq127.js';
import { insertNgeq127Edits, cycleNgeq127Edits, openNgeq127Audit } from '../ui/ngeq127.js';
import { insertCircleddash127Edits, cycleCircleddash127Edits, openCircleddash127Audit } from '../ui/circleddash127.js';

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












// ---- 1. Neither Less Nor Equal Relation --------------------

function runInsertNleq127(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertNleq127Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-neither-less-nor-equal-relation', null, res.sel)) return false;
  toast(app, 'Inserted \\nleq' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleNleq127(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleNleq127Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a neither less nor equal relation such as \\nleq or \\nleqslant.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-neither-less-nor-equal-relation-at-caret', res.pos)) return false;
  toast(app, 'Neither Less Nor Equal Relation: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditNleq127(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openNleq127Audit(app, ctx.f);
}


// ---- 2. Neither Greater Nor Equal Relation --------------------

function runInsertNgeq127(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertNgeq127Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-neither-greater-nor-equal-relation', null, res.sel)) return false;
  toast(app, 'Inserted \\ngeq' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleNgeq127(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleNgeq127Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a neither greater nor equal relation such as \\ngeq or \\ngeqslant.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-neither-greater-nor-equal-relation-at-caret', res.pos)) return false;
  toast(app, 'Neither Greater Nor Equal Relation: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditNgeq127(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openNgeq127Audit(app, ctx.f);
}


// ---- 3. Circled Dash Operator --------------------

function runInsertCircleddash127(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertCircleddash127Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-circled-dash-operator', null, res.sel)) return false;
  toast(app, 'Inserted \\circleddash' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleCircleddash127(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleCircleddash127Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a circled dash operator such as \\circleddash or \\ominus.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-circled-dash-operator-at-caret', res.pos)) return false;
  toast(app, 'Circled Dash Operator: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditCircleddash127(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openCircleddash127Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-neither-less-nor-equal-relation', 'Insert Neither Less Nor Equal Relation',
    'Insert \\nleq at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Nleq Insert', 'Neither Less Nor Equal Insert', 'Not Less Or Equal Insert'], runInsertNleq127),
  cmd('cycle-neither-less-nor-equal-relation-at-caret', 'Cycle Neither Less Nor Equal Relation at Caret',
    'Cycle the neither less nor equal relation at the caret between \\nleq and \\nleqslant (adds \\usepackage{amssymb} when needed)',
    ['Nleq Nleqslant Cycle', 'Neither Less Nor Equal Cycle', 'Not Less Or Equal Cycle'], runCycleNleq127),
  cmd('audit-neither-less-nor-equal-relation-notation', 'Audit Neither Less Nor Equal Relation Notation',
    'Check math for pasted Unicode ≰, and spelled-out "nleq" / "neither less nor equal" / "not less or equal", with Jump buttons (read-only)',
    ['Unicode Neither Less Nor Equal Check', 'Spelled Neither Less Nor Equal Check', 'Nleq Check'], runAuditNleq127),
  cmd('insert-neither-greater-nor-equal-relation', 'Insert Neither Greater Nor Equal Relation',
    'Insert \\ngeq at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Ngeq Insert', 'Neither Greater Nor Equal Insert', 'Not Greater Or Equal Insert'], runInsertNgeq127),
  cmd('cycle-neither-greater-nor-equal-relation-at-caret', 'Cycle Neither Greater Nor Equal Relation at Caret',
    'Cycle the neither greater nor equal relation at the caret between \\ngeq and \\ngeqslant (adds \\usepackage{amssymb} when needed)',
    ['Ngeq Ngeqslant Cycle', 'Neither Greater Nor Equal Cycle', 'Not Greater Or Equal Cycle'], runCycleNgeq127),
  cmd('audit-neither-greater-nor-equal-relation-notation', 'Audit Neither Greater Nor Equal Relation Notation',
    'Check math for pasted Unicode ≱, and spelled-out "ngeq" / "neither greater nor equal" / "not greater or equal", with Jump buttons (read-only)',
    ['Unicode Neither Greater Nor Equal Check', 'Spelled Neither Greater Nor Equal Check', 'Ngeq Check'], runAuditNgeq127),
  cmd('insert-circled-dash-operator', 'Insert Circled Dash Operator',
    'Insert \\circleddash at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Circleddash Insert', 'Circled Dash Insert', 'Circled Minus Dash Insert'], runInsertCircleddash127),
  cmd('cycle-circled-dash-operator-at-caret', 'Cycle Circled Dash Operator at Caret',
    'Cycle the circled dash operator at the caret between \\circleddash and \\ominus (adds \\usepackage{amssymb} when needed)',
    ['Circleddash Ominus Cycle', 'Circled Dash Cycle', 'Circled Minus Dash Cycle'], runCycleCircleddash127),
  cmd('audit-circled-dash-operator-notation', 'Audit Circled Dash Operator Notation',
    'Check math for pasted Unicode ⊝, and spelled-out "circleddash" / "circled dash" / "circled minus dash", with Jump buttons (read-only)',
    ['Unicode Circled Dash Check', 'Spelled Circled Dash Check', 'Circleddash Check'], runAuditCircleddash127),
]);

export const methods = {};
