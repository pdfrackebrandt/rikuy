// Power-user UI/UX wave 87 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. Boxed operator notation ergonomics (src/ui/boxed87.js)
// 2. Square cup & square cap notation ergonomics (src/ui/sqcup87.js)
// 3. Squiggly arrow notation ergonomics (src/ui/squig87.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertBoxPlusEdits, cycleBoxedEdits, openBoxedAudit } from '../ui/boxed87.js';
import { insertSqcupEdits, cycleSqcupEdits, openSqcupAudit } from '../ui/sqcup87.js';
import { insertSquigarrowEdits, cycleSquigarrowEdits, openSquigarrowAudit } from '../ui/squig87.js';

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


// ---- 1. Boxed operators --------------------------------------------------------------------------

function runInsertBoxPlus(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertBoxPlusEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-boxed-plus', null, res.sel)) return false;
  toast(app, 'Inserted \\boxplus' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleBoxed(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleBoxedEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a boxed operator such as \\boxplus, \\boxminus, \\boxtimes or \\boxdot.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-boxed-operator-at-caret', res.pos)) return false;
  toast(app, 'Boxed operator: ' + res.from + ' \u2192 ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditBoxed(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openBoxedAudit(app, ctx.f);
}

// ---- 2. Square cup & square cap ------------------------------------------------------------------

function runInsertSqcup(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertSqcupEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-square-cup', null, res.sel)) return false;
  toast(app, 'Inserted \\sqcup.');
  return true;
}

function runCycleSqcup(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleSqcupEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a square cup or square cap such as \\sqcup or \\sqcap.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-square-cup-cap-at-caret', res.pos)) return false;
  toast(app, 'Square cup / square cap: ' + res.from + ' \u2192 ' + res.to + '.');
  return true;
}

function runAuditSqcup(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openSqcupAudit(app, ctx.f);
}

// ---- 3. Squiggly arrows --------------------------------------------------------------------------

function runInsertSquigarrow(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertSquigarrowEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-right-squiggly-arrow', null, res.sel)) return false;
  toast(app, 'Inserted \\rightsquigarrow' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleSquigarrow(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleSquigarrowEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a squiggly arrow such as \\rightsquigarrow, \\leftrightsquigarrow or \\leadsto.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-squiggly-arrow-at-caret', res.pos)) return false;
  toast(app, 'Squiggly arrow: ' + res.from + ' \u2192 ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditSquigarrow(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openSquigarrowAudit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-boxed-plus', 'Insert Boxed Plus',
    'Insert \\boxplus at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Boxed Plus Insert', 'Boxed Operator Insert', 'Box Plus Insert'], runInsertBoxPlus),
  cmd('cycle-boxed-operator-at-caret', 'Cycle Boxed Operator at Caret',
    'Cycle the boxed operator at the caret through \\boxplus, \\boxminus, \\boxtimes and \\boxdot (adds \\usepackage{amssymb} when needed)',
    ['Boxed Plus Minus Cycle', 'Box Times Box Dot Cycle', 'Boxed Operator Cycle'], runCycleBoxed),
  cmd('audit-boxed-operator-notation', 'Audit Boxed Operator Notation',
    'Check math for pasted Unicode \u229E \u229F \u22A0 \u22A1, and spelled-out "boxplus" / "boxminus" / "boxtimes" / "boxdot", with Jump buttons (read-only)',
    ['Unicode Boxed Plus Check', 'Spelled Boxed Operator Check', 'Box Times Check'], runAuditBoxed),
  cmd('insert-square-cup', 'Insert Square Cup',
    'Insert \\sqcup at the caret (replacing the selection; in $...$ outside math)',
    ['Square Cup Insert', 'Square Union Insert', 'Sqcup Insert'], runInsertSqcup),
  cmd('cycle-square-cup-cap-at-caret', 'Cycle Square Cup / Square Cap at Caret',
    'Cycle the square cup or square cap at the caret between \\sqcup and \\sqcap (leaves \\bigsqcup alone)',
    ['Square Cup Cap Cycle', 'Square Union Intersection Cycle', 'Sqcup Sqcap Cycle'], runCycleSqcup),
  cmd('audit-square-cup-cap-notation', 'Audit Square Cup & Square Cap Notation',
    'Check math for pasted Unicode \u2294 \u2293, and spelled-out "sqcup" / "sqcap" / "square cup" / "square cap", with Jump buttons (read-only)',
    ['Unicode Square Cup Check', 'Unicode Square Cap Check', 'Spelled Square Cup Check'], runAuditSqcup),
  cmd('insert-right-squiggly-arrow', 'Insert Right Squiggly Arrow',
    'Insert \\rightsquigarrow at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Right Squiggly Arrow Insert', 'Squiggly Arrow Insert', 'Rightsquigarrow Insert'], runInsertSquigarrow),
  cmd('cycle-squiggly-arrow-at-caret', 'Cycle Squiggly Arrow at Caret',
    'Cycle the squiggly arrow at the caret through \\rightsquigarrow, \\leftrightsquigarrow and \\leadsto (adds \\usepackage{amssymb} when needed)',
    ['Squiggly Arrow Cycle', 'Leadsto Cycle', 'Left Right Squiggly Arrow Cycle'], runCycleSquigarrow),
  cmd('audit-squiggly-arrow-notation', 'Audit Squiggly Arrow Notation',
    'Check math for pasted Unicode \u219D \u21DD \u21AD, and spelled-out "rightsquigarrow" / "leftrightsquigarrow" / "leadsto" / "squiggly arrow", with Jump buttons (read-only)',
    ['Unicode Squiggly Arrow Check', 'Spelled Squiggly Arrow Check', 'Leadsto Check'], runAuditSquigarrow),
]);

export const methods = {};
