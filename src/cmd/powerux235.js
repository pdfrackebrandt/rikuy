// Power-user UI/UX wave 235 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. textcomp masculine ordinal symbol notation ergonomics (src/ui/textordmasculine235.js)
// 2. textcomp superscript one symbol notation ergonomics (src/ui/textonesuperior235.js)
// 3. textcomp superscript two symbol notation ergonomics (src/ui/texttwosuperior235.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertTextordmasculine235Edits, cycleTextordmasculine235Edits, openTextordmasculine235Audit } from '../ui/textordmasculine235.js';
import { insertTextonesuperior235Edits, cycleTextonesuperior235Edits, openTextonesuperior235Audit } from '../ui/textonesuperior235.js';
import { insertTexttwosuperior235Edits, cycleTexttwosuperior235Edits, openTexttwosuperior235Audit } from '../ui/texttwosuperior235.js';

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
















// ---- 1. Textcomp Masculine Ordinal Symbol --------------------

function runInsertTextordmasculine235(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertTextordmasculine235Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-textcomp-masculine-ordinal-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\textordmasculine' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleTextordmasculine235(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleTextordmasculine235Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a textcomp masculine ordinal symbol such as \\textordmasculine or \\textordfeminine.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-textcomp-masculine-ordinal-symbol-at-caret', res.pos)) return false;
  toast(app, 'Textcomp Masculine Ordinal Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditTextordmasculine235(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openTextordmasculine235Audit(app, ctx.f);
}


// ---- 2. Textcomp Superscript One Symbol --------------------

function runInsertTextonesuperior235(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertTextonesuperior235Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-textcomp-superscript-one-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\textonesuperior' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleTextonesuperior235(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleTextonesuperior235Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a textcomp superscript one symbol such as \\textonesuperior or \\texttwosuperior.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-textcomp-superscript-one-symbol-at-caret', res.pos)) return false;
  toast(app, 'Textcomp Superscript One Symbol: ' + res.from + ' ¹ ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditTextonesuperior235(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openTextonesuperior235Audit(app, ctx.f);
}


// ---- 3. Textcomp Superscript Two Symbol --------------------

function runInsertTexttwosuperior235(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertTexttwosuperior235Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-textcomp-superscript-two-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\texttwosuperior' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleTexttwosuperior235(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleTexttwosuperior235Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a textcomp superscript two symbol such as \\texttwosuperior or \\textthreesuperior.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-textcomp-superscript-two-symbol-at-caret', res.pos)) return false;
  toast(app, 'Textcomp Superscript Two Symbol: ' + res.from + ' ² ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditTexttwosuperior235(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openTexttwosuperior235Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-textcomp-masculine-ordinal-symbol', 'Insert Textcomp Masculine Ordinal Symbol',
    'Insert \\textordmasculine at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['textordmasculine Insert', 'Textcomp Masculine Ordinal Symbol Insert', 'textordmasculine Insert'], runInsertTextordmasculine235),
  cmd('cycle-textcomp-masculine-ordinal-symbol-at-caret', 'Cycle Textcomp Masculine Ordinal Symbol at Caret',
    'Cycle the textcomp masculine ordinal symbol at the caret between \\textordmasculine and \\textordfeminine (adds \\usepackage{amssymb} when needed)',
    ['textordmasculine textordfeminine Cycle', 'Textcomp Masculine Ordinal Symbol Cycle', 'textordmasculine Cycle'], runCycleTextordmasculine235),
  cmd('audit-textcomp-masculine-ordinal-symbol-notation', 'Audit Textcomp Masculine Ordinal Symbol Notation',
    'Check math for pasted Unicode º, and spelled-out "textcomp masculine ordinal symbol" / "masculine ordinal symbol", with Jump buttons (read-only)',
    ['Unicode Textcomp Masculine Ordinal Symbol Check', 'Spelled Textcomp Masculine Ordinal Symbol Check', 'textordmasculine Check'], runAuditTextordmasculine235),
  cmd('insert-textcomp-superscript-one-symbol', 'Insert Textcomp Superscript One Symbol',
    'Insert \\textonesuperior at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['textonesuperior Insert', 'Textcomp Superscript One Symbol Insert', 'textonesuperior Insert'], runInsertTextonesuperior235),
  cmd('cycle-textcomp-superscript-one-symbol-at-caret', 'Cycle Textcomp Superscript One Symbol at Caret',
    'Cycle the textcomp superscript one symbol at the caret between \\textonesuperior and \\texttwosuperior (adds \\usepackage{amssymb} when needed)',
    ['textonesuperior texttwosuperior Cycle', 'Textcomp Superscript One Symbol Cycle', 'textonesuperior Cycle'], runCycleTextonesuperior235),
  cmd('audit-textcomp-superscript-one-symbol-notation', 'Audit Textcomp Superscript One Symbol Notation',
    'Check math for pasted Unicode ¹, and spelled-out "textcomp superscript one symbol" / "superscript one symbol", with Jump buttons (read-only)',
    ['Unicode Textcomp Superscript One Symbol Check', 'Spelled Textcomp Superscript One Symbol Check', 'textonesuperior Check'], runAuditTextonesuperior235),
  cmd('insert-textcomp-superscript-two-symbol', 'Insert Textcomp Superscript Two Symbol',
    'Insert \\texttwosuperior at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['texttwosuperior Insert', 'Textcomp Superscript Two Symbol Insert', 'texttwosuperior Insert'], runInsertTexttwosuperior235),
  cmd('cycle-textcomp-superscript-two-symbol-at-caret', 'Cycle Textcomp Superscript Two Symbol at Caret',
    'Cycle the textcomp superscript two symbol at the caret between \\texttwosuperior and \\textthreesuperior (adds \\usepackage{amssymb} when needed)',
    ['texttwosuperior textthreesuperior Cycle', 'Textcomp Superscript Two Symbol Cycle', 'texttwosuperior Cycle'], runCycleTexttwosuperior235),
  cmd('audit-textcomp-superscript-two-symbol-notation', 'Audit Textcomp Superscript Two Symbol Notation',
    'Check math for pasted Unicode ², and spelled-out "textcomp superscript two symbol" / "superscript two symbol", with Jump buttons (read-only)',
    ['Unicode Textcomp Superscript Two Symbol Check', 'Spelled Textcomp Superscript Two Symbol Check', 'texttwosuperior Check'], runAuditTexttwosuperior235),
]);

export const methods = {};
