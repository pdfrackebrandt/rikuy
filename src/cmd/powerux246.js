// Power-user UI/UX wave 246 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. textcomp copyright symbol notation ergonomics (src/ui/textcopyright246.js)
// 2. textcomp registered symbol notation ergonomics (src/ui/textregistered246.js)
// 3. textcomp trademark symbol notation ergonomics (src/ui/texttrademark246.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertTextcopyright246Edits, cycleTextcopyright246Edits, openTextcopyright246Audit } from '../ui/textcopyright246.js';
import { insertTextregistered246Edits, cycleTextregistered246Edits, openTextregistered246Audit } from '../ui/textregistered246.js';
import { insertTexttrademark246Edits, cycleTexttrademark246Edits, openTexttrademark246Audit } from '../ui/texttrademark246.js';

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
















// ---- 1. Textcomp Copyright Symbol --------------------

function runInsertTextcopyright246(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertTextcopyright246Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-textcomp-copyright-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\textcopyright' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleTextcopyright246(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleTextcopyright246Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a textcomp copyright symbol such as \\textcopyright or \\copyright.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-textcomp-copyright-symbol-at-caret', res.pos)) return false;
  toast(app, 'Textcomp Copyright Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditTextcopyright246(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openTextcopyright246Audit(app, ctx.f);
}


// ---- 2. Textcomp Registered Symbol --------------------

function runInsertTextregistered246(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertTextregistered246Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-textcomp-registered-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\textregistered' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleTextregistered246(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleTextregistered246Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a textcomp registered symbol such as \\textregistered or \\circledR.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-textcomp-registered-symbol-at-caret', res.pos)) return false;
  toast(app, 'Textcomp Registered Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditTextregistered246(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openTextregistered246Audit(app, ctx.f);
}


// ---- 3. Textcomp Trademark Symbol --------------------

function runInsertTexttrademark246(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertTexttrademark246Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-textcomp-trademark-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\texttrademark' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleTexttrademark246(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleTexttrademark246Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a textcomp trademark symbol such as \\texttrademark or \\textservicemark.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-textcomp-trademark-symbol-at-caret', res.pos)) return false;
  toast(app, 'Textcomp Trademark Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditTexttrademark246(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openTexttrademark246Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-textcomp-copyright-symbol', 'Insert Textcomp Copyright Symbol',
    'Insert \\textcopyright at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['textcopyright Insert', 'Textcomp Copyright Symbol Insert', 'textcopyright Insert'], runInsertTextcopyright246),
  cmd('cycle-textcomp-copyright-symbol-at-caret', 'Cycle Textcomp Copyright Symbol at Caret',
    'Cycle the textcomp copyright symbol at the caret between \\textcopyright and \\copyright (adds \\usepackage{amssymb} when needed)',
    ['textcopyright copyright Cycle', 'Textcomp Copyright Symbol Cycle', 'textcopyright Cycle'], runCycleTextcopyright246),
  cmd('audit-textcomp-copyright-symbol-notation', 'Audit Textcomp Copyright Symbol Notation',
    'Check math for pasted Unicode ©, and spelled-out "textcomp copyright symbol" / "copyright symbol", with Jump buttons (read-only)',
    ['Unicode Textcomp Copyright Symbol Check', 'Spelled Textcomp Copyright Symbol Check', 'textcopyright Check'], runAuditTextcopyright246),
  cmd('insert-textcomp-registered-symbol', 'Insert Textcomp Registered Symbol',
    'Insert \\textregistered at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['textregistered Insert', 'Textcomp Registered Symbol Insert', 'textregistered Insert'], runInsertTextregistered246),
  cmd('cycle-textcomp-registered-symbol-at-caret', 'Cycle Textcomp Registered Symbol at Caret',
    'Cycle the textcomp registered symbol at the caret between \\textregistered and \\circledR (adds \\usepackage{amssymb} when needed)',
    ['textregistered circledR Cycle', 'Textcomp Registered Symbol Cycle', 'textregistered Cycle'], runCycleTextregistered246),
  cmd('audit-textcomp-registered-symbol-notation', 'Audit Textcomp Registered Symbol Notation',
    'Check math for pasted Unicode ®, and spelled-out "textcomp registered symbol" / "registered symbol", with Jump buttons (read-only)',
    ['Unicode Textcomp Registered Symbol Check', 'Spelled Textcomp Registered Symbol Check', 'textregistered Check'], runAuditTextregistered246),
  cmd('insert-textcomp-trademark-symbol', 'Insert Textcomp Trademark Symbol',
    'Insert \\texttrademark at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['texttrademark Insert', 'Textcomp Trademark Symbol Insert', 'texttrademark Insert'], runInsertTexttrademark246),
  cmd('cycle-textcomp-trademark-symbol-at-caret', 'Cycle Textcomp Trademark Symbol at Caret',
    'Cycle the textcomp trademark symbol at the caret between \\texttrademark and \\textservicemark (adds \\usepackage{amssymb} when needed)',
    ['texttrademark textservicemark Cycle', 'Textcomp Trademark Symbol Cycle', 'texttrademark Cycle'], runCycleTexttrademark246),
  cmd('audit-textcomp-trademark-symbol-notation', 'Audit Textcomp Trademark Symbol Notation',
    'Check math for pasted Unicode ™, and spelled-out "textcomp trademark symbol" / "trademark symbol", with Jump buttons (read-only)',
    ['Unicode Textcomp Trademark Symbol Check', 'Spelled Textcomp Trademark Symbol Check', 'texttrademark Check'], runAuditTexttrademark246),
]);

export const methods = {};
