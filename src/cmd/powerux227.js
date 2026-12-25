// Power-user UI/UX wave 227 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. textcomp divorced symbol notation ergonomics (src/ui/textdivorced227.js)
// 2. textcomp leaf symbol notation ergonomics (src/ui/textleaf227.js)
// 3. textcomp musical note symbol notation ergonomics (src/ui/textmusicalnote227.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertTextdivorced227Edits, cycleTextdivorced227Edits, openTextdivorced227Audit } from '../ui/textdivorced227.js';
import { insertTextleaf227Edits, cycleTextleaf227Edits, openTextleaf227Audit } from '../ui/textleaf227.js';
import { insertTextmusicalnote227Edits, cycleTextmusicalnote227Edits, openTextmusicalnote227Audit } from '../ui/textmusicalnote227.js';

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
















// ---- 1. Textcomp Divorced Symbol --------------------

function runInsertTextdivorced227(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertTextdivorced227Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-textcomp-divorced-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\textdivorced' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleTextdivorced227(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleTextdivorced227Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a textcomp divorced symbol such as \\textdivorced or \\infty.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-textcomp-divorced-symbol-at-caret', res.pos)) return false;
  toast(app, 'Textcomp Divorced Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditTextdivorced227(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openTextdivorced227Audit(app, ctx.f);
}


// ---- 2. Textcomp Leaf Symbol --------------------

function runInsertTextleaf227(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertTextleaf227Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-textcomp-leaf-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\textleaf' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleTextleaf227(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleTextleaf227Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a textcomp leaf symbol such as \\textleaf or \\ell.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-textcomp-leaf-symbol-at-caret', res.pos)) return false;
  toast(app, 'Textcomp Leaf Symbol: ' + res.from + ' ❦ ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditTextleaf227(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openTextleaf227Audit(app, ctx.f);
}


// ---- 3. Textcomp Musical Note Symbol --------------------

function runInsertTextmusicalnote227(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertTextmusicalnote227Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-textcomp-musical-note-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\textmusicalnote' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleTextmusicalnote227(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleTextmusicalnote227Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a textcomp musical note symbol such as \\textmusicalnote or \\eighthnote.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-textcomp-musical-note-symbol-at-caret', res.pos)) return false;
  toast(app, 'Textcomp Musical Note Symbol: ' + res.from + ' ♪ ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditTextmusicalnote227(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openTextmusicalnote227Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-textcomp-divorced-symbol', 'Insert Textcomp Divorced Symbol',
    'Insert \\textdivorced at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['textdivorced Insert', 'Textcomp Divorced Symbol Insert', 'textdivorced Insert'], runInsertTextdivorced227),
  cmd('cycle-textcomp-divorced-symbol-at-caret', 'Cycle Textcomp Divorced Symbol at Caret',
    'Cycle the textcomp divorced symbol at the caret between \\textdivorced and \\infty (adds \\usepackage{amssymb} when needed)',
    ['textdivorced infty Cycle', 'Textcomp Divorced Symbol Cycle', 'textdivorced Cycle'], runCycleTextdivorced227),
  cmd('audit-textcomp-divorced-symbol-notation', 'Audit Textcomp Divorced Symbol Notation',
    'Check math for pasted Unicode ⚮, and spelled-out "textcomp divorced symbol" / "divorced symbol", with Jump buttons (read-only)',
    ['Unicode Textcomp Divorced Symbol Check', 'Spelled Textcomp Divorced Symbol Check', 'textdivorced Check'], runAuditTextdivorced227),
  cmd('insert-textcomp-leaf-symbol', 'Insert Textcomp Leaf Symbol',
    'Insert \\textleaf at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['textleaf Insert', 'Textcomp Leaf Symbol Insert', 'textleaf Insert'], runInsertTextleaf227),
  cmd('cycle-textcomp-leaf-symbol-at-caret', 'Cycle Textcomp Leaf Symbol at Caret',
    'Cycle the textcomp leaf symbol at the caret between \\textleaf and \\ell (adds \\usepackage{amssymb} when needed)',
    ['textleaf ell Cycle', 'Textcomp Leaf Symbol Cycle', 'textleaf Cycle'], runCycleTextleaf227),
  cmd('audit-textcomp-leaf-symbol-notation', 'Audit Textcomp Leaf Symbol Notation',
    'Check math for pasted Unicode ❦, and spelled-out "textcomp leaf symbol" / "leaf symbol", with Jump buttons (read-only)',
    ['Unicode Textcomp Leaf Symbol Check', 'Spelled Textcomp Leaf Symbol Check', 'textleaf Check'], runAuditTextleaf227),
  cmd('insert-textcomp-musical-note-symbol', 'Insert Textcomp Musical Note Symbol',
    'Insert \\textmusicalnote at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['textmusicalnote Insert', 'Textcomp Musical Note Symbol Insert', 'textmusicalnote Insert'], runInsertTextmusicalnote227),
  cmd('cycle-textcomp-musical-note-symbol-at-caret', 'Cycle Textcomp Musical Note Symbol at Caret',
    'Cycle the textcomp musical note symbol at the caret between \\textmusicalnote and \\eighthnote (adds \\usepackage{amssymb} when needed)',
    ['textmusicalnote eighthnote Cycle', 'Textcomp Musical Note Symbol Cycle', 'textmusicalnote Cycle'], runCycleTextmusicalnote227),
  cmd('audit-textcomp-musical-note-symbol-notation', 'Audit Textcomp Musical Note Symbol Notation',
    'Check math for pasted Unicode ♪, and spelled-out "textcomp musical note symbol" / "musical note symbol", with Jump buttons (read-only)',
    ['Unicode Textcomp Musical Note Symbol Check', 'Spelled Textcomp Musical Note Symbol Check', 'textmusicalnote Check'], runAuditTextmusicalnote227),
]);

export const methods = {};
