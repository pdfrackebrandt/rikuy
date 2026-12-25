// Power-user UI/UX wave 379 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. txfonts equals double colon symbol notation ergonomics (src/ui/txEqqcolon379.js)
// 2. txfonts double colon dash symbol notation ergonomics (src/ui/txColoneq379.js)
// 3. txfonts dash double colon symbol notation ergonomics (src/ui/txEqcolon379.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { inserttxEqqcolon379Edits, cycletxEqqcolon379Edits, opentxEqqcolon379Audit } from '../ui/txEqqcolon379.js';
import { inserttxColoneq379Edits, cycletxColoneq379Edits, opentxColoneq379Audit } from '../ui/txColoneq379.js';
import { insertTxEqcolon379Edits, cycleTxEqcolon379Edits, openTxEqcolon379Audit } from '../ui/txEqcolon379.js';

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
















// ---- 1. Txfonts Equals Double Colon Symbol --------------------

function runInserttxEqqcolon379(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = inserttxEqqcolon379Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-txfonts-equals-double-colon-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\Eqqcolon' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycletxEqqcolon379(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycletxEqqcolon379Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a txfonts equals double colon symbol such as \\Eqqcolon or \\eqqcolon.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-txfonts-equals-double-colon-symbol-at-caret', res.pos)) return false;
  toast(app, 'Txfonts Equals Double Colon Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAudittxEqqcolon379(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return opentxEqqcolon379Audit(app, ctx.f);
}


// ---- 2. Txfonts Double Colon Dash Symbol --------------------

function runInserttxColoneq379(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = inserttxColoneq379Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-txfonts-double-colon-dash-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\Coloneq' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycletxColoneq379(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycletxColoneq379Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a txfonts double colon dash symbol such as \\Coloneq or \\coloneq.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-txfonts-double-colon-dash-symbol-at-caret', res.pos)) return false;
  toast(app, 'Txfonts Double Colon Dash Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAudittxColoneq379(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return opentxColoneq379Audit(app, ctx.f);
}


// ---- 3. Txfonts Dash Double Colon Symbol --------------------

function runInsertTxEqcolon379(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertTxEqcolon379Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-txfonts-dash-double-colon-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\Eqcolon' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleTxEqcolon379(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleTxEqcolon379Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a txfonts dash double colon symbol such as \\Eqcolon or \\eqcolon.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-txfonts-dash-double-colon-symbol-at-caret', res.pos)) return false;
  toast(app, 'Txfonts Dash Double Colon Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditTxEqcolon379(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openTxEqcolon379Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-txfonts-equals-double-colon-symbol', 'Insert Txfonts Equals Double Colon Symbol',
    'Insert \\Eqqcolon at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Eqqcolon Insert', 'Txfonts Equals Double Colon Symbol Insert', 'Eqqcolon Insert'], runInserttxEqqcolon379),
  cmd('cycle-txfonts-equals-double-colon-symbol-at-caret', 'Cycle Txfonts Equals Double Colon Symbol at Caret',
    'Cycle the txfonts equals double colon symbol at the caret between \\Eqqcolon and \\eqqcolon (adds \\usepackage{amssymb} when needed)',
    ['Eqqcolon eqqcolon Cycle', 'Txfonts Equals Double Colon Symbol Cycle', 'Eqqcolon Cycle'], runCycletxEqqcolon379),
  cmd('audit-txfonts-equals-double-colon-symbol-notation', 'Audit Txfonts Equals Double Colon Symbol Notation',
    'Check math for pasted Unicode =∷, and spelled-out "txfonts equals double colon symbol" / "txfonts equals double colon", with Jump buttons (read-only)',
    ['Unicode Txfonts Equals Double Colon Symbol Check', 'Spelled Txfonts Equals Double Colon Symbol Check', 'Eqqcolon Check'], runAudittxEqqcolon379),
  cmd('insert-txfonts-double-colon-dash-symbol', 'Insert Txfonts Double Colon Dash Symbol',
    'Insert \\Coloneq at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Coloneq Insert', 'Txfonts Double Colon Dash Symbol Insert', 'Coloneq Insert'], runInserttxColoneq379),
  cmd('cycle-txfonts-double-colon-dash-symbol-at-caret', 'Cycle Txfonts Double Colon Dash Symbol at Caret',
    'Cycle the txfonts double colon dash symbol at the caret between \\Coloneq and \\coloneq (adds \\usepackage{amssymb} when needed)',
    ['Coloneq coloneq Cycle', 'Txfonts Double Colon Dash Symbol Cycle', 'Coloneq Cycle'], runCycletxColoneq379),
  cmd('audit-txfonts-double-colon-dash-symbol-notation', 'Audit Txfonts Double Colon Dash Symbol Notation',
    'Check math for pasted Unicode ∷−, and spelled-out "txfonts double colon dash symbol" / "txfonts double colon dash", with Jump buttons (read-only)',
    ['Unicode Txfonts Double Colon Dash Symbol Check', 'Spelled Txfonts Double Colon Dash Symbol Check', 'Coloneq Check'], runAudittxColoneq379),
  cmd('insert-txfonts-dash-double-colon-symbol', 'Insert Txfonts Dash Double Colon Symbol',
    'Insert \\Eqcolon at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Eqcolon Insert', 'Txfonts Dash Double Colon Symbol Insert', 'Eqcolon Insert'], runInsertTxEqcolon379),
  cmd('cycle-txfonts-dash-double-colon-symbol-at-caret', 'Cycle Txfonts Dash Double Colon Symbol at Caret',
    'Cycle the txfonts dash double colon symbol at the caret between \\Eqcolon and \\eqcolon (adds \\usepackage{amssymb} when needed)',
    ['Eqcolon eqcolon Cycle', 'Txfonts Dash Double Colon Symbol Cycle', 'Eqcolon Cycle'], runCycleTxEqcolon379),
  cmd('audit-txfonts-dash-double-colon-symbol-notation', 'Audit Txfonts Dash Double Colon Symbol Notation',
    'Check math for pasted Unicode −∷, and spelled-out "txfonts dash double colon symbol" / "txfonts dash double colon", with Jump buttons (read-only)',
    ['Unicode Txfonts Dash Double Colon Symbol Check', 'Spelled Txfonts Dash Double Colon Symbol Check', 'Eqcolon Check'], runAuditTxEqcolon379),
]);

export const methods = {};
