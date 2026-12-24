// Power-user UI/UX wave 121 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. Succession approximation relation notation ergonomics (src/ui/succapprox121.js)
// 2. Left normal subgroup operator notation ergonomics (src/ui/lhd121.js)
// 3. Open box symbol notation ergonomics (src/ui/openbox121.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertSuccapprox121Edits, cycleSuccapprox121Edits, openSuccapprox121Audit } from '../ui/succapprox121.js';
import { insertLhd121Edits, cycleLhd121Edits, openLhd121Audit } from '../ui/lhd121.js';
import { insertOpenbox121Edits, cycleOpenbox121Edits, openOpenbox121Audit } from '../ui/openbox121.js';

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






// ---- 1. Succession Approximation Relation --------------------

function runInsertSuccapprox121(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertSuccapprox121Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-succession-approximation-relation', null, res.sel)) return false;
  toast(app, 'Inserted \\succapprox' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleSuccapprox121(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleSuccapprox121Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a succession approximation relation such as \\succapprox or \\succ.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-succession-approximation-relation-at-caret', res.pos)) return false;
  toast(app, 'Succession Approximation: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditSuccapprox121(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openSuccapprox121Audit(app, ctx.f);
}


// ---- 2. Left Normal Subgroup Operator --------------------

function runInsertLhd121(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertLhd121Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-left-normal-subgroup-operator', null, res.sel)) return false;
  toast(app, 'Inserted \\lhd' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleLhd121(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleLhd121Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a left normal subgroup operator such as \\lhd or \\triangleleft.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-left-normal-subgroup-operator-at-caret', res.pos)) return false;
  toast(app, 'Left Normal Subgroup: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditLhd121(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openLhd121Audit(app, ctx.f);
}


// ---- 3. Open Box Symbol --------------------

function runInsertOpenbox121(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertOpenbox121Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-open-box-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\Box' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleOpenbox121(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleOpenbox121Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on an open box symbol such as \\Box or \\square.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-open-box-symbol-at-caret', res.pos)) return false;
  toast(app, 'Open Box: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditOpenbox121(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openOpenbox121Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-succession-approximation-relation', 'Insert Succession Approximation Relation',
    'Insert \\succapprox at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Succapprox Insert', 'Succession Approximation Insert', 'Succ Approx Insert'], runInsertSuccapprox121),
  cmd('cycle-succession-approximation-relation-at-caret', 'Cycle Succession Approximation Relation at Caret',
    'Cycle the succession approximation relation at the caret between \\succapprox and \\succ (adds \\usepackage{amssymb} when needed)',
    ['Succapprox Succ Cycle', 'Succession Approximation Cycle', 'Succ Approx Cycle'], runCycleSuccapprox121),
  cmd('audit-succession-approximation-relation-notation', 'Audit Succession Approximation Relation Notation',
    'Check math for pasted Unicode ≿, and spelled-out "succapprox" / "succession approximation" / "succ approx", with Jump buttons (read-only)',
    ['Unicode Succession Approximation Check', 'Spelled Succession Approximation Check', 'Succapprox Check'], runAuditSuccapprox121),
  cmd('insert-left-normal-subgroup-operator', 'Insert Left Normal Subgroup Operator',
    'Insert \\lhd at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Lhd Insert', 'Left Normal Subgroup Insert', 'Normal Subgroup Insert'], runInsertLhd121),
  cmd('cycle-left-normal-subgroup-operator-at-caret', 'Cycle Left Normal Subgroup Operator at Caret',
    'Cycle the left normal subgroup operator at the caret between \\lhd and \\triangleleft (adds \\usepackage{amssymb} when needed)',
    ['Lhd Triangleleft Cycle', 'Left Normal Subgroup Cycle', 'Normal Subgroup Cycle'], runCycleLhd121),
  cmd('audit-left-normal-subgroup-operator-notation', 'Audit Left Normal Subgroup Operator Notation',
    'Check math for pasted Unicode ⊲, and spelled-out "lhd" / "normal subgroup" / "left normal subgroup", with Jump buttons (read-only)',
    ['Unicode Left Normal Subgroup Check', 'Spelled Left Normal Subgroup Check', 'Lhd Check'], runAuditLhd121),
  cmd('insert-open-box-symbol', 'Insert Open Box Symbol',
    'Insert \\Box at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Box Insert', 'Open Box Insert', 'Hollow Square Insert'], runInsertOpenbox121),
  cmd('cycle-open-box-symbol-at-caret', 'Cycle Open Box Symbol at Caret',
    'Cycle the open box symbol at the caret between \\Box and \\square (adds \\usepackage{amssymb} when needed)',
    ['Box Square Cycle', 'Open Box Cycle', 'Hollow Square Cycle'], runCycleOpenbox121),
  cmd('audit-open-box-symbol-notation', 'Audit Open Box Symbol Notation',
    'Check math for pasted Unicode □, and spelled-out "open box" / "hollow square", with Jump buttons (read-only)',
    ['Unicode Open Box Check', 'Spelled Open Box Check', 'Hollow Square Check'], runAuditOpenbox121),
]);

export const methods = {};
