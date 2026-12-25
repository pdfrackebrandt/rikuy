// Power-user UI/UX wave 240 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. textcomp ascii caron symbol notation ergonomics (src/ui/textasciicaron240.js)
// 2. textcomp left double bracket symbol notation ergonomics (src/ui/textlbrackdbl240.js)
// 3. textcomp right double bracket symbol notation ergonomics (src/ui/textrbrackdbl240.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertTextasciicaron240Edits, cycleTextasciicaron240Edits, openTextasciicaron240Audit } from '../ui/textasciicaron240.js';
import { insertTextlbrackdbl240Edits, cycleTextlbrackdbl240Edits, openTextlbrackdbl240Audit } from '../ui/textlbrackdbl240.js';
import { insertTextrbrackdbl240Edits, cycleTextrbrackdbl240Edits, openTextrbrackdbl240Audit } from '../ui/textrbrackdbl240.js';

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
















// ---- 1. Textcomp Ascii Caron Symbol --------------------

function runInsertTextasciicaron240(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertTextasciicaron240Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-textcomp-ascii-caron-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\textasciicaron' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleTextasciicaron240(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleTextasciicaron240Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a textcomp ascii caron symbol such as \\textasciicaron or \\textasciibreve.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-textcomp-ascii-caron-symbol-at-caret', res.pos)) return false;
  toast(app, 'Textcomp Ascii Caron Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditTextasciicaron240(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openTextasciicaron240Audit(app, ctx.f);
}


// ---- 2. Textcomp Left Double Bracket Symbol --------------------

function runInsertTextlbrackdbl240(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertTextlbrackdbl240Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-textcomp-left-double-bracket-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\textlbrackdbl' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleTextlbrackdbl240(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleTextlbrackdbl240Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a textcomp left double bracket symbol such as \\textlbrackdbl or \\textrbrackdbl.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-textcomp-left-double-bracket-symbol-at-caret', res.pos)) return false;
  toast(app, 'Textcomp Left Double Bracket Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditTextlbrackdbl240(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openTextlbrackdbl240Audit(app, ctx.f);
}


// ---- 3. Textcomp Right Double Bracket Symbol --------------------

function runInsertTextrbrackdbl240(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertTextrbrackdbl240Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-textcomp-right-double-bracket-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\textrbrackdbl' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleTextrbrackdbl240(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleTextrbrackdbl240Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a textcomp right double bracket symbol such as \\textrbrackdbl or \\textlbrackdbl.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-textcomp-right-double-bracket-symbol-at-caret', res.pos)) return false;
  toast(app, 'Textcomp Right Double Bracket Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditTextrbrackdbl240(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openTextrbrackdbl240Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-textcomp-ascii-caron-symbol', 'Insert Textcomp Ascii Caron Symbol',
    'Insert \\textasciicaron at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['textasciicaron Insert', 'Textcomp Ascii Caron Symbol Insert', 'textasciicaron Insert'], runInsertTextasciicaron240),
  cmd('cycle-textcomp-ascii-caron-symbol-at-caret', 'Cycle Textcomp Ascii Caron Symbol at Caret',
    'Cycle the textcomp ascii caron symbol at the caret between \\textasciicaron and \\textasciibreve (adds \\usepackage{amssymb} when needed)',
    ['textasciicaron textasciibreve Cycle', 'Textcomp Ascii Caron Symbol Cycle', 'textasciicaron Cycle'], runCycleTextasciicaron240),
  cmd('audit-textcomp-ascii-caron-symbol-notation', 'Audit Textcomp Ascii Caron Symbol Notation',
    'Check math for pasted Unicode ˇ, and spelled-out "textcomp ascii caron symbol" / "ascii caron symbol", with Jump buttons (read-only)',
    ['Unicode Textcomp Ascii Caron Symbol Check', 'Spelled Textcomp Ascii Caron Symbol Check', 'textasciicaron Check'], runAuditTextasciicaron240),
  cmd('insert-textcomp-left-double-bracket-symbol', 'Insert Textcomp Left Double Bracket Symbol',
    'Insert \\textlbrackdbl at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['textlbrackdbl Insert', 'Textcomp Left Double Bracket Symbol Insert', 'textlbrackdbl Insert'], runInsertTextlbrackdbl240),
  cmd('cycle-textcomp-left-double-bracket-symbol-at-caret', 'Cycle Textcomp Left Double Bracket Symbol at Caret',
    'Cycle the textcomp left double bracket symbol at the caret between \\textlbrackdbl and \\textrbrackdbl (adds \\usepackage{amssymb} when needed)',
    ['textlbrackdbl textrbrackdbl Cycle', 'Textcomp Left Double Bracket Symbol Cycle', 'textlbrackdbl Cycle'], runCycleTextlbrackdbl240),
  cmd('audit-textcomp-left-double-bracket-symbol-notation', 'Audit Textcomp Left Double Bracket Symbol Notation',
    'Check math for pasted Unicode 〚, and spelled-out "textcomp left double bracket symbol" / "left double bracket symbol", with Jump buttons (read-only)',
    ['Unicode Textcomp Left Double Bracket Symbol Check', 'Spelled Textcomp Left Double Bracket Symbol Check', 'textlbrackdbl Check'], runAuditTextlbrackdbl240),
  cmd('insert-textcomp-right-double-bracket-symbol', 'Insert Textcomp Right Double Bracket Symbol',
    'Insert \\textrbrackdbl at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['textrbrackdbl Insert', 'Textcomp Right Double Bracket Symbol Insert', 'textrbrackdbl Insert'], runInsertTextrbrackdbl240),
  cmd('cycle-textcomp-right-double-bracket-symbol-at-caret', 'Cycle Textcomp Right Double Bracket Symbol at Caret',
    'Cycle the textcomp right double bracket symbol at the caret between \\textrbrackdbl and \\textlbrackdbl (adds \\usepackage{amssymb} when needed)',
    ['textrbrackdbl textlbrackdbl Cycle', 'Textcomp Right Double Bracket Symbol Cycle', 'textrbrackdbl Cycle'], runCycleTextrbrackdbl240),
  cmd('audit-textcomp-right-double-bracket-symbol-notation', 'Audit Textcomp Right Double Bracket Symbol Notation',
    'Check math for pasted Unicode 〛, and spelled-out "textcomp right double bracket symbol" / "right double bracket symbol", with Jump buttons (read-only)',
    ['Unicode Textcomp Right Double Bracket Symbol Check', 'Spelled Textcomp Right Double Bracket Symbol Check', 'textrbrackdbl Check'], runAuditTextrbrackdbl240),
]);

export const methods = {};
