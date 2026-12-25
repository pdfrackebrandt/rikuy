// Power-user UI/UX wave 269 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. text marvosym three symbol notation ergonomics (src/ui/textmvthree269.js)
// 2. text marvosym four symbol notation ergonomics (src/ui/textmvfour269.js)
// 3. text marvosym five symbol notation ergonomics (src/ui/textmvfive269.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertTextmvthree269Edits, cycleTextmvthree269Edits, openTextmvthree269Audit } from '../ui/textmvthree269.js';
import { insertTextmvfour269Edits, cycleTextmvfour269Edits, openTextmvfour269Audit } from '../ui/textmvfour269.js';
import { insertTextmvfive269Edits, cycleTextmvfive269Edits, openTextmvfive269Audit } from '../ui/textmvfive269.js';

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
















// ---- 1. Text Marvosym Three Symbol --------------------

function runInsertTextmvthree269(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertTextmvthree269Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-text-marvosym-three-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\textMVThree' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleTextmvthree269(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleTextmvthree269Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a text marvosym three symbol such as \\textMVThree or \\textMVFour.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-text-marvosym-three-symbol-at-caret', res.pos)) return false;
  toast(app, 'Text Marvosym Three Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditTextmvthree269(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openTextmvthree269Audit(app, ctx.f);
}


// ---- 2. Text Marvosym Four Symbol --------------------

function runInsertTextmvfour269(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertTextmvfour269Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-text-marvosym-four-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\textMVFour' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleTextmvfour269(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleTextmvfour269Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a text marvosym four symbol such as \\textMVFour or \\textMVFive.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-text-marvosym-four-symbol-at-caret', res.pos)) return false;
  toast(app, 'Text Marvosym Four Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditTextmvfour269(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openTextmvfour269Audit(app, ctx.f);
}


// ---- 3. Text Marvosym Five Symbol --------------------

function runInsertTextmvfive269(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertTextmvfive269Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-text-marvosym-five-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\textMVFive' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleTextmvfive269(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleTextmvfive269Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a text marvosym five symbol such as \\textMVFive or \\textMVSix.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-text-marvosym-five-symbol-at-caret', res.pos)) return false;
  toast(app, 'Text Marvosym Five Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditTextmvfive269(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openTextmvfive269Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-text-marvosym-three-symbol', 'Insert Text Marvosym Three Symbol',
    'Insert \\textMVThree at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['textMVThree Insert', 'Text Marvosym Three Symbol Insert', 'textMVThree Insert'], runInsertTextmvthree269),
  cmd('cycle-text-marvosym-three-symbol-at-caret', 'Cycle Text Marvosym Three Symbol at Caret',
    'Cycle the text marvosym three symbol at the caret between \\textMVThree and \\textMVFour (adds \\usepackage{amssymb} when needed)',
    ['textMVThree textMVFour Cycle', 'Text Marvosym Three Symbol Cycle', 'textMVThree Cycle'], runCycleTextmvthree269),
  cmd('audit-text-marvosym-three-symbol-notation', 'Audit Text Marvosym Three Symbol Notation',
    'Check math for pasted Unicode 3, and spelled-out "text marvosym three symbol" / "text marvosym three", with Jump buttons (read-only)',
    ['Unicode Text Marvosym Three Symbol Check', 'Spelled Text Marvosym Three Symbol Check', 'textMVThree Check'], runAuditTextmvthree269),
  cmd('insert-text-marvosym-four-symbol', 'Insert Text Marvosym Four Symbol',
    'Insert \\textMVFour at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['textMVFour Insert', 'Text Marvosym Four Symbol Insert', 'textMVFour Insert'], runInsertTextmvfour269),
  cmd('cycle-text-marvosym-four-symbol-at-caret', 'Cycle Text Marvosym Four Symbol at Caret',
    'Cycle the text marvosym four symbol at the caret between \\textMVFour and \\textMVFive (adds \\usepackage{amssymb} when needed)',
    ['textMVFour textMVFive Cycle', 'Text Marvosym Four Symbol Cycle', 'textMVFour Cycle'], runCycleTextmvfour269),
  cmd('audit-text-marvosym-four-symbol-notation', 'Audit Text Marvosym Four Symbol Notation',
    'Check math for pasted Unicode 4, and spelled-out "text marvosym four symbol" / "text marvosym four", with Jump buttons (read-only)',
    ['Unicode Text Marvosym Four Symbol Check', 'Spelled Text Marvosym Four Symbol Check', 'textMVFour Check'], runAuditTextmvfour269),
  cmd('insert-text-marvosym-five-symbol', 'Insert Text Marvosym Five Symbol',
    'Insert \\textMVFive at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['textMVFive Insert', 'Text Marvosym Five Symbol Insert', 'textMVFive Insert'], runInsertTextmvfive269),
  cmd('cycle-text-marvosym-five-symbol-at-caret', 'Cycle Text Marvosym Five Symbol at Caret',
    'Cycle the text marvosym five symbol at the caret between \\textMVFive and \\textMVSix (adds \\usepackage{amssymb} when needed)',
    ['textMVFive textMVSix Cycle', 'Text Marvosym Five Symbol Cycle', 'textMVFive Cycle'], runCycleTextmvfive269),
  cmd('audit-text-marvosym-five-symbol-notation', 'Audit Text Marvosym Five Symbol Notation',
    'Check math for pasted Unicode 5, and spelled-out "text marvosym five symbol" / "text marvosym five", with Jump buttons (read-only)',
    ['Unicode Text Marvosym Five Symbol Check', 'Spelled Text Marvosym Five Symbol Check', 'textMVFive Check'], runAuditTextmvfive269),
]);

export const methods = {};
