// Power-user UI/UX wave 261 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. textcomp four oldstyle symbol notation ergonomics (src/ui/textfouroldstyle261.js)
// 2. textcomp five oldstyle symbol notation ergonomics (src/ui/textfiveoldstyle261.js)
// 3. textcomp six oldstyle symbol notation ergonomics (src/ui/textsixoldstyle261.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertTextfouroldstyle261Edits, cycleTextfouroldstyle261Edits, openTextfouroldstyle261Audit } from '../ui/textfouroldstyle261.js';
import { insertTextfiveoldstyle261Edits, cycleTextfiveoldstyle261Edits, openTextfiveoldstyle261Audit } from '../ui/textfiveoldstyle261.js';
import { insertTextsixoldstyle261Edits, cycleTextsixoldstyle261Edits, openTextsixoldstyle261Audit } from '../ui/textsixoldstyle261.js';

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
















// ---- 1. Textcomp Four Oldstyle Symbol --------------------

function runInsertTextfouroldstyle261(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertTextfouroldstyle261Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-textcomp-four-oldstyle-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\textfouroldstyle' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleTextfouroldstyle261(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleTextfouroldstyle261Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a textcomp four oldstyle symbol such as \\textfouroldstyle or \\textfiveoldstyle.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-textcomp-four-oldstyle-symbol-at-caret', res.pos)) return false;
  toast(app, 'Textcomp Four Oldstyle Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditTextfouroldstyle261(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openTextfouroldstyle261Audit(app, ctx.f);
}


// ---- 2. Textcomp Five Oldstyle Symbol --------------------

function runInsertTextfiveoldstyle261(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertTextfiveoldstyle261Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-textcomp-five-oldstyle-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\textfiveoldstyle' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleTextfiveoldstyle261(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleTextfiveoldstyle261Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a textcomp five oldstyle symbol such as \\textfiveoldstyle or \\textsixoldstyle.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-textcomp-five-oldstyle-symbol-at-caret', res.pos)) return false;
  toast(app, 'Textcomp Five Oldstyle Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditTextfiveoldstyle261(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openTextfiveoldstyle261Audit(app, ctx.f);
}


// ---- 3. Textcomp Six Oldstyle Symbol --------------------

function runInsertTextsixoldstyle261(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertTextsixoldstyle261Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-textcomp-six-oldstyle-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\textsixoldstyle' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleTextsixoldstyle261(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleTextsixoldstyle261Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a textcomp six oldstyle symbol such as \\textsixoldstyle or \\textsevenoldstyle.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-textcomp-six-oldstyle-symbol-at-caret', res.pos)) return false;
  toast(app, 'Textcomp Six Oldstyle Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditTextsixoldstyle261(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openTextsixoldstyle261Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-textcomp-four-oldstyle-symbol', 'Insert Textcomp Four Oldstyle Symbol',
    'Insert \\textfouroldstyle at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['textfouroldstyle Insert', 'Textcomp Four Oldstyle Symbol Insert', 'textfouroldstyle Insert'], runInsertTextfouroldstyle261),
  cmd('cycle-textcomp-four-oldstyle-symbol-at-caret', 'Cycle Textcomp Four Oldstyle Symbol at Caret',
    'Cycle the textcomp four oldstyle symbol at the caret between \\textfouroldstyle and \\textfiveoldstyle (adds \\usepackage{amssymb} when needed)',
    ['textfouroldstyle textfiveoldstyle Cycle', 'Textcomp Four Oldstyle Symbol Cycle', 'textfouroldstyle Cycle'], runCycleTextfouroldstyle261),
  cmd('audit-textcomp-four-oldstyle-symbol-notation', 'Audit Textcomp Four Oldstyle Symbol Notation',
    'Check math for pasted Unicode 4, and spelled-out "textcomp four oldstyle symbol" / "four oldstyle symbol", with Jump buttons (read-only)',
    ['Unicode Textcomp Four Oldstyle Symbol Check', 'Spelled Textcomp Four Oldstyle Symbol Check', 'textfouroldstyle Check'], runAuditTextfouroldstyle261),
  cmd('insert-textcomp-five-oldstyle-symbol', 'Insert Textcomp Five Oldstyle Symbol',
    'Insert \\textfiveoldstyle at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['textfiveoldstyle Insert', 'Textcomp Five Oldstyle Symbol Insert', 'textfiveoldstyle Insert'], runInsertTextfiveoldstyle261),
  cmd('cycle-textcomp-five-oldstyle-symbol-at-caret', 'Cycle Textcomp Five Oldstyle Symbol at Caret',
    'Cycle the textcomp five oldstyle symbol at the caret between \\textfiveoldstyle and \\textsixoldstyle (adds \\usepackage{amssymb} when needed)',
    ['textfiveoldstyle textsixoldstyle Cycle', 'Textcomp Five Oldstyle Symbol Cycle', 'textfiveoldstyle Cycle'], runCycleTextfiveoldstyle261),
  cmd('audit-textcomp-five-oldstyle-symbol-notation', 'Audit Textcomp Five Oldstyle Symbol Notation',
    'Check math for pasted Unicode 5, and spelled-out "textcomp five oldstyle symbol" / "five oldstyle symbol", with Jump buttons (read-only)',
    ['Unicode Textcomp Five Oldstyle Symbol Check', 'Spelled Textcomp Five Oldstyle Symbol Check', 'textfiveoldstyle Check'], runAuditTextfiveoldstyle261),
  cmd('insert-textcomp-six-oldstyle-symbol', 'Insert Textcomp Six Oldstyle Symbol',
    'Insert \\textsixoldstyle at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['textsixoldstyle Insert', 'Textcomp Six Oldstyle Symbol Insert', 'textsixoldstyle Insert'], runInsertTextsixoldstyle261),
  cmd('cycle-textcomp-six-oldstyle-symbol-at-caret', 'Cycle Textcomp Six Oldstyle Symbol at Caret',
    'Cycle the textcomp six oldstyle symbol at the caret between \\textsixoldstyle and \\textsevenoldstyle (adds \\usepackage{amssymb} when needed)',
    ['textsixoldstyle textsevenoldstyle Cycle', 'Textcomp Six Oldstyle Symbol Cycle', 'textsixoldstyle Cycle'], runCycleTextsixoldstyle261),
  cmd('audit-textcomp-six-oldstyle-symbol-notation', 'Audit Textcomp Six Oldstyle Symbol Notation',
    'Check math for pasted Unicode 6, and spelled-out "textcomp six oldstyle symbol" / "six oldstyle symbol", with Jump buttons (read-only)',
    ['Unicode Textcomp Six Oldstyle Symbol Check', 'Spelled Textcomp Six Oldstyle Symbol Check', 'textsixoldstyle Check'], runAuditTextsixoldstyle261),
]);

export const methods = {};
