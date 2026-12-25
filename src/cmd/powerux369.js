// Power-user UI/UX wave 369 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. txfonts open times symbol notation ergonomics (src/ui/txopentimes369.js)
// 2. txfonts lambda bar symbol notation ergonomics (src/ui/txlambdabar369.js)
// 3. txfonts lambda slash symbol notation ergonomics (src/ui/txlambdaslash369.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { inserttxopentimes369Edits, cycletxopentimes369Edits, opentxopentimes369Audit } from '../ui/txopentimes369.js';
import { inserttxlambdabar369Edits, cycletxlambdabar369Edits, opentxlambdabar369Audit } from '../ui/txlambdabar369.js';
import { insertTxlambdaslash369Edits, cycleTxlambdaslash369Edits, openTxlambdaslash369Audit } from '../ui/txlambdaslash369.js';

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
















// ---- 1. Txfonts Open Times Symbol --------------------

function runInserttxopentimes369(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = inserttxopentimes369Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-txfonts-open-times-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\opentimes' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycletxopentimes369(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycletxopentimes369Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a txfonts open times symbol such as \\opentimes or \\lrtimes.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-txfonts-open-times-symbol-at-caret', res.pos)) return false;
  toast(app, 'Txfonts Open Times Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAudittxopentimes369(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return opentxopentimes369Audit(app, ctx.f);
}


// ---- 2. Txfonts Lambda Bar Symbol --------------------

function runInserttxlambdabar369(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = inserttxlambdabar369Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-txfonts-lambda-bar-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\lambdabar' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycletxlambdabar369(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycletxlambdabar369Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a txfonts lambda bar symbol such as \\lambdabar or \\lambdaslash.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-txfonts-lambda-bar-symbol-at-caret', res.pos)) return false;
  toast(app, 'Txfonts Lambda Bar Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAudittxlambdabar369(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return opentxlambdabar369Audit(app, ctx.f);
}


// ---- 3. Txfonts Lambda Slash Symbol --------------------

function runInsertTxlambdaslash369(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertTxlambdaslash369Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-txfonts-lambda-slash-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\lambdaslash' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleTxlambdaslash369(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleTxlambdaslash369Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a txfonts lambda slash symbol such as \\lambdaslash or \\lambdabar.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-txfonts-lambda-slash-symbol-at-caret', res.pos)) return false;
  toast(app, 'Txfonts Lambda Slash Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditTxlambdaslash369(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openTxlambdaslash369Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-txfonts-open-times-symbol', 'Insert Txfonts Open Times Symbol',
    'Insert \\opentimes at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['opentimes Insert', 'Txfonts Open Times Symbol Insert', 'opentimes Insert'], runInserttxopentimes369),
  cmd('cycle-txfonts-open-times-symbol-at-caret', 'Cycle Txfonts Open Times Symbol at Caret',
    'Cycle the txfonts open times symbol at the caret between \\opentimes and \\lrtimes (adds \\usepackage{amssymb} when needed)',
    ['opentimes lrtimes Cycle', 'Txfonts Open Times Symbol Cycle', 'opentimes Cycle'], runCycletxopentimes369),
  cmd('audit-txfonts-open-times-symbol-notation', 'Audit Txfonts Open Times Symbol Notation',
    'Check math for pasted Unicode ✕, and spelled-out "txfonts open times symbol" / "txfonts open times", with Jump buttons (read-only)',
    ['Unicode Txfonts Open Times Symbol Check', 'Spelled Txfonts Open Times Symbol Check', 'opentimes Check'], runAudittxopentimes369),
  cmd('insert-txfonts-lambda-bar-symbol', 'Insert Txfonts Lambda Bar Symbol',
    'Insert \\lambdabar at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['lambdabar Insert', 'Txfonts Lambda Bar Symbol Insert', 'lambdabar Insert'], runInserttxlambdabar369),
  cmd('cycle-txfonts-lambda-bar-symbol-at-caret', 'Cycle Txfonts Lambda Bar Symbol at Caret',
    'Cycle the txfonts lambda bar symbol at the caret between \\lambdabar and \\lambdaslash (adds \\usepackage{amssymb} when needed)',
    ['lambdabar lambdaslash Cycle', 'Txfonts Lambda Bar Symbol Cycle', 'lambdabar Cycle'], runCycletxlambdabar369),
  cmd('audit-txfonts-lambda-bar-symbol-notation', 'Audit Txfonts Lambda Bar Symbol Notation',
    'Check math for pasted Unicode ƛ, and spelled-out "txfonts lambda bar symbol" / "txfonts lambda bar", with Jump buttons (read-only)',
    ['Unicode Txfonts Lambda Bar Symbol Check', 'Spelled Txfonts Lambda Bar Symbol Check', 'lambdabar Check'], runAudittxlambdabar369),
  cmd('insert-txfonts-lambda-slash-symbol', 'Insert Txfonts Lambda Slash Symbol',
    'Insert \\lambdaslash at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['lambdaslash Insert', 'Txfonts Lambda Slash Symbol Insert', 'lambdaslash Insert'], runInsertTxlambdaslash369),
  cmd('cycle-txfonts-lambda-slash-symbol-at-caret', 'Cycle Txfonts Lambda Slash Symbol at Caret',
    'Cycle the txfonts lambda slash symbol at the caret between \\lambdaslash and \\lambdabar (adds \\usepackage{amssymb} when needed)',
    ['lambdaslash lambdabar Cycle', 'Txfonts Lambda Slash Symbol Cycle', 'lambdaslash Cycle'], runCycleTxlambdaslash369),
  cmd('audit-txfonts-lambda-slash-symbol-notation', 'Audit Txfonts Lambda Slash Symbol Notation',
    'Check math for pasted Unicode λ, and spelled-out "txfonts lambda slash symbol" / "txfonts lambda slash", with Jump buttons (read-only)',
    ['Unicode Txfonts Lambda Slash Symbol Check', 'Spelled Txfonts Lambda Slash Symbol Check', 'lambdaslash Check'], runAuditTxlambdaslash369),
]);

export const methods = {};
