// Power-user UI/UX wave 272 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. text marvosym period symbol notation ergonomics (src/ui/textmvperiod272.js)
// 2. text marvosym plus symbol notation ergonomics (src/ui/textmvplus272.js)
// 3. text marvosym minus symbol notation ergonomics (src/ui/textmvminus272.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertTextmvperiod272Edits, cycleTextmvperiod272Edits, openTextmvperiod272Audit } from '../ui/textmvperiod272.js';
import { insertTextmvplus272Edits, cycleTextmvplus272Edits, openTextmvplus272Audit } from '../ui/textmvplus272.js';
import { insertTextmvminus272Edits, cycleTextmvminus272Edits, openTextmvminus272Audit } from '../ui/textmvminus272.js';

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
















// ---- 1. Text Marvosym Period Symbol --------------------

function runInsertTextmvperiod272(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertTextmvperiod272Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-text-marvosym-period-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\textMVPeriod' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleTextmvperiod272(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleTextmvperiod272Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a text marvosym period symbol such as \\textMVPeriod or \\textMVComma.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-text-marvosym-period-symbol-at-caret', res.pos)) return false;
  toast(app, 'Text Marvosym Period Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditTextmvperiod272(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openTextmvperiod272Audit(app, ctx.f);
}


// ---- 2. Text Marvosym Plus Symbol --------------------

function runInsertTextmvplus272(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertTextmvplus272Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-text-marvosym-plus-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\textMVPlus' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleTextmvplus272(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleTextmvplus272Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a text marvosym plus symbol such as \\textMVPlus or \\textMVMinus.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-text-marvosym-plus-symbol-at-caret', res.pos)) return false;
  toast(app, 'Text Marvosym Plus Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditTextmvplus272(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openTextmvplus272Audit(app, ctx.f);
}


// ---- 3. Text Marvosym Minus Symbol --------------------

function runInsertTextmvminus272(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertTextmvminus272Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-text-marvosym-minus-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\textMVMinus' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleTextmvminus272(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleTextmvminus272Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a text marvosym minus symbol such as \\textMVMinus or \\textMVPlus.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-text-marvosym-minus-symbol-at-caret', res.pos)) return false;
  toast(app, 'Text Marvosym Minus Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditTextmvminus272(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openTextmvminus272Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-text-marvosym-period-symbol', 'Insert Text Marvosym Period Symbol',
    'Insert \\textMVPeriod at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['textMVPeriod Insert', 'Text Marvosym Period Symbol Insert', 'textMVPeriod Insert'], runInsertTextmvperiod272),
  cmd('cycle-text-marvosym-period-symbol-at-caret', 'Cycle Text Marvosym Period Symbol at Caret',
    'Cycle the text marvosym period symbol at the caret between \\textMVPeriod and \\textMVComma (adds \\usepackage{amssymb} when needed)',
    ['textMVPeriod textMVComma Cycle', 'Text Marvosym Period Symbol Cycle', 'textMVPeriod Cycle'], runCycleTextmvperiod272),
  cmd('audit-text-marvosym-period-symbol-notation', 'Audit Text Marvosym Period Symbol Notation',
    'Check math for pasted Unicode ., and spelled-out "text marvosym period symbol" / "text marvosym period", with Jump buttons (read-only)',
    ['Unicode Text Marvosym Period Symbol Check', 'Spelled Text Marvosym Period Symbol Check', 'textMVPeriod Check'], runAuditTextmvperiod272),
  cmd('insert-text-marvosym-plus-symbol', 'Insert Text Marvosym Plus Symbol',
    'Insert \\textMVPlus at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['textMVPlus Insert', 'Text Marvosym Plus Symbol Insert', 'textMVPlus Insert'], runInsertTextmvplus272),
  cmd('cycle-text-marvosym-plus-symbol-at-caret', 'Cycle Text Marvosym Plus Symbol at Caret',
    'Cycle the text marvosym plus symbol at the caret between \\textMVPlus and \\textMVMinus (adds \\usepackage{amssymb} when needed)',
    ['textMVPlus textMVMinus Cycle', 'Text Marvosym Plus Symbol Cycle', 'textMVPlus Cycle'], runCycleTextmvplus272),
  cmd('audit-text-marvosym-plus-symbol-notation', 'Audit Text Marvosym Plus Symbol Notation',
    'Check math for pasted Unicode +, and spelled-out "text marvosym plus symbol" / "text marvosym plus", with Jump buttons (read-only)',
    ['Unicode Text Marvosym Plus Symbol Check', 'Spelled Text Marvosym Plus Symbol Check', 'textMVPlus Check'], runAuditTextmvplus272),
  cmd('insert-text-marvosym-minus-symbol', 'Insert Text Marvosym Minus Symbol',
    'Insert \\textMVMinus at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['textMVMinus Insert', 'Text Marvosym Minus Symbol Insert', 'textMVMinus Insert'], runInsertTextmvminus272),
  cmd('cycle-text-marvosym-minus-symbol-at-caret', 'Cycle Text Marvosym Minus Symbol at Caret',
    'Cycle the text marvosym minus symbol at the caret between \\textMVMinus and \\textMVPlus (adds \\usepackage{amssymb} when needed)',
    ['textMVMinus textMVPlus Cycle', 'Text Marvosym Minus Symbol Cycle', 'textMVMinus Cycle'], runCycleTextmvminus272),
  cmd('audit-text-marvosym-minus-symbol-notation', 'Audit Text Marvosym Minus Symbol Notation',
    'Check math for pasted Unicode -, and spelled-out "text marvosym minus symbol" / "text marvosym minus", with Jump buttons (read-only)',
    ['Unicode Text Marvosym Minus Symbol Check', 'Spelled Text Marvosym Minus Symbol Check', 'textMVMinus Check'], runAuditTextmvminus272),
]);

export const methods = {};
