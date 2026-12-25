// Power-user UI/UX wave 281 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. box ast symbol notation ergonomics (src/ui/boxast281.js)
// 2. big interleave symbol notation ergonomics (src/ui/biginterleave281.js)
// 3. big n plus symbol notation ergonomics (src/ui/bignplus281.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertboxast281Edits, cycleboxast281Edits, openboxast281Audit } from '../ui/boxast281.js';
import { insertbiginterleave281Edits, cyclebiginterleave281Edits, openbiginterleave281Audit } from '../ui/biginterleave281.js';
import { insertBignplus281Edits, cycleBignplus281Edits, openBignplus281Audit } from '../ui/bignplus281.js';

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
















// ---- 1. Box Ast Symbol --------------------

function runInsertboxast281(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertboxast281Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-box-ast-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\boxast' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleboxast281(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleboxast281Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a box ast symbol such as \\boxast or \\boxbar.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-box-ast-symbol-at-caret', res.pos)) return false;
  toast(app, 'Box Ast Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditboxast281(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openboxast281Audit(app, ctx.f);
}


// ---- 2. Big Interleave Symbol --------------------

function runInsertbiginterleave281(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertbiginterleave281Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-big-interleave-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\biginterleave' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCyclebiginterleave281(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cyclebiginterleave281Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a big interleave symbol such as \\biginterleave or \\bigparallel.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-big-interleave-symbol-at-caret', res.pos)) return false;
  toast(app, 'Big Interleave Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditbiginterleave281(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openbiginterleave281Audit(app, ctx.f);
}


// ---- 3. Big N Plus Symbol --------------------

function runInsertBignplus281(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertBignplus281Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-big-n-plus-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\bignplus' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleBignplus281(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleBignplus281Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a big n plus symbol such as \\bignplus or \\biguplus.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-big-n-plus-symbol-at-caret', res.pos)) return false;
  toast(app, 'Big N Plus Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditBignplus281(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openBignplus281Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-box-ast-symbol', 'Insert Box Ast Symbol',
    'Insert \\boxast at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['boxast Insert', 'Box Ast Symbol Insert', 'boxast Insert'], runInsertboxast281),
  cmd('cycle-box-ast-symbol-at-caret', 'Cycle Box Ast Symbol at Caret',
    'Cycle the box ast symbol at the caret between \\boxast and \\boxbar (adds \\usepackage{amssymb} when needed)',
    ['boxast boxbar Cycle', 'Box Ast Symbol Cycle', 'boxast Cycle'], runCycleboxast281),
  cmd('audit-box-ast-symbol-notation', 'Audit Box Ast Symbol Notation',
    'Check math for pasted Unicode ⊠, and spelled-out "box ast symbol" / "box ast", with Jump buttons (read-only)',
    ['Unicode Box Ast Symbol Check', 'Spelled Box Ast Symbol Check', 'boxast Check'], runAuditboxast281),
  cmd('insert-big-interleave-symbol', 'Insert Big Interleave Symbol',
    'Insert \\biginterleave at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['biginterleave Insert', 'Big Interleave Symbol Insert', 'biginterleave Insert'], runInsertbiginterleave281),
  cmd('cycle-big-interleave-symbol-at-caret', 'Cycle Big Interleave Symbol at Caret',
    'Cycle the big interleave symbol at the caret between \\biginterleave and \\bigparallel (adds \\usepackage{amssymb} when needed)',
    ['biginterleave bigparallel Cycle', 'Big Interleave Symbol Cycle', 'biginterleave Cycle'], runCyclebiginterleave281),
  cmd('audit-big-interleave-symbol-notation', 'Audit Big Interleave Symbol Notation',
    'Check math for pasted Unicode ⫴, and spelled-out "big interleave symbol" / "big interleave", with Jump buttons (read-only)',
    ['Unicode Big Interleave Symbol Check', 'Spelled Big Interleave Symbol Check', 'biginterleave Check'], runAuditbiginterleave281),
  cmd('insert-big-n-plus-symbol', 'Insert Big N Plus Symbol',
    'Insert \\bignplus at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['bignplus Insert', 'Big N Plus Symbol Insert', 'bignplus Insert'], runInsertBignplus281),
  cmd('cycle-big-n-plus-symbol-at-caret', 'Cycle Big N Plus Symbol at Caret',
    'Cycle the big n plus symbol at the caret between \\bignplus and \\biguplus (adds \\usepackage{amssymb} when needed)',
    ['bignplus biguplus Cycle', 'Big N Plus Symbol Cycle', 'bignplus Cycle'], runCycleBignplus281),
  cmd('audit-big-n-plus-symbol-notation', 'Audit Big N Plus Symbol Notation',
    'Check math for pasted Unicode ⨊, and spelled-out "big n plus symbol" / "big n plus", with Jump buttons (read-only)',
    ['Unicode Big N Plus Symbol Check', 'Spelled Big N Plus Symbol Check', 'bignplus Check'], runAuditBignplus281),
]);

export const methods = {};
