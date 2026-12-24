// Power-user UI/UX wave 124 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. Right normal subgroup operator notation ergonomics (src/ui/rhd124.js)
// 2. Left normal subgroup or equal operator notation ergonomics (src/ui/unlhd124.js)
// 3. Right normal subgroup or equal operator notation ergonomics (src/ui/unrhd124.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertRhd124Edits, cycleRhd124Edits, openRhd124Audit } from '../ui/rhd124.js';
import { insertUnlhd124Edits, cycleUnlhd124Edits, openUnlhd124Audit } from '../ui/unlhd124.js';
import { insertUnrhd124Edits, cycleUnrhd124Edits, openUnrhd124Audit } from '../ui/unrhd124.js';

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









// ---- 1. Right Normal Subgroup Operator --------------------

function runInsertRhd124(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertRhd124Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-right-normal-subgroup-operator', null, res.sel)) return false;
  toast(app, 'Inserted \\rhd' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleRhd124(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleRhd124Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a right normal subgroup operator such as \\rhd or \\triangleright.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-right-normal-subgroup-operator-at-caret', res.pos)) return false;
  toast(app, 'Right Normal Subgroup: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditRhd124(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openRhd124Audit(app, ctx.f);
}


// ---- 2. Left Normal Subgroup Or Equal Operator --------------------

function runInsertUnlhd124(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertUnlhd124Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-left-normal-subgroup-or-equal-operator', null, res.sel)) return false;
  toast(app, 'Inserted \\unlhd' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleUnlhd124(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleUnlhd124Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a left normal subgroup or equal operator such as \\unlhd or \\trianglelefteq.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-left-normal-subgroup-or-equal-operator-at-caret', res.pos)) return false;
  toast(app, 'Left Normal Subgroup Or Equal: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditUnlhd124(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openUnlhd124Audit(app, ctx.f);
}


// ---- 3. Right Normal Subgroup Or Equal Operator --------------------

function runInsertUnrhd124(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertUnrhd124Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-right-normal-subgroup-or-equal-operator', null, res.sel)) return false;
  toast(app, 'Inserted \\unrhd' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleUnrhd124(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleUnrhd124Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a right normal subgroup or equal operator such as \\unrhd or \\trianglerighteq.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-right-normal-subgroup-or-equal-operator-at-caret', res.pos)) return false;
  toast(app, 'Right Normal Subgroup Or Equal: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditUnrhd124(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openUnrhd124Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-right-normal-subgroup-operator', 'Insert Right Normal Subgroup Operator',
    'Insert \\rhd at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Rhd Insert', 'Right Normal Subgroup Insert', 'Contains As Normal Subgroup Insert'], runInsertRhd124),
  cmd('cycle-right-normal-subgroup-operator-at-caret', 'Cycle Right Normal Subgroup Operator at Caret',
    'Cycle the right normal subgroup operator at the caret between \\rhd and \\triangleright (adds \\usepackage{amssymb} when needed)',
    ['Rhd Triangleright Cycle', 'Right Normal Subgroup Cycle', 'Contains As Normal Subgroup Cycle'], runCycleRhd124),
  cmd('audit-right-normal-subgroup-operator-notation', 'Audit Right Normal Subgroup Operator Notation',
    'Check math for pasted Unicode ⊳, and spelled-out "rhd" / "right normal subgroup" / "contains as normal subgroup", with Jump buttons (read-only)',
    ['Unicode Right Normal Subgroup Check', 'Spelled Right Normal Subgroup Check', 'Rhd Check'], runAuditRhd124),
  cmd('insert-left-normal-subgroup-or-equal-operator', 'Insert Left Normal Subgroup Or Equal Operator',
    'Insert \\unlhd at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Unlhd Insert', 'Left Normal Subgroup Or Equal Insert', 'Normal Subgroup Or Equal Insert'], runInsertUnlhd124),
  cmd('cycle-left-normal-subgroup-or-equal-operator-at-caret', 'Cycle Left Normal Subgroup Or Equal Operator at Caret',
    'Cycle the left normal subgroup or equal operator at the caret between \\unlhd and \\trianglelefteq (adds \\usepackage{amssymb} when needed)',
    ['Unlhd Trianglelefteq Cycle', 'Left Normal Subgroup Or Equal Cycle', 'Normal Subgroup Or Equal Cycle'], runCycleUnlhd124),
  cmd('audit-left-normal-subgroup-or-equal-operator-notation', 'Audit Left Normal Subgroup Or Equal Operator Notation',
    'Check math for pasted Unicode ⊴, and spelled-out "unlhd" / "normal subgroup or equal" / "left normal subgroup or equal", with Jump buttons (read-only)',
    ['Unicode Left Normal Subgroup Or Equal Check', 'Spelled Left Normal Subgroup Or Equal Check', 'Unlhd Check'], runAuditUnlhd124),
  cmd('insert-right-normal-subgroup-or-equal-operator', 'Insert Right Normal Subgroup Or Equal Operator',
    'Insert \\unrhd at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Unrhd Insert', 'Right Normal Subgroup Or Equal Insert', 'Contains As Normal Subgroup Or Equal Insert'], runInsertUnrhd124),
  cmd('cycle-right-normal-subgroup-or-equal-operator-at-caret', 'Cycle Right Normal Subgroup Or Equal Operator at Caret',
    'Cycle the right normal subgroup or equal operator at the caret between \\unrhd and \\trianglerighteq (adds \\usepackage{amssymb} when needed)',
    ['Unrhd Trianglerighteq Cycle', 'Right Normal Subgroup Or Equal Cycle', 'Contains As Normal Subgroup Or Equal Cycle'], runCycleUnrhd124),
  cmd('audit-right-normal-subgroup-or-equal-operator-notation', 'Audit Right Normal Subgroup Or Equal Operator Notation',
    'Check math for pasted Unicode ⊵, and spelled-out "unrhd" / "right normal subgroup or equal" / "contains as normal subgroup or equal", with Jump buttons (read-only)',
    ['Unicode Right Normal Subgroup Or Equal Check', 'Spelled Right Normal Subgroup Or Equal Check', 'Unrhd Check'], runAuditUnrhd124),
]);

export const methods = {};
