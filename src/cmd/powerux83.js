// Power-user UI/UX wave 83 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. Top & bottom symbol notation ergonomics (src/ui/topbot83.js)
// 2. Division sign notation ergonomics (src/ui/div83.js)
// 3. Much less & much greater notation ergonomics (src/ui/muchcmp83.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertTopEdits, cycleTopBotEdits, openTopBotAudit } from '../ui/topbot83.js';
import { insertDivEdits, cycleDivEdits, openDivAudit } from '../ui/div83.js';
import { insertMuchLessEdits, cycleMuchCmpEdits, openMuchCmpAudit } from '../ui/muchcmp83.js';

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

// ---- 1. Top & bottom symbols ---------------------------------------------------------------------

function runInsertTop(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertTopEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-top-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\top.');
  return true;
}

function runCycleTopBot(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleTopBotEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a top or bottom symbol such as \\top or \\bot.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-topbot-at-caret', res.pos)) return false;
  toast(app, 'Top / bottom symbol: ' + res.from + ' \u2192 ' + res.to + '.');
  return true;
}

function runAuditTopBot(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openTopBotAudit(app, ctx.f);
}

// ---- 2. Division sign ----------------------------------------------------------------------------

function runInsertDiv(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertDivEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-division-sign', null, res.sel)) return false;
  toast(app, 'Inserted \\div.');
  return true;
}

function runCycleDiv(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleDivEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a division sign such as \\div, \\boldsymbol{\\div} or \\mathbf{\\div}.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-division-at-caret', res.pos)) return false;
  toast(app, 'Division sign: ' + res.from + ' \u2192 ' + res.to + (res.addedAms ? ' (added \\usepackage{amsmath})' : '') + '.');
  return true;
}

function runAuditDiv(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openDivAudit(app, ctx.f);
}

// ---- 3. Much less & much greater -----------------------------------------------------------------

function runInsertMuchLess(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertMuchLessEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-much-less', null, res.sel)) return false;
  toast(app, 'Inserted \\ll.');
  return true;
}

function runCycleMuchCmp(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleMuchCmpEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a much less or much greater relation such as \\ll, \\lll, \\gg or \\ggg.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-muchcmp-at-caret', res.pos)) return false;
  toast(app, 'Much less / much greater: ' + res.from + ' \u2192 ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditMuchCmp(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openMuchCmpAudit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-top-symbol', 'Insert Top Symbol',
    'Insert \\top at the caret (replacing the selection; in $...$ outside math)',
    ['Top Symbol Insert', 'Verum Symbol Insert', 'Transpose Symbol Insert'], runInsertTop),
  cmd('cycle-topbot-at-caret', 'Cycle Top / Bottom Symbol at Caret',
    'Cycle the top or bottom symbol at the caret between \\top and \\bot',
    ['Top Symbol Cycle', 'Bottom Symbol Cycle', 'Top Bottom Toggle'], runCycleTopBot),
  cmd('audit-topbot-notation', 'Audit Top & Bottom Notation',
    'Check math for pasted Unicode \u22a4, a superscript letter "T" used as a transpose, and spelled-out "transpose" / "top symbol" / "bottom symbol", with Jump buttons (read-only)',
    ['Superscript T Transpose Check', 'Unicode Top Symbol Check', 'Spelled Transpose Check'], runAuditTopBot),
  cmd('insert-division-sign', 'Insert Division Sign',
    'Insert \\div at the caret (replacing the selection; in $...$ outside math)',
    ['Division Sign Insert', 'Divided By Symbol Insert', 'Obelus Insert'], runInsertDiv),
  cmd('cycle-division-at-caret', 'Cycle Division Sign Style at Caret',
    'Cycle the division sign at the caret through \\div, \\boldsymbol{\\div} and \\mathbf{\\div} (adds \\usepackage{amsmath} when needed)',
    ['Division Sign Style Cycle', 'Bold Division Sign Cycle', 'Division Sign Weight Cycle'], runCycleDiv),
  cmd('audit-division-notation', 'Audit Division Sign Notation',
    'Check math for pasted Unicode \u00f7 and spelled-out "divided by" / "division sign", with Jump buttons (read-only)',
    ['Unicode Division Sign Check', 'Spelled Divided By Check', 'Obelus Consistency Check'], runAuditDiv),
  cmd('insert-much-less', 'Insert Much-Less-Than',
    'Insert \\ll at the caret (replacing the selection; in $...$ outside math)',
    ['Much Less Than Insert', 'Much Smaller Relation Insert', 'Double Less Insert'], runInsertMuchLess),
  cmd('cycle-muchcmp-at-caret', 'Cycle Much Less / Much Greater at Caret',
    'Cycle the much less or much greater relation at the caret through \\ll, \\lll, \\gg and \\ggg (adds \\usepackage{amssymb} when needed)',
    ['Much Less Cycle', 'Much Greater Cycle', 'Much Less Greater Cycle'], runCycleMuchCmp),
  cmd('audit-muchcmp-notation', 'Audit Much Less & Much Greater Notation',
    'Check math for ASCII "<<" / ">>", pasted Unicode \u226a \u226b \u22d8 \u22d9, and spelled-out "much less" / "much greater" / "much smaller" / "much larger", with Jump buttons (read-only)',
    ['ASCII Much Less Check', 'Unicode Much Greater Check', 'Spelled Much Less Check'], runAuditMuchCmp),
]);

export const methods = {};
