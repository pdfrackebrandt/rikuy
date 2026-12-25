// Power-user UI/UX wave 248 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. textcomp division symbol notation ergonomics (src/ui/textdiv248.js)
// 2. textcomp plus minus symbol notation ergonomics (src/ui/textpm248.js)
// 3. textcomp surd symbol notation ergonomics (src/ui/textsurd248.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertTextdiv248Edits, cycleTextdiv248Edits, openTextdiv248Audit } from '../ui/textdiv248.js';
import { insertTextpm248Edits, cycleTextpm248Edits, openTextpm248Audit } from '../ui/textpm248.js';
import { insertTextsurd248Edits, cycleTextsurd248Edits, openTextsurd248Audit } from '../ui/textsurd248.js';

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
















// ---- 1. Textcomp Division Symbol --------------------

function runInsertTextdiv248(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertTextdiv248Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-textcomp-division-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\textdiv' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleTextdiv248(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleTextdiv248Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a textcomp division symbol such as \\textdiv or \\texttimes.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-textcomp-division-symbol-at-caret', res.pos)) return false;
  toast(app, 'Textcomp Division Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditTextdiv248(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openTextdiv248Audit(app, ctx.f);
}


// ---- 2. Textcomp Plus Minus Symbol --------------------

function runInsertTextpm248(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertTextpm248Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-textcomp-plus-minus-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\textpm' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleTextpm248(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleTextpm248Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a textcomp plus minus symbol such as \\textpm or \\textminus.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-textcomp-plus-minus-symbol-at-caret', res.pos)) return false;
  toast(app, 'Textcomp Plus Minus Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditTextpm248(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openTextpm248Audit(app, ctx.f);
}


// ---- 3. Textcomp Surd Symbol --------------------

function runInsertTextsurd248(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertTextsurd248Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-textcomp-surd-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\textsurd' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleTextsurd248(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleTextsurd248Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a textcomp surd symbol such as \\textsurd or \\surd.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-textcomp-surd-symbol-at-caret', res.pos)) return false;
  toast(app, 'Textcomp Surd Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditTextsurd248(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openTextsurd248Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-textcomp-division-symbol', 'Insert Textcomp Division Symbol',
    'Insert \\textdiv at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['textdiv Insert', 'Textcomp Division Symbol Insert', 'textdiv Insert'], runInsertTextdiv248),
  cmd('cycle-textcomp-division-symbol-at-caret', 'Cycle Textcomp Division Symbol at Caret',
    'Cycle the textcomp division symbol at the caret between \\textdiv and \\texttimes (adds \\usepackage{amssymb} when needed)',
    ['textdiv texttimes Cycle', 'Textcomp Division Symbol Cycle', 'textdiv Cycle'], runCycleTextdiv248),
  cmd('audit-textcomp-division-symbol-notation', 'Audit Textcomp Division Symbol Notation',
    'Check math for pasted Unicode ÷, and spelled-out "textcomp division symbol" / "division symbol", with Jump buttons (read-only)',
    ['Unicode Textcomp Division Symbol Check', 'Spelled Textcomp Division Symbol Check', 'textdiv Check'], runAuditTextdiv248),
  cmd('insert-textcomp-plus-minus-symbol', 'Insert Textcomp Plus Minus Symbol',
    'Insert \\textpm at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['textpm Insert', 'Textcomp Plus Minus Symbol Insert', 'textpm Insert'], runInsertTextpm248),
  cmd('cycle-textcomp-plus-minus-symbol-at-caret', 'Cycle Textcomp Plus Minus Symbol at Caret',
    'Cycle the textcomp plus minus symbol at the caret between \\textpm and \\textminus (adds \\usepackage{amssymb} when needed)',
    ['textpm textminus Cycle', 'Textcomp Plus Minus Symbol Cycle', 'textpm Cycle'], runCycleTextpm248),
  cmd('audit-textcomp-plus-minus-symbol-notation', 'Audit Textcomp Plus Minus Symbol Notation',
    'Check math for pasted Unicode ±, and spelled-out "textcomp plus minus symbol" / "plus minus symbol", with Jump buttons (read-only)',
    ['Unicode Textcomp Plus Minus Symbol Check', 'Spelled Textcomp Plus Minus Symbol Check', 'textpm Check'], runAuditTextpm248),
  cmd('insert-textcomp-surd-symbol', 'Insert Textcomp Surd Symbol',
    'Insert \\textsurd at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['textsurd Insert', 'Textcomp Surd Symbol Insert', 'textsurd Insert'], runInsertTextsurd248),
  cmd('cycle-textcomp-surd-symbol-at-caret', 'Cycle Textcomp Surd Symbol at Caret',
    'Cycle the textcomp surd symbol at the caret between \\textsurd and \\surd (adds \\usepackage{amssymb} when needed)',
    ['textsurd surd Cycle', 'Textcomp Surd Symbol Cycle', 'textsurd Cycle'], runCycleTextsurd248),
  cmd('audit-textcomp-surd-symbol-notation', 'Audit Textcomp Surd Symbol Notation',
    'Check math for pasted Unicode √, and spelled-out "textcomp surd symbol" / "surd symbol", with Jump buttons (read-only)',
    ['Unicode Textcomp Surd Symbol Check', 'Spelled Textcomp Surd Symbol Check', 'textsurd Check'], runAuditTextsurd248),
]);

export const methods = {};
