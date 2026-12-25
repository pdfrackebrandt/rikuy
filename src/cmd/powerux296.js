// Power-user UI/UX wave 296 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. stmaryrd short down arrow symbol notation ergonomics (src/ui/stmaryshortdownarrow296.js)
// 2. stmaryrd var big circ symbol notation ergonomics (src/ui/stmaryvarbigcirc296.js)
// 3. stmaryrd var curly vee symbol notation ergonomics (src/ui/stmaryvarcurlyvee296.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertstmaryshortdownarrow296Edits, cyclestmaryshortdownarrow296Edits, openstmaryshortdownarrow296Audit } from '../ui/stmaryshortdownarrow296.js';
import { insertstmaryvarbigcirc296Edits, cyclestmaryvarbigcirc296Edits, openstmaryvarbigcirc296Audit } from '../ui/stmaryvarbigcirc296.js';
import { insertStmaryvarcurlyvee296Edits, cycleStmaryvarcurlyvee296Edits, openStmaryvarcurlyvee296Audit } from '../ui/stmaryvarcurlyvee296.js';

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
















// ---- 1. Stmaryrd Short Down Arrow Symbol --------------------

function runInsertstmaryshortdownarrow296(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertstmaryshortdownarrow296Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-stmaryrd-short-down-arrow-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\shortdownarrow' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCyclestmaryshortdownarrow296(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cyclestmaryshortdownarrow296Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a stmaryrd short down arrow symbol such as \\shortdownarrow or \\shortuparrow.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-stmaryrd-short-down-arrow-symbol-at-caret', res.pos)) return false;
  toast(app, 'Stmaryrd Short Down Arrow Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditstmaryshortdownarrow296(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openstmaryshortdownarrow296Audit(app, ctx.f);
}


// ---- 2. Stmaryrd Var Big Circ Symbol --------------------

function runInsertstmaryvarbigcirc296(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertstmaryvarbigcirc296Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-stmaryrd-var-big-circ-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\varbigcirc' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCyclestmaryvarbigcirc296(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cyclestmaryvarbigcirc296Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a stmaryrd var big circ symbol such as \\varbigcirc or \\bigcirc.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-stmaryrd-var-big-circ-symbol-at-caret', res.pos)) return false;
  toast(app, 'Stmaryrd Var Big Circ Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditstmaryvarbigcirc296(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openstmaryvarbigcirc296Audit(app, ctx.f);
}


// ---- 3. Stmaryrd Var Curly Vee Symbol --------------------

function runInsertStmaryvarcurlyvee296(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertStmaryvarcurlyvee296Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-stmaryrd-var-curly-vee-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\varcurlyvee' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleStmaryvarcurlyvee296(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleStmaryvarcurlyvee296Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a stmaryrd var curly vee symbol such as \\varcurlyvee or \\varcurlywedge.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-stmaryrd-var-curly-vee-symbol-at-caret', res.pos)) return false;
  toast(app, 'Stmaryrd Var Curly Vee Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditStmaryvarcurlyvee296(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openStmaryvarcurlyvee296Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-stmaryrd-short-down-arrow-symbol', 'Insert Stmaryrd Short Down Arrow Symbol',
    'Insert \\shortdownarrow at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['shortdownarrow Insert', 'Stmaryrd Short Down Arrow Symbol Insert', 'shortdownarrow Insert'], runInsertstmaryshortdownarrow296),
  cmd('cycle-stmaryrd-short-down-arrow-symbol-at-caret', 'Cycle Stmaryrd Short Down Arrow Symbol at Caret',
    'Cycle the stmaryrd short down arrow symbol at the caret between \\shortdownarrow and \\shortuparrow (adds \\usepackage{amssymb} when needed)',
    ['shortdownarrow shortuparrow Cycle', 'Stmaryrd Short Down Arrow Symbol Cycle', 'shortdownarrow Cycle'], runCyclestmaryshortdownarrow296),
  cmd('audit-stmaryrd-short-down-arrow-symbol-notation', 'Audit Stmaryrd Short Down Arrow Symbol Notation',
    'Check math for pasted Unicode ↓, and spelled-out "stmaryrd short down arrow symbol" / "stmaryrd short down arrow", with Jump buttons (read-only)',
    ['Unicode Stmaryrd Short Down Arrow Symbol Check', 'Spelled Stmaryrd Short Down Arrow Symbol Check', 'shortdownarrow Check'], runAuditstmaryshortdownarrow296),
  cmd('insert-stmaryrd-var-big-circ-symbol', 'Insert Stmaryrd Var Big Circ Symbol',
    'Insert \\varbigcirc at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['varbigcirc Insert', 'Stmaryrd Var Big Circ Symbol Insert', 'varbigcirc Insert'], runInsertstmaryvarbigcirc296),
  cmd('cycle-stmaryrd-var-big-circ-symbol-at-caret', 'Cycle Stmaryrd Var Big Circ Symbol at Caret',
    'Cycle the stmaryrd var big circ symbol at the caret between \\varbigcirc and \\bigcirc (adds \\usepackage{amssymb} when needed)',
    ['varbigcirc bigcirc Cycle', 'Stmaryrd Var Big Circ Symbol Cycle', 'varbigcirc Cycle'], runCyclestmaryvarbigcirc296),
  cmd('audit-stmaryrd-var-big-circ-symbol-notation', 'Audit Stmaryrd Var Big Circ Symbol Notation',
    'Check math for pasted Unicode ◯, and spelled-out "stmaryrd var big circ symbol" / "stmaryrd var big circ", with Jump buttons (read-only)',
    ['Unicode Stmaryrd Var Big Circ Symbol Check', 'Spelled Stmaryrd Var Big Circ Symbol Check', 'varbigcirc Check'], runAuditstmaryvarbigcirc296),
  cmd('insert-stmaryrd-var-curly-vee-symbol', 'Insert Stmaryrd Var Curly Vee Symbol',
    'Insert \\varcurlyvee at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['varcurlyvee Insert', 'Stmaryrd Var Curly Vee Symbol Insert', 'varcurlyvee Insert'], runInsertStmaryvarcurlyvee296),
  cmd('cycle-stmaryrd-var-curly-vee-symbol-at-caret', 'Cycle Stmaryrd Var Curly Vee Symbol at Caret',
    'Cycle the stmaryrd var curly vee symbol at the caret between \\varcurlyvee and \\varcurlywedge (adds \\usepackage{amssymb} when needed)',
    ['varcurlyvee varcurlywedge Cycle', 'Stmaryrd Var Curly Vee Symbol Cycle', 'varcurlyvee Cycle'], runCycleStmaryvarcurlyvee296),
  cmd('audit-stmaryrd-var-curly-vee-symbol-notation', 'Audit Stmaryrd Var Curly Vee Symbol Notation',
    'Check math for pasted Unicode ⋎, and spelled-out "stmaryrd var curly vee symbol" / "stmaryrd var curly vee", with Jump buttons (read-only)',
    ['Unicode Stmaryrd Var Curly Vee Symbol Check', 'Spelled Stmaryrd Var Curly Vee Symbol Check', 'varcurlyvee Check'], runAuditStmaryvarcurlyvee296),
]);

export const methods = {};
