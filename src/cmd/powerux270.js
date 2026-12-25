// Power-user UI/UX wave 270 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. text marvosym six symbol notation ergonomics (src/ui/textmvsix270.js)
// 2. text marvosym seven symbol notation ergonomics (src/ui/textmvseven270.js)
// 3. text marvosym eight symbol notation ergonomics (src/ui/textmveight270.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertTextmvsix270Edits, cycleTextmvsix270Edits, openTextmvsix270Audit } from '../ui/textmvsix270.js';
import { insertTextmvseven270Edits, cycleTextmvseven270Edits, openTextmvseven270Audit } from '../ui/textmvseven270.js';
import { insertTextmveight270Edits, cycleTextmveight270Edits, openTextmveight270Audit } from '../ui/textmveight270.js';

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
















// ---- 1. Text Marvosym Six Symbol --------------------

function runInsertTextmvsix270(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertTextmvsix270Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-text-marvosym-six-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\textMVSix' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleTextmvsix270(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleTextmvsix270Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a text marvosym six symbol such as \\textMVSix or \\textMVSeven.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-text-marvosym-six-symbol-at-caret', res.pos)) return false;
  toast(app, 'Text Marvosym Six Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditTextmvsix270(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openTextmvsix270Audit(app, ctx.f);
}


// ---- 2. Text Marvosym Seven Symbol --------------------

function runInsertTextmvseven270(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertTextmvseven270Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-text-marvosym-seven-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\textMVSeven' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleTextmvseven270(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleTextmvseven270Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a text marvosym seven symbol such as \\textMVSeven or \\textMVEight.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-text-marvosym-seven-symbol-at-caret', res.pos)) return false;
  toast(app, 'Text Marvosym Seven Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditTextmvseven270(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openTextmvseven270Audit(app, ctx.f);
}


// ---- 3. Text Marvosym Eight Symbol --------------------

function runInsertTextmveight270(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertTextmveight270Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-text-marvosym-eight-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\textMVEight' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleTextmveight270(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleTextmveight270Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a text marvosym eight symbol such as \\textMVEight or \\textMVNine.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-text-marvosym-eight-symbol-at-caret', res.pos)) return false;
  toast(app, 'Text Marvosym Eight Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditTextmveight270(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openTextmveight270Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-text-marvosym-six-symbol', 'Insert Text Marvosym Six Symbol',
    'Insert \\textMVSix at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['textMVSix Insert', 'Text Marvosym Six Symbol Insert', 'textMVSix Insert'], runInsertTextmvsix270),
  cmd('cycle-text-marvosym-six-symbol-at-caret', 'Cycle Text Marvosym Six Symbol at Caret',
    'Cycle the text marvosym six symbol at the caret between \\textMVSix and \\textMVSeven (adds \\usepackage{amssymb} when needed)',
    ['textMVSix textMVSeven Cycle', 'Text Marvosym Six Symbol Cycle', 'textMVSix Cycle'], runCycleTextmvsix270),
  cmd('audit-text-marvosym-six-symbol-notation', 'Audit Text Marvosym Six Symbol Notation',
    'Check math for pasted Unicode 6, and spelled-out "text marvosym six symbol" / "text marvosym six", with Jump buttons (read-only)',
    ['Unicode Text Marvosym Six Symbol Check', 'Spelled Text Marvosym Six Symbol Check', 'textMVSix Check'], runAuditTextmvsix270),
  cmd('insert-text-marvosym-seven-symbol', 'Insert Text Marvosym Seven Symbol',
    'Insert \\textMVSeven at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['textMVSeven Insert', 'Text Marvosym Seven Symbol Insert', 'textMVSeven Insert'], runInsertTextmvseven270),
  cmd('cycle-text-marvosym-seven-symbol-at-caret', 'Cycle Text Marvosym Seven Symbol at Caret',
    'Cycle the text marvosym seven symbol at the caret between \\textMVSeven and \\textMVEight (adds \\usepackage{amssymb} when needed)',
    ['textMVSeven textMVEight Cycle', 'Text Marvosym Seven Symbol Cycle', 'textMVSeven Cycle'], runCycleTextmvseven270),
  cmd('audit-text-marvosym-seven-symbol-notation', 'Audit Text Marvosym Seven Symbol Notation',
    'Check math for pasted Unicode 7, and spelled-out "text marvosym seven symbol" / "text marvosym seven", with Jump buttons (read-only)',
    ['Unicode Text Marvosym Seven Symbol Check', 'Spelled Text Marvosym Seven Symbol Check', 'textMVSeven Check'], runAuditTextmvseven270),
  cmd('insert-text-marvosym-eight-symbol', 'Insert Text Marvosym Eight Symbol',
    'Insert \\textMVEight at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['textMVEight Insert', 'Text Marvosym Eight Symbol Insert', 'textMVEight Insert'], runInsertTextmveight270),
  cmd('cycle-text-marvosym-eight-symbol-at-caret', 'Cycle Text Marvosym Eight Symbol at Caret',
    'Cycle the text marvosym eight symbol at the caret between \\textMVEight and \\textMVNine (adds \\usepackage{amssymb} when needed)',
    ['textMVEight textMVNine Cycle', 'Text Marvosym Eight Symbol Cycle', 'textMVEight Cycle'], runCycleTextmveight270),
  cmd('audit-text-marvosym-eight-symbol-notation', 'Audit Text Marvosym Eight Symbol Notation',
    'Check math for pasted Unicode 8, and spelled-out "text marvosym eight symbol" / "text marvosym eight", with Jump buttons (read-only)',
    ['Unicode Text Marvosym Eight Symbol Check', 'Spelled Text Marvosym Eight Symbol Check', 'textMVEight Check'], runAuditTextmveight270),
]);

export const methods = {};
