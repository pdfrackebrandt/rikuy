// Power-user UI/UX wave 271 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. text marvosym nine symbol notation ergonomics (src/ui/textmvnine271.js)
// 2. text marvosym at symbol notation ergonomics (src/ui/textmvat271.js)
// 3. text marvosym comma symbol notation ergonomics (src/ui/textmvcomma271.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertTextmvnine271Edits, cycleTextmvnine271Edits, openTextmvnine271Audit } from '../ui/textmvnine271.js';
import { insertTextmvat271Edits, cycleTextmvat271Edits, openTextmvat271Audit } from '../ui/textmvat271.js';
import { insertTextmvcomma271Edits, cycleTextmvcomma271Edits, openTextmvcomma271Audit } from '../ui/textmvcomma271.js';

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
















// ---- 1. Text Marvosym Nine Symbol --------------------

function runInsertTextmvnine271(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertTextmvnine271Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-text-marvosym-nine-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\textMVNine' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleTextmvnine271(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleTextmvnine271Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a text marvosym nine symbol such as \\textMVNine or \\textMVZero.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-text-marvosym-nine-symbol-at-caret', res.pos)) return false;
  toast(app, 'Text Marvosym Nine Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditTextmvnine271(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openTextmvnine271Audit(app, ctx.f);
}


// ---- 2. Text Marvosym At Symbol --------------------

function runInsertTextmvat271(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertTextmvat271Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-text-marvosym-at-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\textMVAt' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleTextmvat271(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleTextmvat271Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a text marvosym at symbol such as \\textMVAt or \\textMVComma.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-text-marvosym-at-symbol-at-caret', res.pos)) return false;
  toast(app, 'Text Marvosym At Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditTextmvat271(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openTextmvat271Audit(app, ctx.f);
}


// ---- 3. Text Marvosym Comma Symbol --------------------

function runInsertTextmvcomma271(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertTextmvcomma271Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-text-marvosym-comma-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\textMVComma' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleTextmvcomma271(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleTextmvcomma271Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a text marvosym comma symbol such as \\textMVComma or \\textMVPeriod.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-text-marvosym-comma-symbol-at-caret', res.pos)) return false;
  toast(app, 'Text Marvosym Comma Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditTextmvcomma271(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openTextmvcomma271Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-text-marvosym-nine-symbol', 'Insert Text Marvosym Nine Symbol',
    'Insert \\textMVNine at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['textMVNine Insert', 'Text Marvosym Nine Symbol Insert', 'textMVNine Insert'], runInsertTextmvnine271),
  cmd('cycle-text-marvosym-nine-symbol-at-caret', 'Cycle Text Marvosym Nine Symbol at Caret',
    'Cycle the text marvosym nine symbol at the caret between \\textMVNine and \\textMVZero (adds \\usepackage{amssymb} when needed)',
    ['textMVNine textMVZero Cycle', 'Text Marvosym Nine Symbol Cycle', 'textMVNine Cycle'], runCycleTextmvnine271),
  cmd('audit-text-marvosym-nine-symbol-notation', 'Audit Text Marvosym Nine Symbol Notation',
    'Check math for pasted Unicode 9, and spelled-out "text marvosym nine symbol" / "text marvosym nine", with Jump buttons (read-only)',
    ['Unicode Text Marvosym Nine Symbol Check', 'Spelled Text Marvosym Nine Symbol Check', 'textMVNine Check'], runAuditTextmvnine271),
  cmd('insert-text-marvosym-at-symbol', 'Insert Text Marvosym At Symbol',
    'Insert \\textMVAt at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['textMVAt Insert', 'Text Marvosym At Symbol Insert', 'textMVAt Insert'], runInsertTextmvat271),
  cmd('cycle-text-marvosym-at-symbol-at-caret', 'Cycle Text Marvosym At Symbol at Caret',
    'Cycle the text marvosym at symbol at the caret between \\textMVAt and \\textMVComma (adds \\usepackage{amssymb} when needed)',
    ['textMVAt textMVComma Cycle', 'Text Marvosym At Symbol Cycle', 'textMVAt Cycle'], runCycleTextmvat271),
  cmd('audit-text-marvosym-at-symbol-notation', 'Audit Text Marvosym At Symbol Notation',
    'Check math for pasted Unicode @, and spelled-out "text marvosym at symbol" / "text marvosym at", with Jump buttons (read-only)',
    ['Unicode Text Marvosym At Symbol Check', 'Spelled Text Marvosym At Symbol Check', 'textMVAt Check'], runAuditTextmvat271),
  cmd('insert-text-marvosym-comma-symbol', 'Insert Text Marvosym Comma Symbol',
    'Insert \\textMVComma at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['textMVComma Insert', 'Text Marvosym Comma Symbol Insert', 'textMVComma Insert'], runInsertTextmvcomma271),
  cmd('cycle-text-marvosym-comma-symbol-at-caret', 'Cycle Text Marvosym Comma Symbol at Caret',
    'Cycle the text marvosym comma symbol at the caret between \\textMVComma and \\textMVPeriod (adds \\usepackage{amssymb} when needed)',
    ['textMVComma textMVPeriod Cycle', 'Text Marvosym Comma Symbol Cycle', 'textMVComma Cycle'], runCycleTextmvcomma271),
  cmd('audit-text-marvosym-comma-symbol-notation', 'Audit Text Marvosym Comma Symbol Notation',
    'Check math for pasted Unicode ,, and spelled-out "text marvosym comma symbol" / "text marvosym comma", with Jump buttons (read-only)',
    ['Unicode Text Marvosym Comma Symbol Check', 'Spelled Text Marvosym Comma Symbol Check', 'textMVComma Check'], runAuditTextmvcomma271),
]);

export const methods = {};
