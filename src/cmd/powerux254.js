// Power-user UI/UX wave 254 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. textcomp zero oldstyle symbol notation ergonomics (src/ui/textzerooldstyle254.js)
// 2. textcomp dagger symbol notation ergonomics (src/ui/textdagger254.js)
// 3. textcomp degree symbol notation ergonomics (src/ui/textdegree254.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertTextzerooldstyle254Edits, cycleTextzerooldstyle254Edits, openTextzerooldstyle254Audit } from '../ui/textzerooldstyle254.js';
import { insertTextdagger254Edits, cycleTextdagger254Edits, openTextdagger254Audit } from '../ui/textdagger254.js';
import { insertTextdegree254Edits, cycleTextdegree254Edits, openTextdegree254Audit } from '../ui/textdegree254.js';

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
















// ---- 1. Textcomp Zero Oldstyle Symbol --------------------

function runInsertTextzerooldstyle254(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertTextzerooldstyle254Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-textcomp-zero-oldstyle-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\textzerooldstyle' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleTextzerooldstyle254(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleTextzerooldstyle254Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a textcomp zero oldstyle symbol such as \\textzerooldstyle or \\textoneoldstyle.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-textcomp-zero-oldstyle-symbol-at-caret', res.pos)) return false;
  toast(app, 'Textcomp Zero Oldstyle Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditTextzerooldstyle254(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openTextzerooldstyle254Audit(app, ctx.f);
}


// ---- 2. Textcomp Dagger Symbol --------------------

function runInsertTextdagger254(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertTextdagger254Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-textcomp-dagger-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\textdagger' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleTextdagger254(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleTextdagger254Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a textcomp dagger symbol such as \\textdagger or \\textdaggerdbl.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-textcomp-dagger-symbol-at-caret', res.pos)) return false;
  toast(app, 'Textcomp Dagger Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditTextdagger254(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openTextdagger254Audit(app, ctx.f);
}


// ---- 3. Textcomp Degree Symbol --------------------

function runInsertTextdegree254(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertTextdegree254Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-textcomp-degree-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\textdegree' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleTextdegree254(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleTextdegree254Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a textcomp degree symbol such as \\textdegree or \\textcelsius.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-textcomp-degree-symbol-at-caret', res.pos)) return false;
  toast(app, 'Textcomp Degree Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditTextdegree254(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openTextdegree254Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-textcomp-zero-oldstyle-symbol', 'Insert Textcomp Zero Oldstyle Symbol',
    'Insert \\textzerooldstyle at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['textzerooldstyle Insert', 'Textcomp Zero Oldstyle Symbol Insert', 'textzerooldstyle Insert'], runInsertTextzerooldstyle254),
  cmd('cycle-textcomp-zero-oldstyle-symbol-at-caret', 'Cycle Textcomp Zero Oldstyle Symbol at Caret',
    'Cycle the textcomp zero oldstyle symbol at the caret between \\textzerooldstyle and \\textoneoldstyle (adds \\usepackage{amssymb} when needed)',
    ['textzerooldstyle textoneoldstyle Cycle', 'Textcomp Zero Oldstyle Symbol Cycle', 'textzerooldstyle Cycle'], runCycleTextzerooldstyle254),
  cmd('audit-textcomp-zero-oldstyle-symbol-notation', 'Audit Textcomp Zero Oldstyle Symbol Notation',
    'Check math for pasted Unicode 0, and spelled-out "textcomp zero oldstyle symbol" / "zero oldstyle symbol", with Jump buttons (read-only)',
    ['Unicode Textcomp Zero Oldstyle Symbol Check', 'Spelled Textcomp Zero Oldstyle Symbol Check', 'textzerooldstyle Check'], runAuditTextzerooldstyle254),
  cmd('insert-textcomp-dagger-symbol', 'Insert Textcomp Dagger Symbol',
    'Insert \\textdagger at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['textdagger Insert', 'Textcomp Dagger Symbol Insert', 'textdagger Insert'], runInsertTextdagger254),
  cmd('cycle-textcomp-dagger-symbol-at-caret', 'Cycle Textcomp Dagger Symbol at Caret',
    'Cycle the textcomp dagger symbol at the caret between \\textdagger and \\textdaggerdbl (adds \\usepackage{amssymb} when needed)',
    ['textdagger textdaggerdbl Cycle', 'Textcomp Dagger Symbol Cycle', 'textdagger Cycle'], runCycleTextdagger254),
  cmd('audit-textcomp-dagger-symbol-notation', 'Audit Textcomp Dagger Symbol Notation',
    'Check math for pasted Unicode †, and spelled-out "textcomp dagger symbol" / "dagger symbol", with Jump buttons (read-only)',
    ['Unicode Textcomp Dagger Symbol Check', 'Spelled Textcomp Dagger Symbol Check', 'textdagger Check'], runAuditTextdagger254),
  cmd('insert-textcomp-degree-symbol', 'Insert Textcomp Degree Symbol',
    'Insert \\textdegree at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['textdegree Insert', 'Textcomp Degree Symbol Insert', 'textdegree Insert'], runInsertTextdegree254),
  cmd('cycle-textcomp-degree-symbol-at-caret', 'Cycle Textcomp Degree Symbol at Caret',
    'Cycle the textcomp degree symbol at the caret between \\textdegree and \\textcelsius (adds \\usepackage{amssymb} when needed)',
    ['textdegree textcelsius Cycle', 'Textcomp Degree Symbol Cycle', 'textdegree Cycle'], runCycleTextdegree254),
  cmd('audit-textcomp-degree-symbol-notation', 'Audit Textcomp Degree Symbol Notation',
    'Check math for pasted Unicode °, and spelled-out "textcomp degree symbol" / "degree symbol", with Jump buttons (read-only)',
    ['Unicode Textcomp Degree Symbol Check', 'Spelled Textcomp Degree Symbol Check', 'textdegree Check'], runAuditTextdegree254),
]);

export const methods = {};
