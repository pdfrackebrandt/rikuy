// Power-user UI/UX wave 242 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. textcomp straight double base quote symbol notation ergonomics (src/ui/textquotestraightdblbase242.js)
// 2. textcomp ascii acute symbol notation ergonomics (src/ui/textasciiacute242.js)
// 3. textcomp ascii dieresis symbol notation ergonomics (src/ui/textasciidieresis242.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertTextquotestraightdblbase242Edits, cycleTextquotestraightdblbase242Edits, openTextquotestraightdblbase242Audit } from '../ui/textquotestraightdblbase242.js';
import { insertTextasciiacute242Edits, cycleTextasciiacute242Edits, openTextasciiacute242Audit } from '../ui/textasciiacute242.js';
import { insertTextasciidieresis242Edits, cycleTextasciidieresis242Edits, openTextasciidieresis242Audit } from '../ui/textasciidieresis242.js';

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
















// ---- 1. Textcomp Straight Double Base Quote Symbol --------------------

function runInsertTextquotestraightdblbase242(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertTextquotestraightdblbase242Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-textcomp-straight-double-base-quote-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\textquotestraightdblbase' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleTextquotestraightdblbase242(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleTextquotestraightdblbase242Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a textcomp straight double base quote symbol such as \\textquotestraightdblbase or \\textquotestraightbase.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-textcomp-straight-double-base-quote-symbol-at-caret', res.pos)) return false;
  toast(app, 'Textcomp Straight Double Base Quote Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditTextquotestraightdblbase242(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openTextquotestraightdblbase242Audit(app, ctx.f);
}


// ---- 2. Textcomp Ascii Acute Symbol --------------------

function runInsertTextasciiacute242(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertTextasciiacute242Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-textcomp-ascii-acute-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\textasciiacute' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleTextasciiacute242(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleTextasciiacute242Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a textcomp ascii acute symbol such as \\textasciiacute or \\textasciigrave.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-textcomp-ascii-acute-symbol-at-caret', res.pos)) return false;
  toast(app, 'Textcomp Ascii Acute Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditTextasciiacute242(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openTextasciiacute242Audit(app, ctx.f);
}


// ---- 3. Textcomp Ascii Dieresis Symbol --------------------

function runInsertTextasciidieresis242(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertTextasciidieresis242Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-textcomp-ascii-dieresis-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\textasciidieresis' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleTextasciidieresis242(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleTextasciidieresis242Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a textcomp ascii dieresis symbol such as \\textasciidieresis or \\textasciimacron.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-textcomp-ascii-dieresis-symbol-at-caret', res.pos)) return false;
  toast(app, 'Textcomp Ascii Dieresis Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditTextasciidieresis242(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openTextasciidieresis242Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-textcomp-straight-double-base-quote-symbol', 'Insert Textcomp Straight Double Base Quote Symbol',
    'Insert \\textquotestraightdblbase at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['textquotestraightdblbase Insert', 'Textcomp Straight Double Base Quote Symbol Insert', 'textquotestraightdblbase Insert'], runInsertTextquotestraightdblbase242),
  cmd('cycle-textcomp-straight-double-base-quote-symbol-at-caret', 'Cycle Textcomp Straight Double Base Quote Symbol at Caret',
    'Cycle the textcomp straight double base quote symbol at the caret between \\textquotestraightdblbase and \\textquotestraightbase (adds \\usepackage{amssymb} when needed)',
    ['textquotestraightdblbase textquotestraightbase Cycle', 'Textcomp Straight Double Base Quote Symbol Cycle', 'textquotestraightdblbase Cycle'], runCycleTextquotestraightdblbase242),
  cmd('audit-textcomp-straight-double-base-quote-symbol-notation', 'Audit Textcomp Straight Double Base Quote Symbol Notation',
    'Check math for pasted Unicode „, and spelled-out "textcomp straight double base quote symbol" / "straight double base quote symbol", with Jump buttons (read-only)',
    ['Unicode Textcomp Straight Double Base Quote Symbol Check', 'Spelled Textcomp Straight Double Base Quote Symbol Check', 'textquotestraightdblbase Check'], runAuditTextquotestraightdblbase242),
  cmd('insert-textcomp-ascii-acute-symbol', 'Insert Textcomp Ascii Acute Symbol',
    'Insert \\textasciiacute at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['textasciiacute Insert', 'Textcomp Ascii Acute Symbol Insert', 'textasciiacute Insert'], runInsertTextasciiacute242),
  cmd('cycle-textcomp-ascii-acute-symbol-at-caret', 'Cycle Textcomp Ascii Acute Symbol at Caret',
    'Cycle the textcomp ascii acute symbol at the caret between \\textasciiacute and \\textasciigrave (adds \\usepackage{amssymb} when needed)',
    ['textasciiacute textasciigrave Cycle', 'Textcomp Ascii Acute Symbol Cycle', 'textasciiacute Cycle'], runCycleTextasciiacute242),
  cmd('audit-textcomp-ascii-acute-symbol-notation', 'Audit Textcomp Ascii Acute Symbol Notation',
    'Check math for pasted Unicode ´, and spelled-out "textcomp ascii acute symbol" / "ascii acute symbol", with Jump buttons (read-only)',
    ['Unicode Textcomp Ascii Acute Symbol Check', 'Spelled Textcomp Ascii Acute Symbol Check', 'textasciiacute Check'], runAuditTextasciiacute242),
  cmd('insert-textcomp-ascii-dieresis-symbol', 'Insert Textcomp Ascii Dieresis Symbol',
    'Insert \\textasciidieresis at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['textasciidieresis Insert', 'Textcomp Ascii Dieresis Symbol Insert', 'textasciidieresis Insert'], runInsertTextasciidieresis242),
  cmd('cycle-textcomp-ascii-dieresis-symbol-at-caret', 'Cycle Textcomp Ascii Dieresis Symbol at Caret',
    'Cycle the textcomp ascii dieresis symbol at the caret between \\textasciidieresis and \\textasciimacron (adds \\usepackage{amssymb} when needed)',
    ['textasciidieresis textasciimacron Cycle', 'Textcomp Ascii Dieresis Symbol Cycle', 'textasciidieresis Cycle'], runCycleTextasciidieresis242),
  cmd('audit-textcomp-ascii-dieresis-symbol-notation', 'Audit Textcomp Ascii Dieresis Symbol Notation',
    'Check math for pasted Unicode ¨, and spelled-out "textcomp ascii dieresis symbol" / "ascii dieresis symbol", with Jump buttons (read-only)',
    ['Unicode Textcomp Ascii Dieresis Symbol Check', 'Spelled Textcomp Ascii Dieresis Symbol Check', 'textasciidieresis Check'], runAuditTextasciidieresis242),
]);

export const methods = {};
