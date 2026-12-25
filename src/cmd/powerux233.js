// Power-user UI/UX wave 233 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. textcomp guarani symbol notation ergonomics (src/ui/textguarani233.js)
// 2. textcomp colon sign symbol notation ergonomics (src/ui/textcolonmonetary233.js)
// 3. textcomp discount symbol notation ergonomics (src/ui/textdiscount233.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertTextguarani233Edits, cycleTextguarani233Edits, openTextguarani233Audit } from '../ui/textguarani233.js';
import { insertTextcolonmonetary233Edits, cycleTextcolonmonetary233Edits, openTextcolonmonetary233Audit } from '../ui/textcolonmonetary233.js';
import { insertTextdiscount233Edits, cycleTextdiscount233Edits, openTextdiscount233Audit } from '../ui/textdiscount233.js';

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
















// ---- 1. Textcomp Guarani Symbol --------------------

function runInsertTextguarani233(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertTextguarani233Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-textcomp-guarani-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\textguarani' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleTextguarani233(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleTextguarani233Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a textcomp guarani symbol such as \\textguarani or \\textcurrency.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-textcomp-guarani-symbol-at-caret', res.pos)) return false;
  toast(app, 'Textcomp Guarani Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditTextguarani233(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openTextguarani233Audit(app, ctx.f);
}


// ---- 2. Textcomp Colon Sign Symbol --------------------

function runInsertTextcolonmonetary233(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertTextcolonmonetary233Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-textcomp-colon-sign-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\textcolonmonetary' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleTextcolonmonetary233(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleTextcolonmonetary233Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a textcomp colon sign symbol such as \\textcolonmonetary or \\textcent.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-textcomp-colon-sign-symbol-at-caret', res.pos)) return false;
  toast(app, 'Textcomp Colon Sign Symbol: ' + res.from + ' ₡ ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditTextcolonmonetary233(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openTextcolonmonetary233Audit(app, ctx.f);
}


// ---- 3. Textcomp Discount Symbol --------------------

function runInsertTextdiscount233(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertTextdiscount233Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-textcomp-discount-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\textdiscount' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleTextdiscount233(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleTextdiscount233Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a textcomp discount symbol such as \\textdiscount or \\%.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-textcomp-discount-symbol-at-caret', res.pos)) return false;
  toast(app, 'Textcomp Discount Symbol: ' + res.from + ' ⁒ ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditTextdiscount233(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openTextdiscount233Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-textcomp-guarani-symbol', 'Insert Textcomp Guarani Symbol',
    'Insert \\textguarani at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['textguarani Insert', 'Textcomp Guarani Symbol Insert', 'textguarani Insert'], runInsertTextguarani233),
  cmd('cycle-textcomp-guarani-symbol-at-caret', 'Cycle Textcomp Guarani Symbol at Caret',
    'Cycle the textcomp guarani symbol at the caret between \\textguarani and \\textcurrency (adds \\usepackage{amssymb} when needed)',
    ['textguarani textcurrency Cycle', 'Textcomp Guarani Symbol Cycle', 'textguarani Cycle'], runCycleTextguarani233),
  cmd('audit-textcomp-guarani-symbol-notation', 'Audit Textcomp Guarani Symbol Notation',
    'Check math for pasted Unicode ₲, and spelled-out "textcomp guarani symbol" / "guarani symbol", with Jump buttons (read-only)',
    ['Unicode Textcomp Guarani Symbol Check', 'Spelled Textcomp Guarani Symbol Check', 'textguarani Check'], runAuditTextguarani233),
  cmd('insert-textcomp-colon-sign-symbol', 'Insert Textcomp Colon Sign Symbol',
    'Insert \\textcolonmonetary at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['textcolonmonetary Insert', 'Textcomp Colon Sign Symbol Insert', 'textcolonmonetary Insert'], runInsertTextcolonmonetary233),
  cmd('cycle-textcomp-colon-sign-symbol-at-caret', 'Cycle Textcomp Colon Sign Symbol at Caret',
    'Cycle the textcomp colon sign symbol at the caret between \\textcolonmonetary and \\textcent (adds \\usepackage{amssymb} when needed)',
    ['textcolonmonetary textcent Cycle', 'Textcomp Colon Sign Symbol Cycle', 'textcolonmonetary Cycle'], runCycleTextcolonmonetary233),
  cmd('audit-textcomp-colon-sign-symbol-notation', 'Audit Textcomp Colon Sign Symbol Notation',
    'Check math for pasted Unicode ₡, and spelled-out "textcomp colon sign symbol" / "colon sign symbol", with Jump buttons (read-only)',
    ['Unicode Textcomp Colon Sign Symbol Check', 'Spelled Textcomp Colon Sign Symbol Check', 'textcolonmonetary Check'], runAuditTextcolonmonetary233),
  cmd('insert-textcomp-discount-symbol', 'Insert Textcomp Discount Symbol',
    'Insert \\textdiscount at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['textdiscount Insert', 'Textcomp Discount Symbol Insert', 'textdiscount Insert'], runInsertTextdiscount233),
  cmd('cycle-textcomp-discount-symbol-at-caret', 'Cycle Textcomp Discount Symbol at Caret',
    'Cycle the textcomp discount symbol at the caret between \\textdiscount and \\% (adds \\usepackage{amssymb} when needed)',
    ['textdiscount % Cycle', 'Textcomp Discount Symbol Cycle', 'textdiscount Cycle'], runCycleTextdiscount233),
  cmd('audit-textcomp-discount-symbol-notation', 'Audit Textcomp Discount Symbol Notation',
    'Check math for pasted Unicode ⁒, and spelled-out "textcomp discount symbol" / "discount symbol", with Jump buttons (read-only)',
    ['Unicode Textcomp Discount Symbol Check', 'Spelled Textcomp Discount Symbol Check', 'textdiscount Check'], runAuditTextdiscount233),
]);

export const methods = {};
