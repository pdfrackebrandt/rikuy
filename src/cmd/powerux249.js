// Power-user UI/UX wave 249 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. textcomp minus symbol notation ergonomics (src/ui/textminus249.js)
// 2. textcomp double dagger symbol notation ergonomics (src/ui/textdaggerdbl249.js)
// 3. textcomp up arrow symbol notation ergonomics (src/ui/textuparrow249.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertTextminus249Edits, cycleTextminus249Edits, openTextminus249Audit } from '../ui/textminus249.js';
import { insertTextdaggerdbl249Edits, cycleTextdaggerdbl249Edits, openTextdaggerdbl249Audit } from '../ui/textdaggerdbl249.js';
import { insertTextuparrow249Edits, cycleTextuparrow249Edits, openTextuparrow249Audit } from '../ui/textuparrow249.js';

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
















// ---- 1. Textcomp Minus Symbol --------------------

function runInsertTextminus249(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertTextminus249Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-textcomp-minus-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\textminus' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleTextminus249(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleTextminus249Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a textcomp minus symbol such as \\textminus or \\textpm.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-textcomp-minus-symbol-at-caret', res.pos)) return false;
  toast(app, 'Textcomp Minus Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditTextminus249(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openTextminus249Audit(app, ctx.f);
}


// ---- 2. Textcomp Double Dagger Symbol --------------------

function runInsertTextdaggerdbl249(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertTextdaggerdbl249Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-textcomp-double-dagger-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\textdaggerdbl' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleTextdaggerdbl249(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleTextdaggerdbl249Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a textcomp double dagger symbol such as \\textdaggerdbl or \\textdagger.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-textcomp-double-dagger-symbol-at-caret', res.pos)) return false;
  toast(app, 'Textcomp Double Dagger Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditTextdaggerdbl249(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openTextdaggerdbl249Audit(app, ctx.f);
}


// ---- 3. Textcomp Up Arrow Symbol --------------------

function runInsertTextuparrow249(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertTextuparrow249Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-textcomp-up-arrow-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\textuparrow' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleTextuparrow249(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleTextuparrow249Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a textcomp up arrow symbol such as \\textuparrow or \\textdownarrow.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-textcomp-up-arrow-symbol-at-caret', res.pos)) return false;
  toast(app, 'Textcomp Up Arrow Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditTextuparrow249(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openTextuparrow249Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-textcomp-minus-symbol', 'Insert Textcomp Minus Symbol',
    'Insert \\textminus at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['textminus Insert', 'Textcomp Minus Symbol Insert', 'textminus Insert'], runInsertTextminus249),
  cmd('cycle-textcomp-minus-symbol-at-caret', 'Cycle Textcomp Minus Symbol at Caret',
    'Cycle the textcomp minus symbol at the caret between \\textminus and \\textpm (adds \\usepackage{amssymb} when needed)',
    ['textminus textpm Cycle', 'Textcomp Minus Symbol Cycle', 'textminus Cycle'], runCycleTextminus249),
  cmd('audit-textcomp-minus-symbol-notation', 'Audit Textcomp Minus Symbol Notation',
    'Check math for pasted Unicode −, and spelled-out "textcomp minus symbol" / "minus symbol", with Jump buttons (read-only)',
    ['Unicode Textcomp Minus Symbol Check', 'Spelled Textcomp Minus Symbol Check', 'textminus Check'], runAuditTextminus249),
  cmd('insert-textcomp-double-dagger-symbol', 'Insert Textcomp Double Dagger Symbol',
    'Insert \\textdaggerdbl at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['textdaggerdbl Insert', 'Textcomp Double Dagger Symbol Insert', 'textdaggerdbl Insert'], runInsertTextdaggerdbl249),
  cmd('cycle-textcomp-double-dagger-symbol-at-caret', 'Cycle Textcomp Double Dagger Symbol at Caret',
    'Cycle the textcomp double dagger symbol at the caret between \\textdaggerdbl and \\textdagger (adds \\usepackage{amssymb} when needed)',
    ['textdaggerdbl textdagger Cycle', 'Textcomp Double Dagger Symbol Cycle', 'textdaggerdbl Cycle'], runCycleTextdaggerdbl249),
  cmd('audit-textcomp-double-dagger-symbol-notation', 'Audit Textcomp Double Dagger Symbol Notation',
    'Check math for pasted Unicode ‡, and spelled-out "textcomp double dagger symbol" / "double dagger symbol", with Jump buttons (read-only)',
    ['Unicode Textcomp Double Dagger Symbol Check', 'Spelled Textcomp Double Dagger Symbol Check', 'textdaggerdbl Check'], runAuditTextdaggerdbl249),
  cmd('insert-textcomp-up-arrow-symbol', 'Insert Textcomp Up Arrow Symbol',
    'Insert \\textuparrow at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['textuparrow Insert', 'Textcomp Up Arrow Symbol Insert', 'textuparrow Insert'], runInsertTextuparrow249),
  cmd('cycle-textcomp-up-arrow-symbol-at-caret', 'Cycle Textcomp Up Arrow Symbol at Caret',
    'Cycle the textcomp up arrow symbol at the caret between \\textuparrow and \\textdownarrow (adds \\usepackage{amssymb} when needed)',
    ['textuparrow textdownarrow Cycle', 'Textcomp Up Arrow Symbol Cycle', 'textuparrow Cycle'], runCycleTextuparrow249),
  cmd('audit-textcomp-up-arrow-symbol-notation', 'Audit Textcomp Up Arrow Symbol Notation',
    'Check math for pasted Unicode ↑, and spelled-out "textcomp up arrow symbol" / "up arrow symbol", with Jump buttons (read-only)',
    ['Unicode Textcomp Up Arrow Symbol Check', 'Spelled Textcomp Up Arrow Symbol Check', 'textuparrow Check'], runAuditTextuparrow249),
]);

export const methods = {};
