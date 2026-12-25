// Power-user UI/UX wave 226 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. textcomp born symbol notation ergonomics (src/ui/textborn226.js)
// 2. textcomp died symbol notation ergonomics (src/ui/textdied226.js)
// 3. textcomp married symbol notation ergonomics (src/ui/textmarried226.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertTextborn226Edits, cycleTextborn226Edits, openTextborn226Audit } from '../ui/textborn226.js';
import { insertTextdied226Edits, cycleTextdied226Edits, openTextdied226Audit } from '../ui/textdied226.js';
import { insertTextmarried226Edits, cycleTextmarried226Edits, openTextmarried226Audit } from '../ui/textmarried226.js';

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
















// ---- 1. Textcomp Born Symbol --------------------

function runInsertTextborn226(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertTextborn226Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-textcomp-born-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\textborn' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleTextborn226(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleTextborn226Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a textcomp born symbol such as \\textborn or \\star.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-textcomp-born-symbol-at-caret', res.pos)) return false;
  toast(app, 'Textcomp Born Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditTextborn226(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openTextborn226Audit(app, ctx.f);
}


// ---- 2. Textcomp Died Symbol --------------------

function runInsertTextdied226(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertTextdied226Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-textcomp-died-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\textdied' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleTextdied226(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleTextdied226Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a textcomp died symbol such as \\textdied or \\dag.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-textcomp-died-symbol-at-caret', res.pos)) return false;
  toast(app, 'Textcomp Died Symbol: ' + res.from + ' † ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditTextdied226(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openTextdied226Audit(app, ctx.f);
}


// ---- 3. Textcomp Married Symbol --------------------

function runInsertTextmarried226(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertTextmarried226Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-textcomp-married-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\textmarried' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleTextmarried226(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleTextmarried226Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a textcomp married symbol such as \\textmarried or \\infty.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-textcomp-married-symbol-at-caret', res.pos)) return false;
  toast(app, 'Textcomp Married Symbol: ' + res.from + ' ∞ ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditTextmarried226(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openTextmarried226Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-textcomp-born-symbol', 'Insert Textcomp Born Symbol',
    'Insert \\textborn at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['textborn Insert', 'Textcomp Born Symbol Insert', 'textborn Insert'], runInsertTextborn226),
  cmd('cycle-textcomp-born-symbol-at-caret', 'Cycle Textcomp Born Symbol at Caret',
    'Cycle the textcomp born symbol at the caret between \\textborn and \\star (adds \\usepackage{amssymb} when needed)',
    ['textborn star Cycle', 'Textcomp Born Symbol Cycle', 'textborn Cycle'], runCycleTextborn226),
  cmd('audit-textcomp-born-symbol-notation', 'Audit Textcomp Born Symbol Notation',
    'Check math for pasted Unicode ★, and spelled-out "textcomp born symbol" / "born symbol", with Jump buttons (read-only)',
    ['Unicode Textcomp Born Symbol Check', 'Spelled Textcomp Born Symbol Check', 'textborn Check'], runAuditTextborn226),
  cmd('insert-textcomp-died-symbol', 'Insert Textcomp Died Symbol',
    'Insert \\textdied at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['textdied Insert', 'Textcomp Died Symbol Insert', 'textdied Insert'], runInsertTextdied226),
  cmd('cycle-textcomp-died-symbol-at-caret', 'Cycle Textcomp Died Symbol at Caret',
    'Cycle the textcomp died symbol at the caret between \\textdied and \\dag (adds \\usepackage{amssymb} when needed)',
    ['textdied dag Cycle', 'Textcomp Died Symbol Cycle', 'textdied Cycle'], runCycleTextdied226),
  cmd('audit-textcomp-died-symbol-notation', 'Audit Textcomp Died Symbol Notation',
    'Check math for pasted Unicode †, and spelled-out "textcomp died symbol" / "died symbol", with Jump buttons (read-only)',
    ['Unicode Textcomp Died Symbol Check', 'Spelled Textcomp Died Symbol Check', 'textdied Check'], runAuditTextdied226),
  cmd('insert-textcomp-married-symbol', 'Insert Textcomp Married Symbol',
    'Insert \\textmarried at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['textmarried Insert', 'Textcomp Married Symbol Insert', 'textmarried Insert'], runInsertTextmarried226),
  cmd('cycle-textcomp-married-symbol-at-caret', 'Cycle Textcomp Married Symbol at Caret',
    'Cycle the textcomp married symbol at the caret between \\textmarried and \\infty (adds \\usepackage{amssymb} when needed)',
    ['textmarried infty Cycle', 'Textcomp Married Symbol Cycle', 'textmarried Cycle'], runCycleTextmarried226),
  cmd('audit-textcomp-married-symbol-notation', 'Audit Textcomp Married Symbol Notation',
    'Check math for pasted Unicode ∞, and spelled-out "textcomp married symbol" / "married symbol", with Jump buttons (read-only)',
    ['Unicode Textcomp Married Symbol Check', 'Spelled Textcomp Married Symbol Check', 'textmarried Check'], runAuditTextmarried226),
]);

export const methods = {};
