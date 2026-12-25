// Power-user UI/UX wave 236 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. textcomp superscript three symbol notation ergonomics (src/ui/textthreesuperior236.js)
// 2. textcomp ohm symbol notation ergonomics (src/ui/textohm236.js)
// 3. textcomp celsius symbol notation ergonomics (src/ui/textcelsius236.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertTextthreesuperior236Edits, cycleTextthreesuperior236Edits, openTextthreesuperior236Audit } from '../ui/textthreesuperior236.js';
import { insertTextohm236Edits, cycleTextohm236Edits, openTextohm236Audit } from '../ui/textohm236.js';
import { insertTextcelsius236Edits, cycleTextcelsius236Edits, openTextcelsius236Audit } from '../ui/textcelsius236.js';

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
















// ---- 1. Textcomp Superscript Three Symbol --------------------

function runInsertTextthreesuperior236(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertTextthreesuperior236Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-textcomp-superscript-three-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\textthreesuperior' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleTextthreesuperior236(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleTextthreesuperior236Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a textcomp superscript three symbol such as \\textthreesuperior or \\texttwosuperior.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-textcomp-superscript-three-symbol-at-caret', res.pos)) return false;
  toast(app, 'Textcomp Superscript Three Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditTextthreesuperior236(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openTextthreesuperior236Audit(app, ctx.f);
}


// ---- 2. Textcomp Ohm Symbol --------------------

function runInsertTextohm236(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertTextohm236Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-textcomp-ohm-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\textohm' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleTextohm236(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleTextohm236Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a textcomp ohm symbol such as \\textohm or \\Omega.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-textcomp-ohm-symbol-at-caret', res.pos)) return false;
  toast(app, 'Textcomp Ohm Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditTextohm236(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openTextohm236Audit(app, ctx.f);
}


// ---- 3. Textcomp Celsius Symbol --------------------

function runInsertTextcelsius236(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertTextcelsius236Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-textcomp-celsius-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\textcelsius' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleTextcelsius236(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleTextcelsius236Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a textcomp celsius symbol such as \\textcelsius or \\textdegree.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-textcomp-celsius-symbol-at-caret', res.pos)) return false;
  toast(app, 'Textcomp Celsius Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditTextcelsius236(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openTextcelsius236Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-textcomp-superscript-three-symbol', 'Insert Textcomp Superscript Three Symbol',
    'Insert \\textthreesuperior at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['textthreesuperior Insert', 'Textcomp Superscript Three Symbol Insert', 'textthreesuperior Insert'], runInsertTextthreesuperior236),
  cmd('cycle-textcomp-superscript-three-symbol-at-caret', 'Cycle Textcomp Superscript Three Symbol at Caret',
    'Cycle the textcomp superscript three symbol at the caret between \\textthreesuperior and \\texttwosuperior (adds \\usepackage{amssymb} when needed)',
    ['textthreesuperior texttwosuperior Cycle', 'Textcomp Superscript Three Symbol Cycle', 'textthreesuperior Cycle'], runCycleTextthreesuperior236),
  cmd('audit-textcomp-superscript-three-symbol-notation', 'Audit Textcomp Superscript Three Symbol Notation',
    'Check math for pasted Unicode ³, and spelled-out "textcomp superscript three symbol" / "superscript three symbol", with Jump buttons (read-only)',
    ['Unicode Textcomp Superscript Three Symbol Check', 'Spelled Textcomp Superscript Three Symbol Check', 'textthreesuperior Check'], runAuditTextthreesuperior236),
  cmd('insert-textcomp-ohm-symbol', 'Insert Textcomp Ohm Symbol',
    'Insert \\textohm at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['textohm Insert', 'Textcomp Ohm Symbol Insert', 'textohm Insert'], runInsertTextohm236),
  cmd('cycle-textcomp-ohm-symbol-at-caret', 'Cycle Textcomp Ohm Symbol at Caret',
    'Cycle the textcomp ohm symbol at the caret between \\textohm and \\Omega (adds \\usepackage{amssymb} when needed)',
    ['textohm Omega Cycle', 'Textcomp Ohm Symbol Cycle', 'textohm Cycle'], runCycleTextohm236),
  cmd('audit-textcomp-ohm-symbol-notation', 'Audit Textcomp Ohm Symbol Notation',
    'Check math for pasted Unicode Ω, and spelled-out "textcomp ohm symbol" / "ohm symbol", with Jump buttons (read-only)',
    ['Unicode Textcomp Ohm Symbol Check', 'Spelled Textcomp Ohm Symbol Check', 'textohm Check'], runAuditTextohm236),
  cmd('insert-textcomp-celsius-symbol', 'Insert Textcomp Celsius Symbol',
    'Insert \\textcelsius at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['textcelsius Insert', 'Textcomp Celsius Symbol Insert', 'textcelsius Insert'], runInsertTextcelsius236),
  cmd('cycle-textcomp-celsius-symbol-at-caret', 'Cycle Textcomp Celsius Symbol at Caret',
    'Cycle the textcomp celsius symbol at the caret between \\textcelsius and \\textdegree (adds \\usepackage{amssymb} when needed)',
    ['textcelsius textdegree Cycle', 'Textcomp Celsius Symbol Cycle', 'textcelsius Cycle'], runCycleTextcelsius236),
  cmd('audit-textcomp-celsius-symbol-notation', 'Audit Textcomp Celsius Symbol Notation',
    'Check math for pasted Unicode ℃, and spelled-out "textcomp celsius symbol" / "celsius symbol", with Jump buttons (read-only)',
    ['Unicode Textcomp Celsius Symbol Check', 'Spelled Textcomp Celsius Symbol Check', 'textcelsius Check'], runAuditTextcelsius236),
]);

export const methods = {};
