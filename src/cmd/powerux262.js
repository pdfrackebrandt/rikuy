// Power-user UI/UX wave 262 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. textcomp seven oldstyle symbol notation ergonomics (src/ui/textsevenoldstyle262.js)
// 2. textcomp eight oldstyle symbol notation ergonomics (src/ui/texteightoldstyle262.js)
// 3. textcomp nine oldstyle symbol notation ergonomics (src/ui/textnineoldstyle262.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertTextsevenoldstyle262Edits, cycleTextsevenoldstyle262Edits, openTextsevenoldstyle262Audit } from '../ui/textsevenoldstyle262.js';
import { insertTexteightoldstyle262Edits, cycleTexteightoldstyle262Edits, openTexteightoldstyle262Audit } from '../ui/texteightoldstyle262.js';
import { insertTextnineoldstyle262Edits, cycleTextnineoldstyle262Edits, openTextnineoldstyle262Audit } from '../ui/textnineoldstyle262.js';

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
















// ---- 1. Textcomp Seven Oldstyle Symbol --------------------

function runInsertTextsevenoldstyle262(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertTextsevenoldstyle262Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-textcomp-seven-oldstyle-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\textsevenoldstyle' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleTextsevenoldstyle262(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleTextsevenoldstyle262Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a textcomp seven oldstyle symbol such as \\textsevenoldstyle or \\texteightoldstyle.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-textcomp-seven-oldstyle-symbol-at-caret', res.pos)) return false;
  toast(app, 'Textcomp Seven Oldstyle Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditTextsevenoldstyle262(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openTextsevenoldstyle262Audit(app, ctx.f);
}


// ---- 2. Textcomp Eight Oldstyle Symbol --------------------

function runInsertTexteightoldstyle262(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertTexteightoldstyle262Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-textcomp-eight-oldstyle-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\texteightoldstyle' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleTexteightoldstyle262(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleTexteightoldstyle262Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a textcomp eight oldstyle symbol such as \\texteightoldstyle or \\textnineoldstyle.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-textcomp-eight-oldstyle-symbol-at-caret', res.pos)) return false;
  toast(app, 'Textcomp Eight Oldstyle Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditTexteightoldstyle262(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openTexteightoldstyle262Audit(app, ctx.f);
}


// ---- 3. Textcomp Nine Oldstyle Symbol --------------------

function runInsertTextnineoldstyle262(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertTextnineoldstyle262Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-textcomp-nine-oldstyle-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\textnineoldstyle' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleTextnineoldstyle262(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleTextnineoldstyle262Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a textcomp nine oldstyle symbol such as \\textnineoldstyle or \\textzerooldstyle.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-textcomp-nine-oldstyle-symbol-at-caret', res.pos)) return false;
  toast(app, 'Textcomp Nine Oldstyle Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditTextnineoldstyle262(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openTextnineoldstyle262Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-textcomp-seven-oldstyle-symbol', 'Insert Textcomp Seven Oldstyle Symbol',
    'Insert \\textsevenoldstyle at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['textsevenoldstyle Insert', 'Textcomp Seven Oldstyle Symbol Insert', 'textsevenoldstyle Insert'], runInsertTextsevenoldstyle262),
  cmd('cycle-textcomp-seven-oldstyle-symbol-at-caret', 'Cycle Textcomp Seven Oldstyle Symbol at Caret',
    'Cycle the textcomp seven oldstyle symbol at the caret between \\textsevenoldstyle and \\texteightoldstyle (adds \\usepackage{amssymb} when needed)',
    ['textsevenoldstyle texteightoldstyle Cycle', 'Textcomp Seven Oldstyle Symbol Cycle', 'textsevenoldstyle Cycle'], runCycleTextsevenoldstyle262),
  cmd('audit-textcomp-seven-oldstyle-symbol-notation', 'Audit Textcomp Seven Oldstyle Symbol Notation',
    'Check math for pasted Unicode 7, and spelled-out "textcomp seven oldstyle symbol" / "seven oldstyle symbol", with Jump buttons (read-only)',
    ['Unicode Textcomp Seven Oldstyle Symbol Check', 'Spelled Textcomp Seven Oldstyle Symbol Check', 'textsevenoldstyle Check'], runAuditTextsevenoldstyle262),
  cmd('insert-textcomp-eight-oldstyle-symbol', 'Insert Textcomp Eight Oldstyle Symbol',
    'Insert \\texteightoldstyle at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['texteightoldstyle Insert', 'Textcomp Eight Oldstyle Symbol Insert', 'texteightoldstyle Insert'], runInsertTexteightoldstyle262),
  cmd('cycle-textcomp-eight-oldstyle-symbol-at-caret', 'Cycle Textcomp Eight Oldstyle Symbol at Caret',
    'Cycle the textcomp eight oldstyle symbol at the caret between \\texteightoldstyle and \\textnineoldstyle (adds \\usepackage{amssymb} when needed)',
    ['texteightoldstyle textnineoldstyle Cycle', 'Textcomp Eight Oldstyle Symbol Cycle', 'texteightoldstyle Cycle'], runCycleTexteightoldstyle262),
  cmd('audit-textcomp-eight-oldstyle-symbol-notation', 'Audit Textcomp Eight Oldstyle Symbol Notation',
    'Check math for pasted Unicode 8, and spelled-out "textcomp eight oldstyle symbol" / "eight oldstyle symbol", with Jump buttons (read-only)',
    ['Unicode Textcomp Eight Oldstyle Symbol Check', 'Spelled Textcomp Eight Oldstyle Symbol Check', 'texteightoldstyle Check'], runAuditTexteightoldstyle262),
  cmd('insert-textcomp-nine-oldstyle-symbol', 'Insert Textcomp Nine Oldstyle Symbol',
    'Insert \\textnineoldstyle at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['textnineoldstyle Insert', 'Textcomp Nine Oldstyle Symbol Insert', 'textnineoldstyle Insert'], runInsertTextnineoldstyle262),
  cmd('cycle-textcomp-nine-oldstyle-symbol-at-caret', 'Cycle Textcomp Nine Oldstyle Symbol at Caret',
    'Cycle the textcomp nine oldstyle symbol at the caret between \\textnineoldstyle and \\textzerooldstyle (adds \\usepackage{amssymb} when needed)',
    ['textnineoldstyle textzerooldstyle Cycle', 'Textcomp Nine Oldstyle Symbol Cycle', 'textnineoldstyle Cycle'], runCycleTextnineoldstyle262),
  cmd('audit-textcomp-nine-oldstyle-symbol-notation', 'Audit Textcomp Nine Oldstyle Symbol Notation',
    'Check math for pasted Unicode 9, and spelled-out "textcomp nine oldstyle symbol" / "nine oldstyle symbol", with Jump buttons (read-only)',
    ['Unicode Textcomp Nine Oldstyle Symbol Check', 'Spelled Textcomp Nine Oldstyle Symbol Check', 'textnineoldstyle Check'], runAuditTextnineoldstyle262),
]);

export const methods = {};
