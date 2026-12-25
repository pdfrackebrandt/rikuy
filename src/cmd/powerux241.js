// Power-user UI/UX wave 241 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. textcomp left angle bracket symbol notation ergonomics (src/ui/textlangle241.js)
// 2. textcomp right angle bracket symbol notation ergonomics (src/ui/textrangle241.js)
// 3. textcomp straight base quote symbol notation ergonomics (src/ui/textquotestraightbase241.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertTextlangle241Edits, cycleTextlangle241Edits, openTextlangle241Audit } from '../ui/textlangle241.js';
import { insertTextrangle241Edits, cycleTextrangle241Edits, openTextrangle241Audit } from '../ui/textrangle241.js';
import { insertTextquotestraightbase241Edits, cycleTextquotestraightbase241Edits, openTextquotestraightbase241Audit } from '../ui/textquotestraightbase241.js';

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
















// ---- 1. Textcomp Left Angle Bracket Symbol --------------------

function runInsertTextlangle241(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertTextlangle241Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-textcomp-left-angle-bracket-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\textlangle' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleTextlangle241(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleTextlangle241Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a textcomp left angle bracket symbol such as \\textlangle or \\textrangle.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-textcomp-left-angle-bracket-symbol-at-caret', res.pos)) return false;
  toast(app, 'Textcomp Left Angle Bracket Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditTextlangle241(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openTextlangle241Audit(app, ctx.f);
}


// ---- 2. Textcomp Right Angle Bracket Symbol --------------------

function runInsertTextrangle241(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertTextrangle241Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-textcomp-right-angle-bracket-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\textrangle' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleTextrangle241(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleTextrangle241Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a textcomp right angle bracket symbol such as \\textrangle or \\textlangle.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-textcomp-right-angle-bracket-symbol-at-caret', res.pos)) return false;
  toast(app, 'Textcomp Right Angle Bracket Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditTextrangle241(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openTextrangle241Audit(app, ctx.f);
}


// ---- 3. Textcomp Straight Base Quote Symbol --------------------

function runInsertTextquotestraightbase241(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertTextquotestraightbase241Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-textcomp-straight-base-quote-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\textquotestraightbase' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleTextquotestraightbase241(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleTextquotestraightbase241Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a textcomp straight base quote symbol such as \\textquotestraightbase or \\textquotestraightdblbase.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-textcomp-straight-base-quote-symbol-at-caret', res.pos)) return false;
  toast(app, 'Textcomp Straight Base Quote Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditTextquotestraightbase241(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openTextquotestraightbase241Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-textcomp-left-angle-bracket-symbol', 'Insert Textcomp Left Angle Bracket Symbol',
    'Insert \\textlangle at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['textlangle Insert', 'Textcomp Left Angle Bracket Symbol Insert', 'textlangle Insert'], runInsertTextlangle241),
  cmd('cycle-textcomp-left-angle-bracket-symbol-at-caret', 'Cycle Textcomp Left Angle Bracket Symbol at Caret',
    'Cycle the textcomp left angle bracket symbol at the caret between \\textlangle and \\textrangle (adds \\usepackage{amssymb} when needed)',
    ['textlangle textrangle Cycle', 'Textcomp Left Angle Bracket Symbol Cycle', 'textlangle Cycle'], runCycleTextlangle241),
  cmd('audit-textcomp-left-angle-bracket-symbol-notation', 'Audit Textcomp Left Angle Bracket Symbol Notation',
    'Check math for pasted Unicode 〈, and spelled-out "textcomp left angle bracket symbol" / "left angle bracket symbol", with Jump buttons (read-only)',
    ['Unicode Textcomp Left Angle Bracket Symbol Check', 'Spelled Textcomp Left Angle Bracket Symbol Check', 'textlangle Check'], runAuditTextlangle241),
  cmd('insert-textcomp-right-angle-bracket-symbol', 'Insert Textcomp Right Angle Bracket Symbol',
    'Insert \\textrangle at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['textrangle Insert', 'Textcomp Right Angle Bracket Symbol Insert', 'textrangle Insert'], runInsertTextrangle241),
  cmd('cycle-textcomp-right-angle-bracket-symbol-at-caret', 'Cycle Textcomp Right Angle Bracket Symbol at Caret',
    'Cycle the textcomp right angle bracket symbol at the caret between \\textrangle and \\textlangle (adds \\usepackage{amssymb} when needed)',
    ['textrangle textlangle Cycle', 'Textcomp Right Angle Bracket Symbol Cycle', 'textrangle Cycle'], runCycleTextrangle241),
  cmd('audit-textcomp-right-angle-bracket-symbol-notation', 'Audit Textcomp Right Angle Bracket Symbol Notation',
    'Check math for pasted Unicode 〉, and spelled-out "textcomp right angle bracket symbol" / "right angle bracket symbol", with Jump buttons (read-only)',
    ['Unicode Textcomp Right Angle Bracket Symbol Check', 'Spelled Textcomp Right Angle Bracket Symbol Check', 'textrangle Check'], runAuditTextrangle241),
  cmd('insert-textcomp-straight-base-quote-symbol', 'Insert Textcomp Straight Base Quote Symbol',
    'Insert \\textquotestraightbase at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['textquotestraightbase Insert', 'Textcomp Straight Base Quote Symbol Insert', 'textquotestraightbase Insert'], runInsertTextquotestraightbase241),
  cmd('cycle-textcomp-straight-base-quote-symbol-at-caret', 'Cycle Textcomp Straight Base Quote Symbol at Caret',
    'Cycle the textcomp straight base quote symbol at the caret between \\textquotestraightbase and \\textquotestraightdblbase (adds \\usepackage{amssymb} when needed)',
    ['textquotestraightbase textquotestraightdblbase Cycle', 'Textcomp Straight Base Quote Symbol Cycle', 'textquotestraightbase Cycle'], runCycleTextquotestraightbase241),
  cmd('audit-textcomp-straight-base-quote-symbol-notation', 'Audit Textcomp Straight Base Quote Symbol Notation',
    'Check math for pasted Unicode ‚, and spelled-out "textcomp straight base quote symbol" / "straight base quote symbol", with Jump buttons (read-only)',
    ['Unicode Textcomp Straight Base Quote Symbol Check', 'Spelled Textcomp Straight Base Quote Symbol Check', 'textquotestraightbase Check'], runAuditTextquotestraightbase241),
]);

export const methods = {};
