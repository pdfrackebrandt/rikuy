// Power-user UI/UX wave 282 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. box bar symbol notation ergonomics (src/ui/boxbar282.js)
// 2. box circle symbol notation ergonomics (src/ui/boxcircle282.js)
// 3. box slash symbol notation ergonomics (src/ui/boxslash282.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertboxbar282Edits, cycleboxbar282Edits, openboxbar282Audit } from '../ui/boxbar282.js';
import { insertboxcircle282Edits, cycleboxcircle282Edits, openboxcircle282Audit } from '../ui/boxcircle282.js';
import { insertBoxslash282Edits, cycleBoxslash282Edits, openBoxslash282Audit } from '../ui/boxslash282.js';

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
















// ---- 1. Box Bar Symbol --------------------

function runInsertboxbar282(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertboxbar282Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-box-bar-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\boxbar' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleboxbar282(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleboxbar282Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a box bar symbol such as \\boxbar or \\boxast.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-box-bar-symbol-at-caret', res.pos)) return false;
  toast(app, 'Box Bar Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditboxbar282(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openboxbar282Audit(app, ctx.f);
}


// ---- 2. Box Circle Symbol --------------------

function runInsertboxcircle282(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertboxcircle282Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-box-circle-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\boxcircle' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleboxcircle282(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleboxcircle282Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a box circle symbol such as \\boxcircle or \\boxdot.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-box-circle-symbol-at-caret', res.pos)) return false;
  toast(app, 'Box Circle Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditboxcircle282(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openboxcircle282Audit(app, ctx.f);
}


// ---- 3. Box Slash Symbol --------------------

function runInsertBoxslash282(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertBoxslash282Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-box-slash-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\boxslash' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleBoxslash282(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleBoxslash282Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a box slash symbol such as \\boxslash or \\boxbslash.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-box-slash-symbol-at-caret', res.pos)) return false;
  toast(app, 'Box Slash Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditBoxslash282(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openBoxslash282Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-box-bar-symbol', 'Insert Box Bar Symbol',
    'Insert \\boxbar at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['boxbar Insert', 'Box Bar Symbol Insert', 'boxbar Insert'], runInsertboxbar282),
  cmd('cycle-box-bar-symbol-at-caret', 'Cycle Box Bar Symbol at Caret',
    'Cycle the box bar symbol at the caret between \\boxbar and \\boxast (adds \\usepackage{amssymb} when needed)',
    ['boxbar boxast Cycle', 'Box Bar Symbol Cycle', 'boxbar Cycle'], runCycleboxbar282),
  cmd('audit-box-bar-symbol-notation', 'Audit Box Bar Symbol Notation',
    'Check math for pasted Unicode ⊟, and spelled-out "box bar symbol" / "box bar", with Jump buttons (read-only)',
    ['Unicode Box Bar Symbol Check', 'Spelled Box Bar Symbol Check', 'boxbar Check'], runAuditboxbar282),
  cmd('insert-box-circle-symbol', 'Insert Box Circle Symbol',
    'Insert \\boxcircle at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['boxcircle Insert', 'Box Circle Symbol Insert', 'boxcircle Insert'], runInsertboxcircle282),
  cmd('cycle-box-circle-symbol-at-caret', 'Cycle Box Circle Symbol at Caret',
    'Cycle the box circle symbol at the caret between \\boxcircle and \\boxdot (adds \\usepackage{amssymb} when needed)',
    ['boxcircle boxdot Cycle', 'Box Circle Symbol Cycle', 'boxcircle Cycle'], runCycleboxcircle282),
  cmd('audit-box-circle-symbol-notation', 'Audit Box Circle Symbol Notation',
    'Check math for pasted Unicode ⊚, and spelled-out "box circle symbol" / "box circle", with Jump buttons (read-only)',
    ['Unicode Box Circle Symbol Check', 'Spelled Box Circle Symbol Check', 'boxcircle Check'], runAuditboxcircle282),
  cmd('insert-box-slash-symbol', 'Insert Box Slash Symbol',
    'Insert \\boxslash at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['boxslash Insert', 'Box Slash Symbol Insert', 'boxslash Insert'], runInsertBoxslash282),
  cmd('cycle-box-slash-symbol-at-caret', 'Cycle Box Slash Symbol at Caret',
    'Cycle the box slash symbol at the caret between \\boxslash and \\boxbslash (adds \\usepackage{amssymb} when needed)',
    ['boxslash boxbslash Cycle', 'Box Slash Symbol Cycle', 'boxslash Cycle'], runCycleBoxslash282),
  cmd('audit-box-slash-symbol-notation', 'Audit Box Slash Symbol Notation',
    'Check math for pasted Unicode ⧄, and spelled-out "box slash symbol" / "box slash", with Jump buttons (read-only)',
    ['Unicode Box Slash Symbol Check', 'Spelled Box Slash Symbol Check', 'boxslash Check'], runAuditBoxslash282),
]);

export const methods = {};
