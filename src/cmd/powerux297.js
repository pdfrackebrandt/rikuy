// Power-user UI/UX wave 297 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. stmaryrd var curly wedge symbol notation ergonomics (src/ui/stmaryvarcurlywedge297.js)
// 2. stmaryrd in plus symbol notation ergonomics (src/ui/stmaryinplus297.js)
// 3. stmaryrd ni plus symbol notation ergonomics (src/ui/stmaryniplus297.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertstmaryvarcurlywedge297Edits, cyclestmaryvarcurlywedge297Edits, openstmaryvarcurlywedge297Audit } from '../ui/stmaryvarcurlywedge297.js';
import { insertstmaryinplus297Edits, cyclestmaryinplus297Edits, openstmaryinplus297Audit } from '../ui/stmaryinplus297.js';
import { insertStmaryniplus297Edits, cycleStmaryniplus297Edits, openStmaryniplus297Audit } from '../ui/stmaryniplus297.js';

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
















// ---- 1. Stmaryrd Var Curly Wedge Symbol --------------------

function runInsertstmaryvarcurlywedge297(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertstmaryvarcurlywedge297Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-stmaryrd-var-curly-wedge-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\varcurlywedge' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCyclestmaryvarcurlywedge297(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cyclestmaryvarcurlywedge297Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a stmaryrd var curly wedge symbol such as \\varcurlywedge or \\varcurlyvee.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-stmaryrd-var-curly-wedge-symbol-at-caret', res.pos)) return false;
  toast(app, 'Stmaryrd Var Curly Wedge Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditstmaryvarcurlywedge297(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openstmaryvarcurlywedge297Audit(app, ctx.f);
}


// ---- 2. Stmaryrd In Plus Symbol --------------------

function runInsertstmaryinplus297(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertstmaryinplus297Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-stmaryrd-in-plus-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\inplus' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCyclestmaryinplus297(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cyclestmaryinplus297Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a stmaryrd in plus symbol such as \\inplus or \\niplus.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-stmaryrd-in-plus-symbol-at-caret', res.pos)) return false;
  toast(app, 'Stmaryrd In Plus Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditstmaryinplus297(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openstmaryinplus297Audit(app, ctx.f);
}


// ---- 3. Stmaryrd Ni Plus Symbol --------------------

function runInsertStmaryniplus297(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertStmaryniplus297Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-stmaryrd-ni-plus-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\niplus' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleStmaryniplus297(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleStmaryniplus297Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a stmaryrd ni plus symbol such as \\niplus or \\inplus.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-stmaryrd-ni-plus-symbol-at-caret', res.pos)) return false;
  toast(app, 'Stmaryrd Ni Plus Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditStmaryniplus297(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openStmaryniplus297Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-stmaryrd-var-curly-wedge-symbol', 'Insert Stmaryrd Var Curly Wedge Symbol',
    'Insert \\varcurlywedge at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['varcurlywedge Insert', 'Stmaryrd Var Curly Wedge Symbol Insert', 'varcurlywedge Insert'], runInsertstmaryvarcurlywedge297),
  cmd('cycle-stmaryrd-var-curly-wedge-symbol-at-caret', 'Cycle Stmaryrd Var Curly Wedge Symbol at Caret',
    'Cycle the stmaryrd var curly wedge symbol at the caret between \\varcurlywedge and \\varcurlyvee (adds \\usepackage{amssymb} when needed)',
    ['varcurlywedge varcurlyvee Cycle', 'Stmaryrd Var Curly Wedge Symbol Cycle', 'varcurlywedge Cycle'], runCyclestmaryvarcurlywedge297),
  cmd('audit-stmaryrd-var-curly-wedge-symbol-notation', 'Audit Stmaryrd Var Curly Wedge Symbol Notation',
    'Check math for pasted Unicode ⋏, and spelled-out "stmaryrd var curly wedge symbol" / "stmaryrd var curly wedge", with Jump buttons (read-only)',
    ['Unicode Stmaryrd Var Curly Wedge Symbol Check', 'Spelled Stmaryrd Var Curly Wedge Symbol Check', 'varcurlywedge Check'], runAuditstmaryvarcurlywedge297),
  cmd('insert-stmaryrd-in-plus-symbol', 'Insert Stmaryrd In Plus Symbol',
    'Insert \\inplus at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['inplus Insert', 'Stmaryrd In Plus Symbol Insert', 'inplus Insert'], runInsertstmaryinplus297),
  cmd('cycle-stmaryrd-in-plus-symbol-at-caret', 'Cycle Stmaryrd In Plus Symbol at Caret',
    'Cycle the stmaryrd in plus symbol at the caret between \\inplus and \\niplus (adds \\usepackage{amssymb} when needed)',
    ['inplus niplus Cycle', 'Stmaryrd In Plus Symbol Cycle', 'inplus Cycle'], runCyclestmaryinplus297),
  cmd('audit-stmaryrd-in-plus-symbol-notation', 'Audit Stmaryrd In Plus Symbol Notation',
    'Check math for pasted Unicode ⋴, and spelled-out "stmaryrd in plus symbol" / "stmaryrd in plus", with Jump buttons (read-only)',
    ['Unicode Stmaryrd In Plus Symbol Check', 'Spelled Stmaryrd In Plus Symbol Check', 'inplus Check'], runAuditstmaryinplus297),
  cmd('insert-stmaryrd-ni-plus-symbol', 'Insert Stmaryrd Ni Plus Symbol',
    'Insert \\niplus at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['niplus Insert', 'Stmaryrd Ni Plus Symbol Insert', 'niplus Insert'], runInsertStmaryniplus297),
  cmd('cycle-stmaryrd-ni-plus-symbol-at-caret', 'Cycle Stmaryrd Ni Plus Symbol at Caret',
    'Cycle the stmaryrd ni plus symbol at the caret between \\niplus and \\inplus (adds \\usepackage{amssymb} when needed)',
    ['niplus inplus Cycle', 'Stmaryrd Ni Plus Symbol Cycle', 'niplus Cycle'], runCycleStmaryniplus297),
  cmd('audit-stmaryrd-ni-plus-symbol-notation', 'Audit Stmaryrd Ni Plus Symbol Notation',
    'Check math for pasted Unicode ⋵, and spelled-out "stmaryrd ni plus symbol" / "stmaryrd ni plus", with Jump buttons (read-only)',
    ['Unicode Stmaryrd Ni Plus Symbol Check', 'Spelled Stmaryrd Ni Plus Symbol Check', 'niplus Check'], runAuditStmaryniplus297),
]);

export const methods = {};
