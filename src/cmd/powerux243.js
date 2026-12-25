// Power-user UI/UX wave 243 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. textcomp ascii grave symbol notation ergonomics (src/ui/textasciigrave243.js)
// 2. textcomp double acute symbol notation ergonomics (src/ui/textacutedbl243.js)
// 3. textcomp double grave symbol notation ergonomics (src/ui/textgravedbl243.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertTextasciigrave243Edits, cycleTextasciigrave243Edits, openTextasciigrave243Audit } from '../ui/textasciigrave243.js';
import { insertTextacutedbl243Edits, cycleTextacutedbl243Edits, openTextacutedbl243Audit } from '../ui/textacutedbl243.js';
import { insertTextgravedbl243Edits, cycleTextgravedbl243Edits, openTextgravedbl243Audit } from '../ui/textgravedbl243.js';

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
















// ---- 1. Textcomp Ascii Grave Symbol --------------------

function runInsertTextasciigrave243(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertTextasciigrave243Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-textcomp-ascii-grave-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\textasciigrave' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleTextasciigrave243(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleTextasciigrave243Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a textcomp ascii grave symbol such as \\textasciigrave or \\textasciiacute.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-textcomp-ascii-grave-symbol-at-caret', res.pos)) return false;
  toast(app, 'Textcomp Ascii Grave Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditTextasciigrave243(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openTextasciigrave243Audit(app, ctx.f);
}


// ---- 2. Textcomp Double Acute Symbol --------------------

function runInsertTextacutedbl243(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertTextacutedbl243Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-textcomp-double-acute-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\textacutedbl' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleTextacutedbl243(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleTextacutedbl243Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a textcomp double acute symbol such as \\textacutedbl or \\textgravedbl.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-textcomp-double-acute-symbol-at-caret', res.pos)) return false;
  toast(app, 'Textcomp Double Acute Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditTextacutedbl243(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openTextacutedbl243Audit(app, ctx.f);
}


// ---- 3. Textcomp Double Grave Symbol --------------------

function runInsertTextgravedbl243(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertTextgravedbl243Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-textcomp-double-grave-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\textgravedbl' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleTextgravedbl243(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleTextgravedbl243Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a textcomp double grave symbol such as \\textgravedbl or \\textacutedbl.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-textcomp-double-grave-symbol-at-caret', res.pos)) return false;
  toast(app, 'Textcomp Double Grave Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditTextgravedbl243(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openTextgravedbl243Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-textcomp-ascii-grave-symbol', 'Insert Textcomp Ascii Grave Symbol',
    'Insert \\textasciigrave at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['textasciigrave Insert', 'Textcomp Ascii Grave Symbol Insert', 'textasciigrave Insert'], runInsertTextasciigrave243),
  cmd('cycle-textcomp-ascii-grave-symbol-at-caret', 'Cycle Textcomp Ascii Grave Symbol at Caret',
    'Cycle the textcomp ascii grave symbol at the caret between \\textasciigrave and \\textasciiacute (adds \\usepackage{amssymb} when needed)',
    ['textasciigrave textasciiacute Cycle', 'Textcomp Ascii Grave Symbol Cycle', 'textasciigrave Cycle'], runCycleTextasciigrave243),
  cmd('audit-textcomp-ascii-grave-symbol-notation', 'Audit Textcomp Ascii Grave Symbol Notation',
    'Check math for pasted Unicode `, and spelled-out "textcomp ascii grave symbol" / "ascii grave symbol", with Jump buttons (read-only)',
    ['Unicode Textcomp Ascii Grave Symbol Check', 'Spelled Textcomp Ascii Grave Symbol Check', 'textasciigrave Check'], runAuditTextasciigrave243),
  cmd('insert-textcomp-double-acute-symbol', 'Insert Textcomp Double Acute Symbol',
    'Insert \\textacutedbl at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['textacutedbl Insert', 'Textcomp Double Acute Symbol Insert', 'textacutedbl Insert'], runInsertTextacutedbl243),
  cmd('cycle-textcomp-double-acute-symbol-at-caret', 'Cycle Textcomp Double Acute Symbol at Caret',
    'Cycle the textcomp double acute symbol at the caret between \\textacutedbl and \\textgravedbl (adds \\usepackage{amssymb} when needed)',
    ['textacutedbl textgravedbl Cycle', 'Textcomp Double Acute Symbol Cycle', 'textacutedbl Cycle'], runCycleTextacutedbl243),
  cmd('audit-textcomp-double-acute-symbol-notation', 'Audit Textcomp Double Acute Symbol Notation',
    'Check math for pasted Unicode ˝, and spelled-out "textcomp double acute symbol" / "double acute symbol", with Jump buttons (read-only)',
    ['Unicode Textcomp Double Acute Symbol Check', 'Spelled Textcomp Double Acute Symbol Check', 'textacutedbl Check'], runAuditTextacutedbl243),
  cmd('insert-textcomp-double-grave-symbol', 'Insert Textcomp Double Grave Symbol',
    'Insert \\textgravedbl at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['textgravedbl Insert', 'Textcomp Double Grave Symbol Insert', 'textgravedbl Insert'], runInsertTextgravedbl243),
  cmd('cycle-textcomp-double-grave-symbol-at-caret', 'Cycle Textcomp Double Grave Symbol at Caret',
    'Cycle the textcomp double grave symbol at the caret between \\textgravedbl and \\textacutedbl (adds \\usepackage{amssymb} when needed)',
    ['textgravedbl textacutedbl Cycle', 'Textcomp Double Grave Symbol Cycle', 'textgravedbl Cycle'], runCycleTextgravedbl243),
  cmd('audit-textcomp-double-grave-symbol-notation', 'Audit Textcomp Double Grave Symbol Notation',
    'Check math for pasted Unicode ̏, and spelled-out "textcomp double grave symbol" / "double grave symbol", with Jump buttons (read-only)',
    ['Unicode Textcomp Double Grave Symbol Check', 'Spelled Textcomp Double Grave Symbol Check', 'textgravedbl Check'], runAuditTextgravedbl243),
]);

export const methods = {};
