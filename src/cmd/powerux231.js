// Power-user UI/UX wave 231 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. textcomp won symbol notation ergonomics (src/ui/textwon231.js)
// 2. textcomp naira symbol notation ergonomics (src/ui/textnaira231.js)
// 3. textcomp peso symbol notation ergonomics (src/ui/textpeso231.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertTextwon231Edits, cycleTextwon231Edits, openTextwon231Audit } from '../ui/textwon231.js';
import { insertTextnaira231Edits, cycleTextnaira231Edits, openTextnaira231Audit } from '../ui/textnaira231.js';
import { insertTextpeso231Edits, cycleTextpeso231Edits, openTextpeso231Audit } from '../ui/textpeso231.js';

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
















// ---- 1. Textcomp Won Symbol --------------------

function runInsertTextwon231(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertTextwon231Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-textcomp-won-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\textwon' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleTextwon231(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleTextwon231Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a textcomp won symbol such as \\textwon or \\textcurrency.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-textcomp-won-symbol-at-caret', res.pos)) return false;
  toast(app, 'Textcomp Won Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditTextwon231(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openTextwon231Audit(app, ctx.f);
}


// ---- 2. Textcomp Naira Symbol --------------------

function runInsertTextnaira231(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertTextnaira231Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-textcomp-naira-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\textnaira' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleTextnaira231(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleTextnaira231Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a textcomp naira symbol such as \\textnaira or \\textcurrency.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-textcomp-naira-symbol-at-caret', res.pos)) return false;
  toast(app, 'Textcomp Naira Symbol: ' + res.from + ' ₦ ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditTextnaira231(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openTextnaira231Audit(app, ctx.f);
}


// ---- 3. Textcomp Peso Symbol --------------------

function runInsertTextpeso231(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertTextpeso231Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-textcomp-peso-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\textpeso' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleTextpeso231(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleTextpeso231Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a textcomp peso symbol such as \\textpeso or \\textcurrency.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-textcomp-peso-symbol-at-caret', res.pos)) return false;
  toast(app, 'Textcomp Peso Symbol: ' + res.from + ' ₱ ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditTextpeso231(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openTextpeso231Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-textcomp-won-symbol', 'Insert Textcomp Won Symbol',
    'Insert \\textwon at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['textwon Insert', 'Textcomp Won Symbol Insert', 'textwon Insert'], runInsertTextwon231),
  cmd('cycle-textcomp-won-symbol-at-caret', 'Cycle Textcomp Won Symbol at Caret',
    'Cycle the textcomp won symbol at the caret between \\textwon and \\textcurrency (adds \\usepackage{amssymb} when needed)',
    ['textwon textcurrency Cycle', 'Textcomp Won Symbol Cycle', 'textwon Cycle'], runCycleTextwon231),
  cmd('audit-textcomp-won-symbol-notation', 'Audit Textcomp Won Symbol Notation',
    'Check math for pasted Unicode ₩, and spelled-out "textcomp won symbol" / "won symbol", with Jump buttons (read-only)',
    ['Unicode Textcomp Won Symbol Check', 'Spelled Textcomp Won Symbol Check', 'textwon Check'], runAuditTextwon231),
  cmd('insert-textcomp-naira-symbol', 'Insert Textcomp Naira Symbol',
    'Insert \\textnaira at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['textnaira Insert', 'Textcomp Naira Symbol Insert', 'textnaira Insert'], runInsertTextnaira231),
  cmd('cycle-textcomp-naira-symbol-at-caret', 'Cycle Textcomp Naira Symbol at Caret',
    'Cycle the textcomp naira symbol at the caret between \\textnaira and \\textcurrency (adds \\usepackage{amssymb} when needed)',
    ['textnaira textcurrency Cycle', 'Textcomp Naira Symbol Cycle', 'textnaira Cycle'], runCycleTextnaira231),
  cmd('audit-textcomp-naira-symbol-notation', 'Audit Textcomp Naira Symbol Notation',
    'Check math for pasted Unicode ₦, and spelled-out "textcomp naira symbol" / "naira symbol", with Jump buttons (read-only)',
    ['Unicode Textcomp Naira Symbol Check', 'Spelled Textcomp Naira Symbol Check', 'textnaira Check'], runAuditTextnaira231),
  cmd('insert-textcomp-peso-symbol', 'Insert Textcomp Peso Symbol',
    'Insert \\textpeso at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['textpeso Insert', 'Textcomp Peso Symbol Insert', 'textpeso Insert'], runInsertTextpeso231),
  cmd('cycle-textcomp-peso-symbol-at-caret', 'Cycle Textcomp Peso Symbol at Caret',
    'Cycle the textcomp peso symbol at the caret between \\textpeso and \\textcurrency (adds \\usepackage{amssymb} when needed)',
    ['textpeso textcurrency Cycle', 'Textcomp Peso Symbol Cycle', 'textpeso Cycle'], runCycleTextpeso231),
  cmd('audit-textcomp-peso-symbol-notation', 'Audit Textcomp Peso Symbol Notation',
    'Check math for pasted Unicode ₱, and spelled-out "textcomp peso symbol" / "peso symbol", with Jump buttons (read-only)',
    ['Unicode Textcomp Peso Symbol Check', 'Spelled Textcomp Peso Symbol Check', 'textpeso Check'], runAuditTextpeso231),
]);

export const methods = {};
