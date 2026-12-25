// Power-user UI/UX wave 234 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. textcomp per ten thousand symbol notation ergonomics (src/ui/textpertenthousand234.js)
// 2. textcomp section sign symbol notation ergonomics (src/ui/textsection234.js)
// 3. textcomp feminine ordinal symbol notation ergonomics (src/ui/textordfeminine234.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertTextpertenthousand234Edits, cycleTextpertenthousand234Edits, openTextpertenthousand234Audit } from '../ui/textpertenthousand234.js';
import { insertTextsection234Edits, cycleTextsection234Edits, openTextsection234Audit } from '../ui/textsection234.js';
import { insertTextordfeminine234Edits, cycleTextordfeminine234Edits, openTextordfeminine234Audit } from '../ui/textordfeminine234.js';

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
















// ---- 1. Textcomp Per Ten Thousand Symbol --------------------

function runInsertTextpertenthousand234(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertTextpertenthousand234Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-textcomp-per-ten-thousand-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\textpertenthousand' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleTextpertenthousand234(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleTextpertenthousand234Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a textcomp per ten thousand symbol such as \\textpertenthousand or \\textperthousand.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-textcomp-per-ten-thousand-symbol-at-caret', res.pos)) return false;
  toast(app, 'Textcomp Per Ten Thousand Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditTextpertenthousand234(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openTextpertenthousand234Audit(app, ctx.f);
}


// ---- 2. Textcomp Section Sign Symbol --------------------

function runInsertTextsection234(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertTextsection234Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-textcomp-section-sign-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\textsection' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleTextsection234(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleTextsection234Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a textcomp section sign symbol such as \\textsection or \\S.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-textcomp-section-sign-symbol-at-caret', res.pos)) return false;
  toast(app, 'Textcomp Section Sign Symbol: ' + res.from + ' § ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditTextsection234(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openTextsection234Audit(app, ctx.f);
}


// ---- 3. Textcomp Feminine Ordinal Symbol --------------------

function runInsertTextordfeminine234(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertTextordfeminine234Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-textcomp-feminine-ordinal-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\textordfeminine' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleTextordfeminine234(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleTextordfeminine234Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a textcomp feminine ordinal symbol such as \\textordfeminine or \\textordmasculine.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-textcomp-feminine-ordinal-symbol-at-caret', res.pos)) return false;
  toast(app, 'Textcomp Feminine Ordinal Symbol: ' + res.from + ' ª ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditTextordfeminine234(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openTextordfeminine234Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-textcomp-per-ten-thousand-symbol', 'Insert Textcomp Per Ten Thousand Symbol',
    'Insert \\textpertenthousand at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['textpertenthousand Insert', 'Textcomp Per Ten Thousand Symbol Insert', 'textpertenthousand Insert'], runInsertTextpertenthousand234),
  cmd('cycle-textcomp-per-ten-thousand-symbol-at-caret', 'Cycle Textcomp Per Ten Thousand Symbol at Caret',
    'Cycle the textcomp per ten thousand symbol at the caret between \\textpertenthousand and \\textperthousand (adds \\usepackage{amssymb} when needed)',
    ['textpertenthousand textperthousand Cycle', 'Textcomp Per Ten Thousand Symbol Cycle', 'textpertenthousand Cycle'], runCycleTextpertenthousand234),
  cmd('audit-textcomp-per-ten-thousand-symbol-notation', 'Audit Textcomp Per Ten Thousand Symbol Notation',
    'Check math for pasted Unicode ‱, and spelled-out "textcomp per ten thousand symbol" / "per ten thousand symbol", with Jump buttons (read-only)',
    ['Unicode Textcomp Per Ten Thousand Symbol Check', 'Spelled Textcomp Per Ten Thousand Symbol Check', 'textpertenthousand Check'], runAuditTextpertenthousand234),
  cmd('insert-textcomp-section-sign-symbol', 'Insert Textcomp Section Sign Symbol',
    'Insert \\textsection at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['textsection Insert', 'Textcomp Section Sign Symbol Insert', 'textsection Insert'], runInsertTextsection234),
  cmd('cycle-textcomp-section-sign-symbol-at-caret', 'Cycle Textcomp Section Sign Symbol at Caret',
    'Cycle the textcomp section sign symbol at the caret between \\textsection and \\S (adds \\usepackage{amssymb} when needed)',
    ['textsection S Cycle', 'Textcomp Section Sign Symbol Cycle', 'textsection Cycle'], runCycleTextsection234),
  cmd('audit-textcomp-section-sign-symbol-notation', 'Audit Textcomp Section Sign Symbol Notation',
    'Check math for pasted Unicode §, and spelled-out "textcomp section sign symbol" / "section sign symbol", with Jump buttons (read-only)',
    ['Unicode Textcomp Section Sign Symbol Check', 'Spelled Textcomp Section Sign Symbol Check', 'textsection Check'], runAuditTextsection234),
  cmd('insert-textcomp-feminine-ordinal-symbol', 'Insert Textcomp Feminine Ordinal Symbol',
    'Insert \\textordfeminine at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['textordfeminine Insert', 'Textcomp Feminine Ordinal Symbol Insert', 'textordfeminine Insert'], runInsertTextordfeminine234),
  cmd('cycle-textcomp-feminine-ordinal-symbol-at-caret', 'Cycle Textcomp Feminine Ordinal Symbol at Caret',
    'Cycle the textcomp feminine ordinal symbol at the caret between \\textordfeminine and \\textordmasculine (adds \\usepackage{amssymb} when needed)',
    ['textordfeminine textordmasculine Cycle', 'Textcomp Feminine Ordinal Symbol Cycle', 'textordfeminine Cycle'], runCycleTextordfeminine234),
  cmd('audit-textcomp-feminine-ordinal-symbol-notation', 'Audit Textcomp Feminine Ordinal Symbol Notation',
    'Check math for pasted Unicode ª, and spelled-out "textcomp feminine ordinal symbol" / "feminine ordinal symbol", with Jump buttons (read-only)',
    ['Unicode Textcomp Feminine Ordinal Symbol Check', 'Spelled Textcomp Feminine Ordinal Symbol Check', 'textordfeminine Check'], runAuditTextordfeminine234),
]);

export const methods = {};
