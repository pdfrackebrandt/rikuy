// Power-user UI/UX wave 245 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. textcomp double vertical bar symbol notation ergonomics (src/ui/textbardbl245.js)
// 2. textcomp ascii tilde symbol notation ergonomics (src/ui/textasciitilde245.js)
// 3. textcomp ascii macron symbol notation ergonomics (src/ui/textasciimacron245.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertTextbardbl245Edits, cycleTextbardbl245Edits, openTextbardbl245Audit } from '../ui/textbardbl245.js';
import { insertTextasciitilde245Edits, cycleTextasciitilde245Edits, openTextasciitilde245Audit } from '../ui/textasciitilde245.js';
import { insertTextasciimacron245Edits, cycleTextasciimacron245Edits, openTextasciimacron245Audit } from '../ui/textasciimacron245.js';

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
















// ---- 1. Textcomp Double Vertical Bar Symbol --------------------

function runInsertTextbardbl245(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertTextbardbl245Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-textcomp-double-vertical-bar-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\textbardbl' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleTextbardbl245(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleTextbardbl245Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a textcomp double vertical bar symbol such as \\textbardbl or \\textbrokenbar.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-textcomp-double-vertical-bar-symbol-at-caret', res.pos)) return false;
  toast(app, 'Textcomp Double Vertical Bar Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditTextbardbl245(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openTextbardbl245Audit(app, ctx.f);
}


// ---- 2. Textcomp Ascii Tilde Symbol --------------------

function runInsertTextasciitilde245(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertTextasciitilde245Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-textcomp-ascii-tilde-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\textasciitilde' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleTextasciitilde245(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleTextasciitilde245Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a textcomp ascii tilde symbol such as \\textasciitilde or \\texttildelow.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-textcomp-ascii-tilde-symbol-at-caret', res.pos)) return false;
  toast(app, 'Textcomp Ascii Tilde Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditTextasciitilde245(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openTextasciitilde245Audit(app, ctx.f);
}


// ---- 3. Textcomp Ascii Macron Symbol --------------------

function runInsertTextasciimacron245(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertTextasciimacron245Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-textcomp-ascii-macron-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\textasciimacron' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleTextasciimacron245(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleTextasciimacron245Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a textcomp ascii macron symbol such as \\textasciimacron or \\textasciidieresis.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-textcomp-ascii-macron-symbol-at-caret', res.pos)) return false;
  toast(app, 'Textcomp Ascii Macron Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditTextasciimacron245(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openTextasciimacron245Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-textcomp-double-vertical-bar-symbol', 'Insert Textcomp Double Vertical Bar Symbol',
    'Insert \\textbardbl at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['textbardbl Insert', 'Textcomp Double Vertical Bar Symbol Insert', 'textbardbl Insert'], runInsertTextbardbl245),
  cmd('cycle-textcomp-double-vertical-bar-symbol-at-caret', 'Cycle Textcomp Double Vertical Bar Symbol at Caret',
    'Cycle the textcomp double vertical bar symbol at the caret between \\textbardbl and \\textbrokenbar (adds \\usepackage{amssymb} when needed)',
    ['textbardbl textbrokenbar Cycle', 'Textcomp Double Vertical Bar Symbol Cycle', 'textbardbl Cycle'], runCycleTextbardbl245),
  cmd('audit-textcomp-double-vertical-bar-symbol-notation', 'Audit Textcomp Double Vertical Bar Symbol Notation',
    'Check math for pasted Unicode ‖, and spelled-out "textcomp double vertical bar symbol" / "double vertical bar symbol", with Jump buttons (read-only)',
    ['Unicode Textcomp Double Vertical Bar Symbol Check', 'Spelled Textcomp Double Vertical Bar Symbol Check', 'textbardbl Check'], runAuditTextbardbl245),
  cmd('insert-textcomp-ascii-tilde-symbol', 'Insert Textcomp Ascii Tilde Symbol',
    'Insert \\textasciitilde at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['textasciitilde Insert', 'Textcomp Ascii Tilde Symbol Insert', 'textasciitilde Insert'], runInsertTextasciitilde245),
  cmd('cycle-textcomp-ascii-tilde-symbol-at-caret', 'Cycle Textcomp Ascii Tilde Symbol at Caret',
    'Cycle the textcomp ascii tilde symbol at the caret between \\textasciitilde and \\texttildelow (adds \\usepackage{amssymb} when needed)',
    ['textasciitilde texttildelow Cycle', 'Textcomp Ascii Tilde Symbol Cycle', 'textasciitilde Cycle'], runCycleTextasciitilde245),
  cmd('audit-textcomp-ascii-tilde-symbol-notation', 'Audit Textcomp Ascii Tilde Symbol Notation',
    'Check math for pasted Unicode ˜, and spelled-out "textcomp ascii tilde symbol" / "ascii tilde symbol", with Jump buttons (read-only)',
    ['Unicode Textcomp Ascii Tilde Symbol Check', 'Spelled Textcomp Ascii Tilde Symbol Check', 'textasciitilde Check'], runAuditTextasciitilde245),
  cmd('insert-textcomp-ascii-macron-symbol', 'Insert Textcomp Ascii Macron Symbol',
    'Insert \\textasciimacron at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['textasciimacron Insert', 'Textcomp Ascii Macron Symbol Insert', 'textasciimacron Insert'], runInsertTextasciimacron245),
  cmd('cycle-textcomp-ascii-macron-symbol-at-caret', 'Cycle Textcomp Ascii Macron Symbol at Caret',
    'Cycle the textcomp ascii macron symbol at the caret between \\textasciimacron and \\textasciidieresis (adds \\usepackage{amssymb} when needed)',
    ['textasciimacron textasciidieresis Cycle', 'Textcomp Ascii Macron Symbol Cycle', 'textasciimacron Cycle'], runCycleTextasciimacron245),
  cmd('audit-textcomp-ascii-macron-symbol-notation', 'Audit Textcomp Ascii Macron Symbol Notation',
    'Check math for pasted Unicode ¯, and spelled-out "textcomp ascii macron symbol" / "ascii macron symbol", with Jump buttons (read-only)',
    ['Unicode Textcomp Ascii Macron Symbol Check', 'Spelled Textcomp Ascii Macron Symbol Check', 'textasciimacron Check'], runAuditTextasciimacron245),
]);

export const methods = {};
