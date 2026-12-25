// Power-user UI/UX wave 237 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. textcomp sterling symbol notation ergonomics (src/ui/textsterling237.js)
// 2. textcomp blank symbol notation ergonomics (src/ui/textblank237.js)
// 3. textcomp one half symbol notation ergonomics (src/ui/textonehalf237.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertTextsterling237Edits, cycleTextsterling237Edits, openTextsterling237Audit } from '../ui/textsterling237.js';
import { insertTextblank237Edits, cycleTextblank237Edits, openTextblank237Audit } from '../ui/textblank237.js';
import { insertTextonehalf237Edits, cycleTextonehalf237Edits, openTextonehalf237Audit } from '../ui/textonehalf237.js';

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
















// ---- 1. Textcomp Sterling Symbol --------------------

function runInsertTextsterling237(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertTextsterling237Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-textcomp-sterling-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\textsterling' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleTextsterling237(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleTextsterling237Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a textcomp sterling symbol such as \\textsterling or \\pounds.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-textcomp-sterling-symbol-at-caret', res.pos)) return false;
  toast(app, 'Textcomp Sterling Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditTextsterling237(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openTextsterling237Audit(app, ctx.f);
}


// ---- 2. Textcomp Blank Symbol --------------------

function runInsertTextblank237(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertTextblank237Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-textcomp-blank-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\textblank' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleTextblank237(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleTextblank237Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a textcomp blank symbol such as \\textblank or \\textvisiblespace.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-textcomp-blank-symbol-at-caret', res.pos)) return false;
  toast(app, 'Textcomp Blank Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditTextblank237(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openTextblank237Audit(app, ctx.f);
}


// ---- 3. Textcomp One Half Symbol --------------------

function runInsertTextonehalf237(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertTextonehalf237Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-textcomp-one-half-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\textonehalf' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleTextonehalf237(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleTextonehalf237Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a textcomp one half symbol such as \\textonehalf or \\textonequarter.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-textcomp-one-half-symbol-at-caret', res.pos)) return false;
  toast(app, 'Textcomp One Half Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditTextonehalf237(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openTextonehalf237Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-textcomp-sterling-symbol', 'Insert Textcomp Sterling Symbol',
    'Insert \\textsterling at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['textsterling Insert', 'Textcomp Sterling Symbol Insert', 'textsterling Insert'], runInsertTextsterling237),
  cmd('cycle-textcomp-sterling-symbol-at-caret', 'Cycle Textcomp Sterling Symbol at Caret',
    'Cycle the textcomp sterling symbol at the caret between \\textsterling and \\pounds (adds \\usepackage{amssymb} when needed)',
    ['textsterling pounds Cycle', 'Textcomp Sterling Symbol Cycle', 'textsterling Cycle'], runCycleTextsterling237),
  cmd('audit-textcomp-sterling-symbol-notation', 'Audit Textcomp Sterling Symbol Notation',
    'Check math for pasted Unicode £, and spelled-out "textcomp sterling symbol" / "sterling symbol", with Jump buttons (read-only)',
    ['Unicode Textcomp Sterling Symbol Check', 'Spelled Textcomp Sterling Symbol Check', 'textsterling Check'], runAuditTextsterling237),
  cmd('insert-textcomp-blank-symbol', 'Insert Textcomp Blank Symbol',
    'Insert \\textblank at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['textblank Insert', 'Textcomp Blank Symbol Insert', 'textblank Insert'], runInsertTextblank237),
  cmd('cycle-textcomp-blank-symbol-at-caret', 'Cycle Textcomp Blank Symbol at Caret',
    'Cycle the textcomp blank symbol at the caret between \\textblank and \\textvisiblespace (adds \\usepackage{amssymb} when needed)',
    ['textblank textvisiblespace Cycle', 'Textcomp Blank Symbol Cycle', 'textblank Cycle'], runCycleTextblank237),
  cmd('audit-textcomp-blank-symbol-notation', 'Audit Textcomp Blank Symbol Notation',
    'Check math for pasted Unicode ␢, and spelled-out "textcomp blank symbol" / "blank symbol", with Jump buttons (read-only)',
    ['Unicode Textcomp Blank Symbol Check', 'Spelled Textcomp Blank Symbol Check', 'textblank Check'], runAuditTextblank237),
  cmd('insert-textcomp-one-half-symbol', 'Insert Textcomp One Half Symbol',
    'Insert \\textonehalf at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['textonehalf Insert', 'Textcomp One Half Symbol Insert', 'textonehalf Insert'], runInsertTextonehalf237),
  cmd('cycle-textcomp-one-half-symbol-at-caret', 'Cycle Textcomp One Half Symbol at Caret',
    'Cycle the textcomp one half symbol at the caret between \\textonehalf and \\textonequarter (adds \\usepackage{amssymb} when needed)',
    ['textonehalf textonequarter Cycle', 'Textcomp One Half Symbol Cycle', 'textonehalf Cycle'], runCycleTextonehalf237),
  cmd('audit-textcomp-one-half-symbol-notation', 'Audit Textcomp One Half Symbol Notation',
    'Check math for pasted Unicode ½, and spelled-out "textcomp one half symbol" / "one half symbol", with Jump buttons (read-only)',
    ['Unicode Textcomp One Half Symbol Check', 'Spelled Textcomp One Half Symbol Check', 'textonehalf Check'], runAuditTextonehalf237),
]);

export const methods = {};
