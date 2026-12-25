// Power-user UI/UX wave 247 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. textcomp pilcrow symbol notation ergonomics (src/ui/textpilcrow247.js)
// 2. textcomp logical not symbol notation ergonomics (src/ui/textlnot247.js)
// 3. textcomp times symbol notation ergonomics (src/ui/texttimes247.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertTextpilcrow247Edits, cycleTextpilcrow247Edits, openTextpilcrow247Audit } from '../ui/textpilcrow247.js';
import { insertTextlnot247Edits, cycleTextlnot247Edits, openTextlnot247Audit } from '../ui/textlnot247.js';
import { insertTexttimes247Edits, cycleTexttimes247Edits, openTexttimes247Audit } from '../ui/texttimes247.js';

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
















// ---- 1. Textcomp Pilcrow Symbol --------------------

function runInsertTextpilcrow247(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertTextpilcrow247Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-textcomp-pilcrow-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\textpilcrow' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleTextpilcrow247(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleTextpilcrow247Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a textcomp pilcrow symbol such as \\textpilcrow or \\textparagraph.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-textcomp-pilcrow-symbol-at-caret', res.pos)) return false;
  toast(app, 'Textcomp Pilcrow Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditTextpilcrow247(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openTextpilcrow247Audit(app, ctx.f);
}


// ---- 2. Textcomp Logical Not Symbol --------------------

function runInsertTextlnot247(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertTextlnot247Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-textcomp-logical-not-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\textlnot' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleTextlnot247(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleTextlnot247Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a textcomp logical not symbol such as \\textlnot or \\textminus.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-textcomp-logical-not-symbol-at-caret', res.pos)) return false;
  toast(app, 'Textcomp Logical Not Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditTextlnot247(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openTextlnot247Audit(app, ctx.f);
}


// ---- 3. Textcomp Times Symbol --------------------

function runInsertTexttimes247(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertTexttimes247Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-textcomp-times-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\texttimes' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleTexttimes247(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleTexttimes247Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a textcomp times symbol such as \\texttimes or \\textdiv.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-textcomp-times-symbol-at-caret', res.pos)) return false;
  toast(app, 'Textcomp Times Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditTexttimes247(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openTexttimes247Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-textcomp-pilcrow-symbol', 'Insert Textcomp Pilcrow Symbol',
    'Insert \\textpilcrow at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['textpilcrow Insert', 'Textcomp Pilcrow Symbol Insert', 'textpilcrow Insert'], runInsertTextpilcrow247),
  cmd('cycle-textcomp-pilcrow-symbol-at-caret', 'Cycle Textcomp Pilcrow Symbol at Caret',
    'Cycle the textcomp pilcrow symbol at the caret between \\textpilcrow and \\textparagraph (adds \\usepackage{amssymb} when needed)',
    ['textpilcrow textparagraph Cycle', 'Textcomp Pilcrow Symbol Cycle', 'textpilcrow Cycle'], runCycleTextpilcrow247),
  cmd('audit-textcomp-pilcrow-symbol-notation', 'Audit Textcomp Pilcrow Symbol Notation',
    'Check math for pasted Unicode ¶, and spelled-out "textcomp pilcrow symbol" / "pilcrow symbol", with Jump buttons (read-only)',
    ['Unicode Textcomp Pilcrow Symbol Check', 'Spelled Textcomp Pilcrow Symbol Check', 'textpilcrow Check'], runAuditTextpilcrow247),
  cmd('insert-textcomp-logical-not-symbol', 'Insert Textcomp Logical Not Symbol',
    'Insert \\textlnot at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['textlnot Insert', 'Textcomp Logical Not Symbol Insert', 'textlnot Insert'], runInsertTextlnot247),
  cmd('cycle-textcomp-logical-not-symbol-at-caret', 'Cycle Textcomp Logical Not Symbol at Caret',
    'Cycle the textcomp logical not symbol at the caret between \\textlnot and \\textminus (adds \\usepackage{amssymb} when needed)',
    ['textlnot textminus Cycle', 'Textcomp Logical Not Symbol Cycle', 'textlnot Cycle'], runCycleTextlnot247),
  cmd('audit-textcomp-logical-not-symbol-notation', 'Audit Textcomp Logical Not Symbol Notation',
    'Check math for pasted Unicode ¬, and spelled-out "textcomp logical not symbol" / "logical not symbol", with Jump buttons (read-only)',
    ['Unicode Textcomp Logical Not Symbol Check', 'Spelled Textcomp Logical Not Symbol Check', 'textlnot Check'], runAuditTextlnot247),
  cmd('insert-textcomp-times-symbol', 'Insert Textcomp Times Symbol',
    'Insert \\texttimes at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['texttimes Insert', 'Textcomp Times Symbol Insert', 'texttimes Insert'], runInsertTexttimes247),
  cmd('cycle-textcomp-times-symbol-at-caret', 'Cycle Textcomp Times Symbol at Caret',
    'Cycle the textcomp times symbol at the caret between \\texttimes and \\textdiv (adds \\usepackage{amssymb} when needed)',
    ['texttimes textdiv Cycle', 'Textcomp Times Symbol Cycle', 'texttimes Cycle'], runCycleTexttimes247),
  cmd('audit-textcomp-times-symbol-notation', 'Audit Textcomp Times Symbol Notation',
    'Check math for pasted Unicode ×, and spelled-out "textcomp times symbol" / "times symbol", with Jump buttons (read-only)',
    ['Unicode Textcomp Times Symbol Check', 'Spelled Textcomp Times Symbol Check', 'texttimes Check'], runAuditTexttimes247),
]);

export const methods = {};
