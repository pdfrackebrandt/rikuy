// Power-user UI/UX wave 255 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. textcomp cent symbol notation ergonomics (src/ui/textcent255.js)
// 2. textcomp euro symbol notation ergonomics (src/ui/texteuro255.js)
// 3. textcomp estimated symbol notation ergonomics (src/ui/textestimated255.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertTextcent255Edits, cycleTextcent255Edits, openTextcent255Audit } from '../ui/textcent255.js';
import { insertTexteuro255Edits, cycleTexteuro255Edits, openTexteuro255Audit } from '../ui/texteuro255.js';
import { insertTextestimated255Edits, cycleTextestimated255Edits, openTextestimated255Audit } from '../ui/textestimated255.js';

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
















// ---- 1. Textcomp Cent Symbol --------------------

function runInsertTextcent255(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertTextcent255Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-textcomp-cent-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\textcent' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleTextcent255(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleTextcent255Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a textcomp cent symbol such as \\textcent or \\textcentoldstyle.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-textcomp-cent-symbol-at-caret', res.pos)) return false;
  toast(app, 'Textcomp Cent Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditTextcent255(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openTextcent255Audit(app, ctx.f);
}


// ---- 2. Textcomp Euro Symbol --------------------

function runInsertTexteuro255(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertTexteuro255Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-textcomp-euro-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\texteuro' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleTexteuro255(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleTexteuro255Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a textcomp euro symbol such as \\texteuro or \\euro.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-textcomp-euro-symbol-at-caret', res.pos)) return false;
  toast(app, 'Textcomp Euro Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditTexteuro255(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openTexteuro255Audit(app, ctx.f);
}


// ---- 3. Textcomp Estimated Symbol --------------------

function runInsertTextestimated255(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertTextestimated255Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-textcomp-estimated-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\textestimated' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleTextestimated255(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleTextestimated255Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a textcomp estimated symbol such as \\textestimated or \\textmho.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-textcomp-estimated-symbol-at-caret', res.pos)) return false;
  toast(app, 'Textcomp Estimated Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditTextestimated255(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openTextestimated255Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-textcomp-cent-symbol', 'Insert Textcomp Cent Symbol',
    'Insert \\textcent at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['textcent Insert', 'Textcomp Cent Symbol Insert', 'textcent Insert'], runInsertTextcent255),
  cmd('cycle-textcomp-cent-symbol-at-caret', 'Cycle Textcomp Cent Symbol at Caret',
    'Cycle the textcomp cent symbol at the caret between \\textcent and \\textcentoldstyle (adds \\usepackage{amssymb} when needed)',
    ['textcent textcentoldstyle Cycle', 'Textcomp Cent Symbol Cycle', 'textcent Cycle'], runCycleTextcent255),
  cmd('audit-textcomp-cent-symbol-notation', 'Audit Textcomp Cent Symbol Notation',
    'Check math for pasted Unicode ¢, and spelled-out "textcomp cent symbol" / "cent symbol", with Jump buttons (read-only)',
    ['Unicode Textcomp Cent Symbol Check', 'Spelled Textcomp Cent Symbol Check', 'textcent Check'], runAuditTextcent255),
  cmd('insert-textcomp-euro-symbol', 'Insert Textcomp Euro Symbol',
    'Insert \\texteuro at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['texteuro Insert', 'Textcomp Euro Symbol Insert', 'texteuro Insert'], runInsertTexteuro255),
  cmd('cycle-textcomp-euro-symbol-at-caret', 'Cycle Textcomp Euro Symbol at Caret',
    'Cycle the textcomp euro symbol at the caret between \\texteuro and \\euro (adds \\usepackage{amssymb} when needed)',
    ['texteuro euro Cycle', 'Textcomp Euro Symbol Cycle', 'texteuro Cycle'], runCycleTexteuro255),
  cmd('audit-textcomp-euro-symbol-notation', 'Audit Textcomp Euro Symbol Notation',
    'Check math for pasted Unicode €, and spelled-out "textcomp euro symbol" / "euro symbol", with Jump buttons (read-only)',
    ['Unicode Textcomp Euro Symbol Check', 'Spelled Textcomp Euro Symbol Check', 'texteuro Check'], runAuditTexteuro255),
  cmd('insert-textcomp-estimated-symbol', 'Insert Textcomp Estimated Symbol',
    'Insert \\textestimated at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['textestimated Insert', 'Textcomp Estimated Symbol Insert', 'textestimated Insert'], runInsertTextestimated255),
  cmd('cycle-textcomp-estimated-symbol-at-caret', 'Cycle Textcomp Estimated Symbol at Caret',
    'Cycle the textcomp estimated symbol at the caret between \\textestimated and \\textmho (adds \\usepackage{amssymb} when needed)',
    ['textestimated textmho Cycle', 'Textcomp Estimated Symbol Cycle', 'textestimated Cycle'], runCycleTextestimated255),
  cmd('audit-textcomp-estimated-symbol-notation', 'Audit Textcomp Estimated Symbol Notation',
    'Check math for pasted Unicode ℮, and spelled-out "textcomp estimated symbol" / "estimated symbol", with Jump buttons (read-only)',
    ['Unicode Textcomp Estimated Symbol Check', 'Spelled Textcomp Estimated Symbol Check', 'textestimated Check'], runAuditTextestimated255),
]);

export const methods = {};
