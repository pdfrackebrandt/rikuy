// Power-user UI/UX wave 252 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. textcomp centered asterisk symbol notation ergonomics (src/ui/textasteriskcentered252.js)
// 2. textcomp mho symbol notation ergonomics (src/ui/textmho252.js)
// 3. textcomp old style dollar symbol notation ergonomics (src/ui/textdollaroldstyle252.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertTextasteriskcentered252Edits, cycleTextasteriskcentered252Edits, openTextasteriskcentered252Audit } from '../ui/textasteriskcentered252.js';
import { insertTextmho252Edits, cycleTextmho252Edits, openTextmho252Audit } from '../ui/textmho252.js';
import { insertTextdollaroldstyle252Edits, cycleTextdollaroldstyle252Edits, openTextdollaroldstyle252Audit } from '../ui/textdollaroldstyle252.js';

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
















// ---- 1. Textcomp Centered Asterisk Symbol --------------------

function runInsertTextasteriskcentered252(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertTextasteriskcentered252Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-textcomp-centered-asterisk-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\textasteriskcentered' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleTextasteriskcentered252(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleTextasteriskcentered252Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a textcomp centered asterisk symbol such as \\textasteriskcentered or \\textperiodcentered.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-textcomp-centered-asterisk-symbol-at-caret', res.pos)) return false;
  toast(app, 'Textcomp Centered Asterisk Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditTextasteriskcentered252(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openTextasteriskcentered252Audit(app, ctx.f);
}


// ---- 2. Textcomp Mho Symbol --------------------

function runInsertTextmho252(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertTextmho252Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-textcomp-mho-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\textmho' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleTextmho252(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleTextmho252Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a textcomp mho symbol such as \\textmho or \\textohm.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-textcomp-mho-symbol-at-caret', res.pos)) return false;
  toast(app, 'Textcomp Mho Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditTextmho252(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openTextmho252Audit(app, ctx.f);
}


// ---- 3. Textcomp Old Style Dollar Symbol --------------------

function runInsertTextdollaroldstyle252(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertTextdollaroldstyle252Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-textcomp-old-style-dollar-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\textdollaroldstyle' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleTextdollaroldstyle252(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleTextdollaroldstyle252Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a textcomp old style dollar symbol such as \\textdollaroldstyle or \\textdollar.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-textcomp-old-style-dollar-symbol-at-caret', res.pos)) return false;
  toast(app, 'Textcomp Old Style Dollar Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditTextdollaroldstyle252(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openTextdollaroldstyle252Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-textcomp-centered-asterisk-symbol', 'Insert Textcomp Centered Asterisk Symbol',
    'Insert \\textasteriskcentered at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['textasteriskcentered Insert', 'Textcomp Centered Asterisk Symbol Insert', 'textasteriskcentered Insert'], runInsertTextasteriskcentered252),
  cmd('cycle-textcomp-centered-asterisk-symbol-at-caret', 'Cycle Textcomp Centered Asterisk Symbol at Caret',
    'Cycle the textcomp centered asterisk symbol at the caret between \\textasteriskcentered and \\textperiodcentered (adds \\usepackage{amssymb} when needed)',
    ['textasteriskcentered textperiodcentered Cycle', 'Textcomp Centered Asterisk Symbol Cycle', 'textasteriskcentered Cycle'], runCycleTextasteriskcentered252),
  cmd('audit-textcomp-centered-asterisk-symbol-notation', 'Audit Textcomp Centered Asterisk Symbol Notation',
    'Check math for pasted Unicode ∗, and spelled-out "textcomp centered asterisk symbol" / "centered asterisk symbol", with Jump buttons (read-only)',
    ['Unicode Textcomp Centered Asterisk Symbol Check', 'Spelled Textcomp Centered Asterisk Symbol Check', 'textasteriskcentered Check'], runAuditTextasteriskcentered252),
  cmd('insert-textcomp-mho-symbol', 'Insert Textcomp Mho Symbol',
    'Insert \\textmho at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['textmho Insert', 'Textcomp Mho Symbol Insert', 'textmho Insert'], runInsertTextmho252),
  cmd('cycle-textcomp-mho-symbol-at-caret', 'Cycle Textcomp Mho Symbol at Caret',
    'Cycle the textcomp mho symbol at the caret between \\textmho and \\textohm (adds \\usepackage{amssymb} when needed)',
    ['textmho textohm Cycle', 'Textcomp Mho Symbol Cycle', 'textmho Cycle'], runCycleTextmho252),
  cmd('audit-textcomp-mho-symbol-notation', 'Audit Textcomp Mho Symbol Notation',
    'Check math for pasted Unicode ℧, and spelled-out "textcomp mho symbol" / "mho symbol", with Jump buttons (read-only)',
    ['Unicode Textcomp Mho Symbol Check', 'Spelled Textcomp Mho Symbol Check', 'textmho Check'], runAuditTextmho252),
  cmd('insert-textcomp-old-style-dollar-symbol', 'Insert Textcomp Old Style Dollar Symbol',
    'Insert \\textdollaroldstyle at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['textdollaroldstyle Insert', 'Textcomp Old Style Dollar Symbol Insert', 'textdollaroldstyle Insert'], runInsertTextdollaroldstyle252),
  cmd('cycle-textcomp-old-style-dollar-symbol-at-caret', 'Cycle Textcomp Old Style Dollar Symbol at Caret',
    'Cycle the textcomp old style dollar symbol at the caret between \\textdollaroldstyle and \\textdollar (adds \\usepackage{amssymb} when needed)',
    ['textdollaroldstyle textdollar Cycle', 'Textcomp Old Style Dollar Symbol Cycle', 'textdollaroldstyle Cycle'], runCycleTextdollaroldstyle252),
  cmd('audit-textcomp-old-style-dollar-symbol-notation', 'Audit Textcomp Old Style Dollar Symbol Notation',
    'Check math for pasted Unicode ＄, and spelled-out "textcomp old style dollar symbol" / "old style dollar symbol", with Jump buttons (read-only)',
    ['Unicode Textcomp Old Style Dollar Symbol Check', 'Spelled Textcomp Old Style Dollar Symbol Check', 'textdollaroldstyle Check'], runAuditTextdollaroldstyle252),
]);

export const methods = {};
