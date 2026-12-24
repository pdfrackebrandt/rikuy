// Power-user UI/UX wave 118 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. Approximately equal relation notation ergonomics (src/ui/approxeq118.js)
// 2. Big star symbol notation ergonomics (src/ui/bigstar118.js)
// 3. Big circle symbol notation ergonomics (src/ui/bigcirc118.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertApproxeq118Edits, cycleApproxeq118Edits, openApproxeq118Audit } from '../ui/approxeq118.js';
import { insertBigstar118Edits, cycleBigstar118Edits, openBigstar118Audit } from '../ui/bigstar118.js';
import { insertBigcirc118Edits, cycleBigcirc118Edits, openBigcirc118Audit } from '../ui/bigcirc118.js';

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



// ---- 1. Approximately Equal Relation --------------------

function runInsertApproxeq118(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertApproxeq118Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-approximately-equal-relation', null, res.sel)) return false;
  toast(app, 'Inserted \\approxeq' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleApproxeq118(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleApproxeq118Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on an approximately equal relation such as \\approxeq or \\approx.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-approximately-equal-relation-at-caret', res.pos)) return false;
  toast(app, 'Approximately Equal: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditApproxeq118(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openApproxeq118Audit(app, ctx.f);
}


// ---- 2. Big Star Symbol --------------------

function runInsertBigstar118(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertBigstar118Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-big-star-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\bigstar' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleBigstar118(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleBigstar118Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a big star symbol such as \\bigstar or \\star.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-big-star-symbol-at-caret', res.pos)) return false;
  toast(app, 'Big Star: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditBigstar118(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openBigstar118Audit(app, ctx.f);
}


// ---- 3. Big Circle Symbol --------------------

function runInsertBigcirc118(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertBigcirc118Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-big-circle-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\bigcirc' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleBigcirc118(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleBigcirc118Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a big circle symbol such as \\bigcirc or \\circ.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-big-circle-symbol-at-caret', res.pos)) return false;
  toast(app, 'Big Circle: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditBigcirc118(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openBigcirc118Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-approximately-equal-relation', 'Insert Approximately Equal Relation',
    'Insert \\approxeq at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Approxeq Insert', 'Approximately Equal Insert', 'Approx Equal Insert'], runInsertApproxeq118),
  cmd('cycle-approximately-equal-relation-at-caret', 'Cycle Approximately Equal Relation at Caret',
    'Cycle the approximately equal relation at the caret between \\approxeq and \\approx (adds \\usepackage{amssymb} when needed)',
    ['Approxeq Approx Cycle', 'Approximately Equal Cycle', 'Approx Equal Cycle'], runCycleApproxeq118),
  cmd('audit-approximately-equal-relation-notation', 'Audit Approximately Equal Relation Notation',
    'Check math for pasted Unicode ≊, and spelled-out "approxeq" / "approximately equal" / "approx equal", with Jump buttons (read-only)',
    ['Unicode Approximately Equal Check', 'Spelled Approximately Equal Check', 'Approxeq Check'], runAuditApproxeq118),
  cmd('insert-big-star-symbol', 'Insert Big Star Symbol',
    'Insert \\bigstar at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Big Star Insert', 'Bigstar Insert', 'Black Star Insert'], runInsertBigstar118),
  cmd('cycle-big-star-symbol-at-caret', 'Cycle Big Star Symbol at Caret',
    'Cycle the big star symbol at the caret between \\bigstar and \\star (adds \\usepackage{amssymb} when needed)',
    ['Big Star Star Cycle', 'Star Bigstar Cycle', 'Black Star Cycle'], runCycleBigstar118),
  cmd('audit-big-star-symbol-notation', 'Audit Big Star Symbol Notation',
    'Check math for pasted Unicode ★, and spelled-out "bigstar" / "big star" / "black star", with Jump buttons (read-only)',
    ['Unicode Big Star Check', 'Spelled Big Star Check', 'Black Star Check'], runAuditBigstar118),
  cmd('insert-big-circle-symbol', 'Insert Big Circle Symbol',
    'Insert \\bigcirc at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Big Circle Insert', 'Bigcirc Insert', 'Large Circle Insert'], runInsertBigcirc118),
  cmd('cycle-big-circle-symbol-at-caret', 'Cycle Big Circle Symbol at Caret',
    'Cycle the big circle symbol at the caret between \\bigcirc and \\circ (adds \\usepackage{amssymb} when needed)',
    ['Big Circle Circ Cycle', 'Circ Bigcirc Cycle', 'Large Circle Cycle'], runCycleBigcirc118),
  cmd('audit-big-circle-symbol-notation', 'Audit Big Circle Symbol Notation',
    'Check math for pasted Unicode ○ / ◯, and spelled-out "bigcirc" / "big circle" / "big circ", with Jump buttons (read-only)',
    ['Unicode Big Circle Check', 'Spelled Big Circle Check', 'Large Circle Check'], runAuditBigcirc118),
]);

export const methods = {};
