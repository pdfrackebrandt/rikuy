// Power-user UI/UX wave 239 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. textcomp period centered symbol notation ergonomics (src/ui/textperiodcentered239.js)
// 2. textcomp fraction solidus symbol notation ergonomics (src/ui/textfractionsolidus239.js)
// 3. textcomp ascii breve symbol notation ergonomics (src/ui/textasciibreve239.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertTextperiodcentered239Edits, cycleTextperiodcentered239Edits, openTextperiodcentered239Audit } from '../ui/textperiodcentered239.js';
import { insertTextfractionsolidus239Edits, cycleTextfractionsolidus239Edits, openTextfractionsolidus239Audit } from '../ui/textfractionsolidus239.js';
import { insertTextasciibreve239Edits, cycleTextasciibreve239Edits, openTextasciibreve239Audit } from '../ui/textasciibreve239.js';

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
















// ---- 1. Textcomp Period Centered Symbol --------------------

function runInsertTextperiodcentered239(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertTextperiodcentered239Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-textcomp-period-centered-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\textperiodcentered' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleTextperiodcentered239(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleTextperiodcentered239Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a textcomp period centered symbol such as \\textperiodcentered or \\cdot.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-textcomp-period-centered-symbol-at-caret', res.pos)) return false;
  toast(app, 'Textcomp Period Centered Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditTextperiodcentered239(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openTextperiodcentered239Audit(app, ctx.f);
}


// ---- 2. Textcomp Fraction Solidus Symbol --------------------

function runInsertTextfractionsolidus239(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertTextfractionsolidus239Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-textcomp-fraction-solidus-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\textfractionsolidus' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleTextfractionsolidus239(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleTextfractionsolidus239Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a textcomp fraction solidus symbol such as \\textfractionsolidus or \\slash.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-textcomp-fraction-solidus-symbol-at-caret', res.pos)) return false;
  toast(app, 'Textcomp Fraction Solidus Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditTextfractionsolidus239(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openTextfractionsolidus239Audit(app, ctx.f);
}


// ---- 3. Textcomp Ascii Breve Symbol --------------------

function runInsertTextasciibreve239(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertTextasciibreve239Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-textcomp-ascii-breve-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\textasciibreve' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleTextasciibreve239(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleTextasciibreve239Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a textcomp ascii breve symbol such as \\textasciibreve or \\textasciicaron.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-textcomp-ascii-breve-symbol-at-caret', res.pos)) return false;
  toast(app, 'Textcomp Ascii Breve Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditTextasciibreve239(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openTextasciibreve239Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-textcomp-period-centered-symbol', 'Insert Textcomp Period Centered Symbol',
    'Insert \\textperiodcentered at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['textperiodcentered Insert', 'Textcomp Period Centered Symbol Insert', 'textperiodcentered Insert'], runInsertTextperiodcentered239),
  cmd('cycle-textcomp-period-centered-symbol-at-caret', 'Cycle Textcomp Period Centered Symbol at Caret',
    'Cycle the textcomp period centered symbol at the caret between \\textperiodcentered and \\cdot (adds \\usepackage{amssymb} when needed)',
    ['textperiodcentered cdot Cycle', 'Textcomp Period Centered Symbol Cycle', 'textperiodcentered Cycle'], runCycleTextperiodcentered239),
  cmd('audit-textcomp-period-centered-symbol-notation', 'Audit Textcomp Period Centered Symbol Notation',
    'Check math for pasted Unicode ·, and spelled-out "textcomp period centered symbol" / "period centered symbol", with Jump buttons (read-only)',
    ['Unicode Textcomp Period Centered Symbol Check', 'Spelled Textcomp Period Centered Symbol Check', 'textperiodcentered Check'], runAuditTextperiodcentered239),
  cmd('insert-textcomp-fraction-solidus-symbol', 'Insert Textcomp Fraction Solidus Symbol',
    'Insert \\textfractionsolidus at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['textfractionsolidus Insert', 'Textcomp Fraction Solidus Symbol Insert', 'textfractionsolidus Insert'], runInsertTextfractionsolidus239),
  cmd('cycle-textcomp-fraction-solidus-symbol-at-caret', 'Cycle Textcomp Fraction Solidus Symbol at Caret',
    'Cycle the textcomp fraction solidus symbol at the caret between \\textfractionsolidus and \\slash (adds \\usepackage{amssymb} when needed)',
    ['textfractionsolidus slash Cycle', 'Textcomp Fraction Solidus Symbol Cycle', 'textfractionsolidus Cycle'], runCycleTextfractionsolidus239),
  cmd('audit-textcomp-fraction-solidus-symbol-notation', 'Audit Textcomp Fraction Solidus Symbol Notation',
    'Check math for pasted Unicode ⁄, and spelled-out "textcomp fraction solidus symbol" / "fraction solidus symbol", with Jump buttons (read-only)',
    ['Unicode Textcomp Fraction Solidus Symbol Check', 'Spelled Textcomp Fraction Solidus Symbol Check', 'textfractionsolidus Check'], runAuditTextfractionsolidus239),
  cmd('insert-textcomp-ascii-breve-symbol', 'Insert Textcomp Ascii Breve Symbol',
    'Insert \\textasciibreve at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['textasciibreve Insert', 'Textcomp Ascii Breve Symbol Insert', 'textasciibreve Insert'], runInsertTextasciibreve239),
  cmd('cycle-textcomp-ascii-breve-symbol-at-caret', 'Cycle Textcomp Ascii Breve Symbol at Caret',
    'Cycle the textcomp ascii breve symbol at the caret between \\textasciibreve and \\textasciicaron (adds \\usepackage{amssymb} when needed)',
    ['textasciibreve textasciicaron Cycle', 'Textcomp Ascii Breve Symbol Cycle', 'textasciibreve Cycle'], runCycleTextasciibreve239),
  cmd('audit-textcomp-ascii-breve-symbol-notation', 'Audit Textcomp Ascii Breve Symbol Notation',
    'Check math for pasted Unicode ˘, and spelled-out "textcomp ascii breve symbol" / "ascii breve symbol", with Jump buttons (read-only)',
    ['Unicode Textcomp Ascii Breve Symbol Check', 'Spelled Textcomp Ascii Breve Symbol Check', 'textasciibreve Check'], runAuditTextasciibreve239),
]);

export const methods = {};
