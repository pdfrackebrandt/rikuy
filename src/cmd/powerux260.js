// Power-user UI/UX wave 260 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. textcomp one oldstyle symbol notation ergonomics (src/ui/textoneoldstyle260.js)
// 2. textcomp two oldstyle symbol notation ergonomics (src/ui/texttwooldstyle260.js)
// 3. textcomp three oldstyle symbol notation ergonomics (src/ui/textthreeoldstyle260.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertTextoneoldstyle260Edits, cycleTextoneoldstyle260Edits, openTextoneoldstyle260Audit } from '../ui/textoneoldstyle260.js';
import { insertTexttwooldstyle260Edits, cycleTexttwooldstyle260Edits, openTexttwooldstyle260Audit } from '../ui/texttwooldstyle260.js';
import { insertTextthreeoldstyle260Edits, cycleTextthreeoldstyle260Edits, openTextthreeoldstyle260Audit } from '../ui/textthreeoldstyle260.js';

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
















// ---- 1. Textcomp One Oldstyle Symbol --------------------

function runInsertTextoneoldstyle260(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertTextoneoldstyle260Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-textcomp-one-oldstyle-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\textoneoldstyle' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleTextoneoldstyle260(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleTextoneoldstyle260Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a textcomp one oldstyle symbol such as \\textoneoldstyle or \\texttwooldstyle.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-textcomp-one-oldstyle-symbol-at-caret', res.pos)) return false;
  toast(app, 'Textcomp One Oldstyle Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditTextoneoldstyle260(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openTextoneoldstyle260Audit(app, ctx.f);
}


// ---- 2. Textcomp Two Oldstyle Symbol --------------------

function runInsertTexttwooldstyle260(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertTexttwooldstyle260Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-textcomp-two-oldstyle-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\texttwooldstyle' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleTexttwooldstyle260(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleTexttwooldstyle260Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a textcomp two oldstyle symbol such as \\texttwooldstyle or \\textthreeoldstyle.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-textcomp-two-oldstyle-symbol-at-caret', res.pos)) return false;
  toast(app, 'Textcomp Two Oldstyle Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditTexttwooldstyle260(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openTexttwooldstyle260Audit(app, ctx.f);
}


// ---- 3. Textcomp Three Oldstyle Symbol --------------------

function runInsertTextthreeoldstyle260(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertTextthreeoldstyle260Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-textcomp-three-oldstyle-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\textthreeoldstyle' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleTextthreeoldstyle260(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleTextthreeoldstyle260Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a textcomp three oldstyle symbol such as \\textthreeoldstyle or \\textfouroldstyle.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-textcomp-three-oldstyle-symbol-at-caret', res.pos)) return false;
  toast(app, 'Textcomp Three Oldstyle Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditTextthreeoldstyle260(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openTextthreeoldstyle260Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-textcomp-one-oldstyle-symbol', 'Insert Textcomp One Oldstyle Symbol',
    'Insert \\textoneoldstyle at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['textoneoldstyle Insert', 'Textcomp One Oldstyle Symbol Insert', 'textoneoldstyle Insert'], runInsertTextoneoldstyle260),
  cmd('cycle-textcomp-one-oldstyle-symbol-at-caret', 'Cycle Textcomp One Oldstyle Symbol at Caret',
    'Cycle the textcomp one oldstyle symbol at the caret between \\textoneoldstyle and \\texttwooldstyle (adds \\usepackage{amssymb} when needed)',
    ['textoneoldstyle texttwooldstyle Cycle', 'Textcomp One Oldstyle Symbol Cycle', 'textoneoldstyle Cycle'], runCycleTextoneoldstyle260),
  cmd('audit-textcomp-one-oldstyle-symbol-notation', 'Audit Textcomp One Oldstyle Symbol Notation',
    'Check math for pasted Unicode 1, and spelled-out "textcomp one oldstyle symbol" / "one oldstyle symbol", with Jump buttons (read-only)',
    ['Unicode Textcomp One Oldstyle Symbol Check', 'Spelled Textcomp One Oldstyle Symbol Check', 'textoneoldstyle Check'], runAuditTextoneoldstyle260),
  cmd('insert-textcomp-two-oldstyle-symbol', 'Insert Textcomp Two Oldstyle Symbol',
    'Insert \\texttwooldstyle at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['texttwooldstyle Insert', 'Textcomp Two Oldstyle Symbol Insert', 'texttwooldstyle Insert'], runInsertTexttwooldstyle260),
  cmd('cycle-textcomp-two-oldstyle-symbol-at-caret', 'Cycle Textcomp Two Oldstyle Symbol at Caret',
    'Cycle the textcomp two oldstyle symbol at the caret between \\texttwooldstyle and \\textthreeoldstyle (adds \\usepackage{amssymb} when needed)',
    ['texttwooldstyle textthreeoldstyle Cycle', 'Textcomp Two Oldstyle Symbol Cycle', 'texttwooldstyle Cycle'], runCycleTexttwooldstyle260),
  cmd('audit-textcomp-two-oldstyle-symbol-notation', 'Audit Textcomp Two Oldstyle Symbol Notation',
    'Check math for pasted Unicode 2, and spelled-out "textcomp two oldstyle symbol" / "two oldstyle symbol", with Jump buttons (read-only)',
    ['Unicode Textcomp Two Oldstyle Symbol Check', 'Spelled Textcomp Two Oldstyle Symbol Check', 'texttwooldstyle Check'], runAuditTexttwooldstyle260),
  cmd('insert-textcomp-three-oldstyle-symbol', 'Insert Textcomp Three Oldstyle Symbol',
    'Insert \\textthreeoldstyle at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['textthreeoldstyle Insert', 'Textcomp Three Oldstyle Symbol Insert', 'textthreeoldstyle Insert'], runInsertTextthreeoldstyle260),
  cmd('cycle-textcomp-three-oldstyle-symbol-at-caret', 'Cycle Textcomp Three Oldstyle Symbol at Caret',
    'Cycle the textcomp three oldstyle symbol at the caret between \\textthreeoldstyle and \\textfouroldstyle (adds \\usepackage{amssymb} when needed)',
    ['textthreeoldstyle textfouroldstyle Cycle', 'Textcomp Three Oldstyle Symbol Cycle', 'textthreeoldstyle Cycle'], runCycleTextthreeoldstyle260),
  cmd('audit-textcomp-three-oldstyle-symbol-notation', 'Audit Textcomp Three Oldstyle Symbol Notation',
    'Check math for pasted Unicode 3, and spelled-out "textcomp three oldstyle symbol" / "three oldstyle symbol", with Jump buttons (read-only)',
    ['Unicode Textcomp Three Oldstyle Symbol Check', 'Spelled Textcomp Three Oldstyle Symbol Check', 'textthreeoldstyle Check'], runAuditTextthreeoldstyle260),
]);

export const methods = {};
