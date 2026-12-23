// Power-user UI/UX wave 88 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. Semidirect product operator notation ergonomics (src/ui/semidirect88.js)
// 2. Smile & frown symbol notation ergonomics (src/ui/smile88.js)
// 3. Wreath product & amalgamation operator notation ergonomics (src/ui/wreath88.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertLtimesEdits, cycleSemidirectEdits, openSemidirectAudit } from '../ui/semidirect88.js';
import { insertSmileEdits, cycleSmileEdits, openSmileAudit } from '../ui/smile88.js';
import { insertWrEdits, cycleWreathEdits, openWreathAudit } from '../ui/wreath88.js';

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


// ---- 1. Semidirect product operators -------------------------------------------------------------

function runInsertLtimes(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertLtimesEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-left-semidirect-product', null, res.sel)) return false;
  toast(app, 'Inserted \\ltimes' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleSemidirect(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleSemidirectEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a semidirect product operator such as \\ltimes, \\rtimes, \\leftthreetimes or \\rightthreetimes.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-semidirect-product-at-caret', res.pos)) return false;
  toast(app, 'Semidirect product operator: ' + res.from + ' \u2192 ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditSemidirect(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openSemidirectAudit(app, ctx.f);
}

// ---- 2. Smile & frown ----------------------------------------------------------------------------

function runInsertSmile(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertSmileEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-smile', null, res.sel)) return false;
  toast(app, 'Inserted \\smile.');
  return true;
}

function runCycleSmile(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleSmileEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a smile or frown symbol such as \\smile or \\frown.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-smile-frown-at-caret', res.pos)) return false;
  toast(app, 'Smile / frown: ' + res.from + ' \u2192 ' + res.to + '.');
  return true;
}

function runAuditSmile(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openSmileAudit(app, ctx.f);
}

// ---- 3. Wreath product & amalgamation ------------------------------------------------------------

function runInsertWr(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertWrEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-wreath-product', null, res.sel)) return false;
  toast(app, 'Inserted \\wr.');
  return true;
}

function runCycleWreath(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleWreathEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a wreath product or amalgamation operator such as \\wr or \\amalg.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-wreath-amalgamation-at-caret', res.pos)) return false;
  toast(app, 'Wreath product / amalgamation: ' + res.from + ' \u2192 ' + res.to + '.');
  return true;
}

function runAuditWreath(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openWreathAudit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-left-semidirect-product', 'Insert Left Semidirect Product',
    'Insert \\ltimes at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Left Semidirect Product Insert', 'Semidirect Product Insert', 'Ltimes Insert'], runInsertLtimes),
  cmd('cycle-semidirect-product-at-caret', 'Cycle Semidirect Product Operator at Caret',
    'Cycle the semidirect product operator at the caret through \\ltimes, \\rtimes, \\leftthreetimes and \\rightthreetimes (adds \\usepackage{amssymb} when needed)',
    ['Semidirect Product Cycle', 'Left Right Times Cycle', 'Three Times Operator Cycle'], runCycleSemidirect),
  cmd('audit-semidirect-product-notation', 'Audit Semidirect Product Notation',
    'Check math for pasted Unicode \u22c9 \u22ca \u22cb \u22cc, and spelled-out "ltimes" / "rtimes" / "leftthreetimes" / "rightthreetimes" / "semidirect product", with Jump buttons (read-only)',
    ['Unicode Semidirect Product Check', 'Spelled Semidirect Product Check', 'Ltimes Rtimes Check'], runAuditSemidirect),
  cmd('insert-smile', 'Insert Smile',
    'Insert \\smile at the caret (replacing the selection; in $...$ outside math)',
    ['Smile Insert', 'Smile Symbol Insert', 'Smile Relation Insert'], runInsertSmile),
  cmd('cycle-smile-frown-at-caret', 'Cycle Smile / Frown at Caret',
    'Cycle the smile or frown symbol at the caret between \\smile and \\frown (leaves \\smallsmile and \\smallfrown alone)',
    ['Smile Frown Cycle', 'Frown Smile Cycle', 'Smile Symbol Cycle'], runCycleSmile),
  cmd('audit-smile-frown-notation', 'Audit Smile & Frown Notation',
    'Check math for pasted Unicode \u2323 \u2322, and spelled-out "smile" / "frown", with Jump buttons (read-only)',
    ['Unicode Smile Check', 'Unicode Frown Check', 'Spelled Smile Frown Check'], runAuditSmile),
  cmd('insert-wreath-product', 'Insert Wreath Product',
    'Insert \\wr at the caret (replacing the selection; in $...$ outside math)',
    ['Wreath Product Insert', 'Wreath Insert', 'Wr Insert'], runInsertWr),
  cmd('cycle-wreath-amalgamation-at-caret', 'Cycle Wreath Product / Amalgamation at Caret',
    'Cycle the wreath product or amalgamation operator at the caret between \\wr and \\amalg',
    ['Wreath Product Cycle', 'Amalgamation Cycle', 'Wr Amalg Cycle'], runCycleWreath),
  cmd('audit-wreath-amalgamation-notation', 'Audit Wreath Product & Amalgamation Notation',
    'Check math for pasted Unicode \u2240 \u2a3f, and spelled-out "wreath product" / "amalg" / "amalgamation", with Jump buttons (read-only)',
    ['Unicode Wreath Product Check', 'Spelled Wreath Product Check', 'Amalgamation Check'], runAuditWreath),
]);

export const methods = {};
