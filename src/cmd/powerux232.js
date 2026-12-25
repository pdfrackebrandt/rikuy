// Power-user UI/UX wave 232 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. textcomp lira symbol notation ergonomics (src/ui/textlira232.js)
// 2. textcomp baht symbol notation ergonomics (src/ui/textbaht232.js)
// 3. textcomp dong symbol notation ergonomics (src/ui/textdong232.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertTextlira232Edits, cycleTextlira232Edits, openTextlira232Audit } from '../ui/textlira232.js';
import { insertTextbaht232Edits, cycleTextbaht232Edits, openTextbaht232Audit } from '../ui/textbaht232.js';
import { insertTextdong232Edits, cycleTextdong232Edits, openTextdong232Audit } from '../ui/textdong232.js';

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
















// ---- 1. Textcomp Lira Symbol --------------------

function runInsertTextlira232(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertTextlira232Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-textcomp-lira-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\textlira' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleTextlira232(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleTextlira232Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a textcomp lira symbol such as \\textlira or \\textsterling.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-textcomp-lira-symbol-at-caret', res.pos)) return false;
  toast(app, 'Textcomp Lira Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditTextlira232(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openTextlira232Audit(app, ctx.f);
}


// ---- 2. Textcomp Baht Symbol --------------------

function runInsertTextbaht232(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertTextbaht232Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-textcomp-baht-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\textbaht' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleTextbaht232(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleTextbaht232Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a textcomp baht symbol such as \\textbaht or \\textcurrency.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-textcomp-baht-symbol-at-caret', res.pos)) return false;
  toast(app, 'Textcomp Baht Symbol: ' + res.from + ' ฿ ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditTextbaht232(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openTextbaht232Audit(app, ctx.f);
}


// ---- 3. Textcomp Dong Symbol --------------------

function runInsertTextdong232(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertTextdong232Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-textcomp-dong-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\textdong' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleTextdong232(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleTextdong232Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a textcomp dong symbol such as \\textdong or \\textcurrency.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-textcomp-dong-symbol-at-caret', res.pos)) return false;
  toast(app, 'Textcomp Dong Symbol: ' + res.from + ' ₫ ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditTextdong232(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openTextdong232Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-textcomp-lira-symbol', 'Insert Textcomp Lira Symbol',
    'Insert \\textlira at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['textlira Insert', 'Textcomp Lira Symbol Insert', 'textlira Insert'], runInsertTextlira232),
  cmd('cycle-textcomp-lira-symbol-at-caret', 'Cycle Textcomp Lira Symbol at Caret',
    'Cycle the textcomp lira symbol at the caret between \\textlira and \\textsterling (adds \\usepackage{amssymb} when needed)',
    ['textlira textsterling Cycle', 'Textcomp Lira Symbol Cycle', 'textlira Cycle'], runCycleTextlira232),
  cmd('audit-textcomp-lira-symbol-notation', 'Audit Textcomp Lira Symbol Notation',
    'Check math for pasted Unicode ₤, and spelled-out "textcomp lira symbol" / "lira symbol", with Jump buttons (read-only)',
    ['Unicode Textcomp Lira Symbol Check', 'Spelled Textcomp Lira Symbol Check', 'textlira Check'], runAuditTextlira232),
  cmd('insert-textcomp-baht-symbol', 'Insert Textcomp Baht Symbol',
    'Insert \\textbaht at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['textbaht Insert', 'Textcomp Baht Symbol Insert', 'textbaht Insert'], runInsertTextbaht232),
  cmd('cycle-textcomp-baht-symbol-at-caret', 'Cycle Textcomp Baht Symbol at Caret',
    'Cycle the textcomp baht symbol at the caret between \\textbaht and \\textcurrency (adds \\usepackage{amssymb} when needed)',
    ['textbaht textcurrency Cycle', 'Textcomp Baht Symbol Cycle', 'textbaht Cycle'], runCycleTextbaht232),
  cmd('audit-textcomp-baht-symbol-notation', 'Audit Textcomp Baht Symbol Notation',
    'Check math for pasted Unicode ฿, and spelled-out "textcomp baht symbol" / "baht symbol", with Jump buttons (read-only)',
    ['Unicode Textcomp Baht Symbol Check', 'Spelled Textcomp Baht Symbol Check', 'textbaht Check'], runAuditTextbaht232),
  cmd('insert-textcomp-dong-symbol', 'Insert Textcomp Dong Symbol',
    'Insert \\textdong at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['textdong Insert', 'Textcomp Dong Symbol Insert', 'textdong Insert'], runInsertTextdong232),
  cmd('cycle-textcomp-dong-symbol-at-caret', 'Cycle Textcomp Dong Symbol at Caret',
    'Cycle the textcomp dong symbol at the caret between \\textdong and \\textcurrency (adds \\usepackage{amssymb} when needed)',
    ['textdong textcurrency Cycle', 'Textcomp Dong Symbol Cycle', 'textdong Cycle'], runCycleTextdong232),
  cmd('audit-textcomp-dong-symbol-notation', 'Audit Textcomp Dong Symbol Notation',
    'Check math for pasted Unicode ₫, and spelled-out "textcomp dong symbol" / "dong symbol", with Jump buttons (read-only)',
    ['Unicode Textcomp Dong Symbol Check', 'Spelled Textcomp Dong Symbol Check', 'textdong Check'], runAuditTextdong232),
]);

export const methods = {};
