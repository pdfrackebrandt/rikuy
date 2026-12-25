// Power-user UI/UX wave 228 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. textcomp interrobang symbol notation ergonomics (src/ui/textinterrobang228.js)
// 2. textcomp inverted interrobang symbol notation ergonomics (src/ui/textinterrobangdown228.js)
// 3. textcomp recipe symbol notation ergonomics (src/ui/textrecipe228.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertTextinterrobang228Edits, cycleTextinterrobang228Edits, openTextinterrobang228Audit } from '../ui/textinterrobang228.js';
import { insertTextinterrobangdown228Edits, cycleTextinterrobangdown228Edits, openTextinterrobangdown228Audit } from '../ui/textinterrobangdown228.js';
import { insertTextrecipe228Edits, cycleTextrecipe228Edits, openTextrecipe228Audit } from '../ui/textrecipe228.js';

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
















// ---- 1. Textcomp Interrobang Symbol --------------------

function runInsertTextinterrobang228(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertTextinterrobang228Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-textcomp-interrobang-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\textinterrobang' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleTextinterrobang228(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleTextinterrobang228Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a textcomp interrobang symbol such as \\textinterrobang or \\textinterrobangdown.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-textcomp-interrobang-symbol-at-caret', res.pos)) return false;
  toast(app, 'Textcomp Interrobang Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditTextinterrobang228(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openTextinterrobang228Audit(app, ctx.f);
}


// ---- 2. Textcomp Inverted Interrobang Symbol --------------------

function runInsertTextinterrobangdown228(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertTextinterrobangdown228Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-textcomp-inverted-interrobang-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\textinterrobangdown' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleTextinterrobangdown228(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleTextinterrobangdown228Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a textcomp inverted interrobang symbol such as \\textinterrobangdown or \\textinterrobang.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-textcomp-inverted-interrobang-symbol-at-caret', res.pos)) return false;
  toast(app, 'Textcomp Inverted Interrobang Symbol: ' + res.from + ' ⸘ ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditTextinterrobangdown228(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openTextinterrobangdown228Audit(app, ctx.f);
}


// ---- 3. Textcomp Recipe Symbol --------------------

function runInsertTextrecipe228(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertTextrecipe228Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-textcomp-recipe-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\textrecipe' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleTextrecipe228(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleTextrecipe228Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a textcomp recipe symbol such as \\textrecipe or \\Re.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-textcomp-recipe-symbol-at-caret', res.pos)) return false;
  toast(app, 'Textcomp Recipe Symbol: ' + res.from + ' ℞ ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditTextrecipe228(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openTextrecipe228Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-textcomp-interrobang-symbol', 'Insert Textcomp Interrobang Symbol',
    'Insert \\textinterrobang at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['textinterrobang Insert', 'Textcomp Interrobang Symbol Insert', 'textinterrobang Insert'], runInsertTextinterrobang228),
  cmd('cycle-textcomp-interrobang-symbol-at-caret', 'Cycle Textcomp Interrobang Symbol at Caret',
    'Cycle the textcomp interrobang symbol at the caret between \\textinterrobang and \\textinterrobangdown (adds \\usepackage{amssymb} when needed)',
    ['textinterrobang textinterrobangdown Cycle', 'Textcomp Interrobang Symbol Cycle', 'textinterrobang Cycle'], runCycleTextinterrobang228),
  cmd('audit-textcomp-interrobang-symbol-notation', 'Audit Textcomp Interrobang Symbol Notation',
    'Check math for pasted Unicode ‽, and spelled-out "textcomp interrobang symbol" / "interrobang symbol", with Jump buttons (read-only)',
    ['Unicode Textcomp Interrobang Symbol Check', 'Spelled Textcomp Interrobang Symbol Check', 'textinterrobang Check'], runAuditTextinterrobang228),
  cmd('insert-textcomp-inverted-interrobang-symbol', 'Insert Textcomp Inverted Interrobang Symbol',
    'Insert \\textinterrobangdown at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['textinterrobangdown Insert', 'Textcomp Inverted Interrobang Symbol Insert', 'textinterrobangdown Insert'], runInsertTextinterrobangdown228),
  cmd('cycle-textcomp-inverted-interrobang-symbol-at-caret', 'Cycle Textcomp Inverted Interrobang Symbol at Caret',
    'Cycle the textcomp inverted interrobang symbol at the caret between \\textinterrobangdown and \\textinterrobang (adds \\usepackage{amssymb} when needed)',
    ['textinterrobangdown textinterrobang Cycle', 'Textcomp Inverted Interrobang Symbol Cycle', 'textinterrobangdown Cycle'], runCycleTextinterrobangdown228),
  cmd('audit-textcomp-inverted-interrobang-symbol-notation', 'Audit Textcomp Inverted Interrobang Symbol Notation',
    'Check math for pasted Unicode ⸘, and spelled-out "textcomp inverted interrobang symbol" / "inverted interrobang symbol", with Jump buttons (read-only)',
    ['Unicode Textcomp Inverted Interrobang Symbol Check', 'Spelled Textcomp Inverted Interrobang Symbol Check', 'textinterrobangdown Check'], runAuditTextinterrobangdown228),
  cmd('insert-textcomp-recipe-symbol', 'Insert Textcomp Recipe Symbol',
    'Insert \\textrecipe at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['textrecipe Insert', 'Textcomp Recipe Symbol Insert', 'textrecipe Insert'], runInsertTextrecipe228),
  cmd('cycle-textcomp-recipe-symbol-at-caret', 'Cycle Textcomp Recipe Symbol at Caret',
    'Cycle the textcomp recipe symbol at the caret between \\textrecipe and \\Re (adds \\usepackage{amssymb} when needed)',
    ['textrecipe Re Cycle', 'Textcomp Recipe Symbol Cycle', 'textrecipe Cycle'], runCycleTextrecipe228),
  cmd('audit-textcomp-recipe-symbol-notation', 'Audit Textcomp Recipe Symbol Notation',
    'Check math for pasted Unicode ℞, and spelled-out "textcomp recipe symbol" / "recipe symbol", with Jump buttons (read-only)',
    ['Unicode Textcomp Recipe Symbol Check', 'Spelled Textcomp Recipe Symbol Check', 'textrecipe Check'], runAuditTextrecipe228),
]);

export const methods = {};
