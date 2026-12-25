// Power-user UI/UX wave 268 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. text marvosym zero symbol notation ergonomics (src/ui/textmvzero268.js)
// 2. text marvosym one symbol notation ergonomics (src/ui/textmvone268.js)
// 3. text marvosym two symbol notation ergonomics (src/ui/textmvtwo268.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertTextmvzero268Edits, cycleTextmvzero268Edits, openTextmvzero268Audit } from '../ui/textmvzero268.js';
import { insertTextmvone268Edits, cycleTextmvone268Edits, openTextmvone268Audit } from '../ui/textmvone268.js';
import { insertTextmvtwo268Edits, cycleTextmvtwo268Edits, openTextmvtwo268Audit } from '../ui/textmvtwo268.js';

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
















// ---- 1. Text Marvosym Zero Symbol --------------------

function runInsertTextmvzero268(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertTextmvzero268Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-text-marvosym-zero-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\textMVZero' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleTextmvzero268(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleTextmvzero268Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a text marvosym zero symbol such as \\textMVZero or \\textMVOne.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-text-marvosym-zero-symbol-at-caret', res.pos)) return false;
  toast(app, 'Text Marvosym Zero Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditTextmvzero268(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openTextmvzero268Audit(app, ctx.f);
}


// ---- 2. Text Marvosym One Symbol --------------------

function runInsertTextmvone268(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertTextmvone268Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-text-marvosym-one-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\textMVOne' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleTextmvone268(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleTextmvone268Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a text marvosym one symbol such as \\textMVOne or \\textMVTwo.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-text-marvosym-one-symbol-at-caret', res.pos)) return false;
  toast(app, 'Text Marvosym One Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditTextmvone268(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openTextmvone268Audit(app, ctx.f);
}


// ---- 3. Text Marvosym Two Symbol --------------------

function runInsertTextmvtwo268(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertTextmvtwo268Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-text-marvosym-two-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\textMVTwo' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleTextmvtwo268(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleTextmvtwo268Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a text marvosym two symbol such as \\textMVTwo or \\textMVThree.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-text-marvosym-two-symbol-at-caret', res.pos)) return false;
  toast(app, 'Text Marvosym Two Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditTextmvtwo268(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openTextmvtwo268Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-text-marvosym-zero-symbol', 'Insert Text Marvosym Zero Symbol',
    'Insert \\textMVZero at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['textMVZero Insert', 'Text Marvosym Zero Symbol Insert', 'textMVZero Insert'], runInsertTextmvzero268),
  cmd('cycle-text-marvosym-zero-symbol-at-caret', 'Cycle Text Marvosym Zero Symbol at Caret',
    'Cycle the text marvosym zero symbol at the caret between \\textMVZero and \\textMVOne (adds \\usepackage{amssymb} when needed)',
    ['textMVZero textMVOne Cycle', 'Text Marvosym Zero Symbol Cycle', 'textMVZero Cycle'], runCycleTextmvzero268),
  cmd('audit-text-marvosym-zero-symbol-notation', 'Audit Text Marvosym Zero Symbol Notation',
    'Check math for pasted Unicode 0, and spelled-out "text marvosym zero symbol" / "text marvosym zero", with Jump buttons (read-only)',
    ['Unicode Text Marvosym Zero Symbol Check', 'Spelled Text Marvosym Zero Symbol Check', 'textMVZero Check'], runAuditTextmvzero268),
  cmd('insert-text-marvosym-one-symbol', 'Insert Text Marvosym One Symbol',
    'Insert \\textMVOne at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['textMVOne Insert', 'Text Marvosym One Symbol Insert', 'textMVOne Insert'], runInsertTextmvone268),
  cmd('cycle-text-marvosym-one-symbol-at-caret', 'Cycle Text Marvosym One Symbol at Caret',
    'Cycle the text marvosym one symbol at the caret between \\textMVOne and \\textMVTwo (adds \\usepackage{amssymb} when needed)',
    ['textMVOne textMVTwo Cycle', 'Text Marvosym One Symbol Cycle', 'textMVOne Cycle'], runCycleTextmvone268),
  cmd('audit-text-marvosym-one-symbol-notation', 'Audit Text Marvosym One Symbol Notation',
    'Check math for pasted Unicode 1, and spelled-out "text marvosym one symbol" / "text marvosym one", with Jump buttons (read-only)',
    ['Unicode Text Marvosym One Symbol Check', 'Spelled Text Marvosym One Symbol Check', 'textMVOne Check'], runAuditTextmvone268),
  cmd('insert-text-marvosym-two-symbol', 'Insert Text Marvosym Two Symbol',
    'Insert \\textMVTwo at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['textMVTwo Insert', 'Text Marvosym Two Symbol Insert', 'textMVTwo Insert'], runInsertTextmvtwo268),
  cmd('cycle-text-marvosym-two-symbol-at-caret', 'Cycle Text Marvosym Two Symbol at Caret',
    'Cycle the text marvosym two symbol at the caret between \\textMVTwo and \\textMVThree (adds \\usepackage{amssymb} when needed)',
    ['textMVTwo textMVThree Cycle', 'Text Marvosym Two Symbol Cycle', 'textMVTwo Cycle'], runCycleTextmvtwo268),
  cmd('audit-text-marvosym-two-symbol-notation', 'Audit Text Marvosym Two Symbol Notation',
    'Check math for pasted Unicode 2, and spelled-out "text marvosym two symbol" / "text marvosym two", with Jump buttons (read-only)',
    ['Unicode Text Marvosym Two Symbol Check', 'Spelled Text Marvosym Two Symbol Check', 'textMVTwo Check'], runAuditTextmvtwo268),
]);

export const methods = {};
