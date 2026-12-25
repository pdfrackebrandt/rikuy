// Power-user UI/UX wave 250 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. textcomp down arrow symbol notation ergonomics (src/ui/textdownarrow250.js)
// 2. textcomp left arrow symbol notation ergonomics (src/ui/textleftarrow250.js)
// 3. textcomp old style cent symbol notation ergonomics (src/ui/textcentoldstyle250.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertTextdownarrow250Edits, cycleTextdownarrow250Edits, openTextdownarrow250Audit } from '../ui/textdownarrow250.js';
import { insertTextleftarrow250Edits, cycleTextleftarrow250Edits, openTextleftarrow250Audit } from '../ui/textleftarrow250.js';
import { insertTextcentoldstyle250Edits, cycleTextcentoldstyle250Edits, openTextcentoldstyle250Audit } from '../ui/textcentoldstyle250.js';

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
















// ---- 1. Textcomp Down Arrow Symbol --------------------

function runInsertTextdownarrow250(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertTextdownarrow250Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-textcomp-down-arrow-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\textdownarrow' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleTextdownarrow250(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleTextdownarrow250Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a textcomp down arrow symbol such as \\textdownarrow or \\textuparrow.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-textcomp-down-arrow-symbol-at-caret', res.pos)) return false;
  toast(app, 'Textcomp Down Arrow Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditTextdownarrow250(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openTextdownarrow250Audit(app, ctx.f);
}


// ---- 2. Textcomp Left Arrow Symbol --------------------

function runInsertTextleftarrow250(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertTextleftarrow250Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-textcomp-left-arrow-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\textleftarrow' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleTextleftarrow250(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleTextleftarrow250Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a textcomp left arrow symbol such as \\textleftarrow or \\textrightarrow.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-textcomp-left-arrow-symbol-at-caret', res.pos)) return false;
  toast(app, 'Textcomp Left Arrow Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditTextleftarrow250(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openTextleftarrow250Audit(app, ctx.f);
}


// ---- 3. Textcomp Old Style Cent Symbol --------------------

function runInsertTextcentoldstyle250(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertTextcentoldstyle250Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-textcomp-old-style-cent-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\textcentoldstyle' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleTextcentoldstyle250(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleTextcentoldstyle250Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a textcomp old style cent symbol such as \\textcentoldstyle or \\textcent.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-textcomp-old-style-cent-symbol-at-caret', res.pos)) return false;
  toast(app, 'Textcomp Old Style Cent Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditTextcentoldstyle250(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openTextcentoldstyle250Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-textcomp-down-arrow-symbol', 'Insert Textcomp Down Arrow Symbol',
    'Insert \\textdownarrow at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['textdownarrow Insert', 'Textcomp Down Arrow Symbol Insert', 'textdownarrow Insert'], runInsertTextdownarrow250),
  cmd('cycle-textcomp-down-arrow-symbol-at-caret', 'Cycle Textcomp Down Arrow Symbol at Caret',
    'Cycle the textcomp down arrow symbol at the caret between \\textdownarrow and \\textuparrow (adds \\usepackage{amssymb} when needed)',
    ['textdownarrow textuparrow Cycle', 'Textcomp Down Arrow Symbol Cycle', 'textdownarrow Cycle'], runCycleTextdownarrow250),
  cmd('audit-textcomp-down-arrow-symbol-notation', 'Audit Textcomp Down Arrow Symbol Notation',
    'Check math for pasted Unicode ↓, and spelled-out "textcomp down arrow symbol" / "down arrow symbol", with Jump buttons (read-only)',
    ['Unicode Textcomp Down Arrow Symbol Check', 'Spelled Textcomp Down Arrow Symbol Check', 'textdownarrow Check'], runAuditTextdownarrow250),
  cmd('insert-textcomp-left-arrow-symbol', 'Insert Textcomp Left Arrow Symbol',
    'Insert \\textleftarrow at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['textleftarrow Insert', 'Textcomp Left Arrow Symbol Insert', 'textleftarrow Insert'], runInsertTextleftarrow250),
  cmd('cycle-textcomp-left-arrow-symbol-at-caret', 'Cycle Textcomp Left Arrow Symbol at Caret',
    'Cycle the textcomp left arrow symbol at the caret between \\textleftarrow and \\textrightarrow (adds \\usepackage{amssymb} when needed)',
    ['textleftarrow textrightarrow Cycle', 'Textcomp Left Arrow Symbol Cycle', 'textleftarrow Cycle'], runCycleTextleftarrow250),
  cmd('audit-textcomp-left-arrow-symbol-notation', 'Audit Textcomp Left Arrow Symbol Notation',
    'Check math for pasted Unicode ←, and spelled-out "textcomp left arrow symbol" / "left arrow symbol", with Jump buttons (read-only)',
    ['Unicode Textcomp Left Arrow Symbol Check', 'Spelled Textcomp Left Arrow Symbol Check', 'textleftarrow Check'], runAuditTextleftarrow250),
  cmd('insert-textcomp-old-style-cent-symbol', 'Insert Textcomp Old Style Cent Symbol',
    'Insert \\textcentoldstyle at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['textcentoldstyle Insert', 'Textcomp Old Style Cent Symbol Insert', 'textcentoldstyle Insert'], runInsertTextcentoldstyle250),
  cmd('cycle-textcomp-old-style-cent-symbol-at-caret', 'Cycle Textcomp Old Style Cent Symbol at Caret',
    'Cycle the textcomp old style cent symbol at the caret between \\textcentoldstyle and \\textcent (adds \\usepackage{amssymb} when needed)',
    ['textcentoldstyle textcent Cycle', 'Textcomp Old Style Cent Symbol Cycle', 'textcentoldstyle Cycle'], runCycleTextcentoldstyle250),
  cmd('audit-textcomp-old-style-cent-symbol-notation', 'Audit Textcomp Old Style Cent Symbol Notation',
    'Check math for pasted Unicode ¢, and spelled-out "textcomp old style cent symbol" / "old style cent symbol", with Jump buttons (read-only)',
    ['Unicode Textcomp Old Style Cent Symbol Check', 'Spelled Textcomp Old Style Cent Symbol Check', 'textcentoldstyle Check'], runAuditTextcentoldstyle250),
]);

export const methods = {};
