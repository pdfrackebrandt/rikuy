// Power-user UI/UX wave 169 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. angle sign symbol notation ergonomics (src/ui/anglesign169.js)
// 2. multiplication dot symbol notation ergonomics (src/ui/multdot169.js)
// 3. to top symbol notation ergonomics (src/ui/totop169.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertAnglesign169Edits, cycleAnglesign169Edits, openAnglesign169Audit } from '../ui/anglesign169.js';
import { insertMultdot169Edits, cycleMultdot169Edits, openMultdot169Audit } from '../ui/multdot169.js';
import { insertTotop169Edits, cycleTotop169Edits, openTotop169Audit } from '../ui/totop169.js';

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
















// ---- 1. Angle Sign Symbol --------------------

function runInsertAnglesign169(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertAnglesign169Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-angle-sign-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\AngleSign' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleAnglesign169(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleAnglesign169Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a angle sign symbol such as \\AngleSign or \\Anglesign.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-angle-sign-symbol-at-caret', res.pos)) return false;
  toast(app, 'Angle Sign Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditAnglesign169(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openAnglesign169Audit(app, ctx.f);
}


// ---- 2. Multiplication Dot Symbol --------------------

function runInsertMultdot169(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertMultdot169Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-multiplication-dot-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\MultiplicationDot' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleMultdot169(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleMultdot169Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a multiplication dot symbol such as \\MultiplicationDot or \\Squaredot.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-multiplication-dot-symbol-at-caret', res.pos)) return false;
  toast(app, 'Multiplication Dot Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditMultdot169(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openMultdot169Audit(app, ctx.f);
}


// ---- 3. To Top Symbol --------------------

function runInsertTotop169(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertTotop169Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-to-top-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\ToTop' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleTotop169(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleTotop169Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on an to top symbol such as \\ToTop or \\ToBottom.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-to-top-symbol-at-caret', res.pos)) return false;
  toast(app, 'To Top Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditTotop169(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openTotop169Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-angle-sign-symbol', 'Insert Angle Sign Symbol',
    'Insert \\AngleSign at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['AngleSign Insert', 'Angle Sign Symbol Insert', 'AngleSign Insert'], runInsertAnglesign169),
  cmd('cycle-angle-sign-symbol-at-caret', 'Cycle Angle Sign Symbol at Caret',
    'Cycle the angle sign symbol at the caret between \\AngleSign and \\Anglesign (adds \\usepackage{amssymb} when needed)',
    ['AngleSign Anglesign Cycle', 'Angle Sign Symbol Cycle', 'AngleSign Cycle'], runCycleAnglesign169),
  cmd('audit-angle-sign-symbol-notation', 'Audit Angle Sign Symbol Notation',
    'Check math for pasted Unicode ∠, and spelled-out "angle sign symbol" / "angle sign", with Jump buttons (read-only)',
    ['Unicode Angle Sign Symbol Check', 'Spelled Angle Sign Symbol Check', 'AngleSign Check'], runAuditAnglesign169),
  cmd('insert-multiplication-dot-symbol', 'Insert Multiplication Dot Symbol',
    'Insert \\MultiplicationDot at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['MultiplicationDot Insert', 'Multiplication Dot Symbol Insert', 'MultiplicationDot Insert'], runInsertMultdot169),
  cmd('cycle-multiplication-dot-symbol-at-caret', 'Cycle Multiplication Dot Symbol at Caret',
    'Cycle the multiplication dot symbol at the caret between \\MultiplicationDot and \\Squaredot (adds \\usepackage{amssymb} when needed)',
    ['MultiplicationDot Squaredot Cycle', 'Multiplication Dot Symbol Cycle', 'MultiplicationDot Cycle'], runCycleMultdot169),
  cmd('audit-multiplication-dot-symbol-notation', 'Audit Multiplication Dot Symbol Notation',
    'Check math for pasted Unicode ⋅, and spelled-out "multiplication dot symbol" / "multiplication dot", with Jump buttons (read-only)',
    ['Unicode Multiplication Dot Symbol Check', 'Spelled Multiplication Dot Symbol Check', 'MultiplicationDot Check'], runAuditMultdot169),
  cmd('insert-to-top-symbol', 'Insert To Top Symbol',
    'Insert \\ToTop at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['ToTop Insert', 'To Top Symbol Insert', 'ToTop Insert'], runInsertTotop169),
  cmd('cycle-to-top-symbol-at-caret', 'Cycle To Top Symbol at Caret',
    'Cycle the to top symbol at the caret between \\ToTop and \\ToBottom (adds \\usepackage{amssymb} when needed)',
    ['ToTop ToBottom Cycle', 'To Top Symbol Cycle', 'ToTop Cycle'], runCycleTotop169),
  cmd('audit-to-top-symbol-notation', 'Audit To Top Symbol Notation',
    'Check math for pasted Unicode ⇈, and spelled-out "to top symbol" / "to top", with Jump buttons (read-only)',
    ['Unicode To Top Symbol Check', 'Spelled To Top Symbol Check', 'ToTop Check'], runAuditTotop169),
]);

export const methods = {};
