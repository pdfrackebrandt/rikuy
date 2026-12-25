// Power-user UI/UX wave 360 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. txfonts multimap both symbol notation ergonomics (src/ui/txmultimapboth360.js)
// 2. txfonts multimap dot symbol notation ergonomics (src/ui/txmultimapdot360.js)
// 3. txfonts multimap dot both symbol notation ergonomics (src/ui/txmultimapdotboth360.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { inserttxmultimapboth360Edits, cycletxmultimapboth360Edits, opentxmultimapboth360Audit } from '../ui/txmultimapboth360.js';
import { inserttxmultimapdot360Edits, cycletxmultimapdot360Edits, opentxmultimapdot360Audit } from '../ui/txmultimapdot360.js';
import { insertTxmultimapdotboth360Edits, cycleTxmultimapdotboth360Edits, openTxmultimapdotboth360Audit } from '../ui/txmultimapdotboth360.js';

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
















// ---- 1. Txfonts Multimap Both Symbol --------------------

function runInserttxmultimapboth360(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = inserttxmultimapboth360Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-txfonts-multimap-both-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\multimapboth' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycletxmultimapboth360(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycletxmultimapboth360Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a txfonts multimap both symbol such as \\multimapboth or \\multimap.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-txfonts-multimap-both-symbol-at-caret', res.pos)) return false;
  toast(app, 'Txfonts Multimap Both Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAudittxmultimapboth360(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return opentxmultimapboth360Audit(app, ctx.f);
}


// ---- 2. Txfonts Multimap Dot Symbol --------------------

function runInserttxmultimapdot360(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = inserttxmultimapdot360Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-txfonts-multimap-dot-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\multimapdot' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycletxmultimapdot360(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycletxmultimapdot360Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a txfonts multimap dot symbol such as \\multimapdot or \\multimap.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-txfonts-multimap-dot-symbol-at-caret', res.pos)) return false;
  toast(app, 'Txfonts Multimap Dot Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAudittxmultimapdot360(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return opentxmultimapdot360Audit(app, ctx.f);
}


// ---- 3. Txfonts Multimap Dot Both Symbol --------------------

function runInsertTxmultimapdotboth360(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertTxmultimapdotboth360Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-txfonts-multimap-dot-both-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\multimapdotboth' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleTxmultimapdotboth360(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleTxmultimapdotboth360Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a txfonts multimap dot both symbol such as \\multimapdotboth or \\multimapboth.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-txfonts-multimap-dot-both-symbol-at-caret', res.pos)) return false;
  toast(app, 'Txfonts Multimap Dot Both Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditTxmultimapdotboth360(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openTxmultimapdotboth360Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-txfonts-multimap-both-symbol', 'Insert Txfonts Multimap Both Symbol',
    'Insert \\multimapboth at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['multimapboth Insert', 'Txfonts Multimap Both Symbol Insert', 'multimapboth Insert'], runInserttxmultimapboth360),
  cmd('cycle-txfonts-multimap-both-symbol-at-caret', 'Cycle Txfonts Multimap Both Symbol at Caret',
    'Cycle the txfonts multimap both symbol at the caret between \\multimapboth and \\multimap (adds \\usepackage{amssymb} when needed)',
    ['multimapboth multimap Cycle', 'Txfonts Multimap Both Symbol Cycle', 'multimapboth Cycle'], runCycletxmultimapboth360),
  cmd('audit-txfonts-multimap-both-symbol-notation', 'Audit Txfonts Multimap Both Symbol Notation',
    'Check math for pasted Unicode ⧟, and spelled-out "txfonts multimap both symbol" / "txfonts multimap both", with Jump buttons (read-only)',
    ['Unicode Txfonts Multimap Both Symbol Check', 'Spelled Txfonts Multimap Both Symbol Check', 'multimapboth Check'], runAudittxmultimapboth360),
  cmd('insert-txfonts-multimap-dot-symbol', 'Insert Txfonts Multimap Dot Symbol',
    'Insert \\multimapdot at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['multimapdot Insert', 'Txfonts Multimap Dot Symbol Insert', 'multimapdot Insert'], runInserttxmultimapdot360),
  cmd('cycle-txfonts-multimap-dot-symbol-at-caret', 'Cycle Txfonts Multimap Dot Symbol at Caret',
    'Cycle the txfonts multimap dot symbol at the caret between \\multimapdot and \\multimap (adds \\usepackage{amssymb} when needed)',
    ['multimapdot multimap Cycle', 'Txfonts Multimap Dot Symbol Cycle', 'multimapdot Cycle'], runCycletxmultimapdot360),
  cmd('audit-txfonts-multimap-dot-symbol-notation', 'Audit Txfonts Multimap Dot Symbol Notation',
    'Check math for pasted Unicode ⟜, and spelled-out "txfonts multimap dot symbol" / "txfonts multimap dot", with Jump buttons (read-only)',
    ['Unicode Txfonts Multimap Dot Symbol Check', 'Spelled Txfonts Multimap Dot Symbol Check', 'multimapdot Check'], runAudittxmultimapdot360),
  cmd('insert-txfonts-multimap-dot-both-symbol', 'Insert Txfonts Multimap Dot Both Symbol',
    'Insert \\multimapdotboth at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['multimapdotboth Insert', 'Txfonts Multimap Dot Both Symbol Insert', 'multimapdotboth Insert'], runInsertTxmultimapdotboth360),
  cmd('cycle-txfonts-multimap-dot-both-symbol-at-caret', 'Cycle Txfonts Multimap Dot Both Symbol at Caret',
    'Cycle the txfonts multimap dot both symbol at the caret between \\multimapdotboth and \\multimapboth (adds \\usepackage{amssymb} when needed)',
    ['multimapdotboth multimapboth Cycle', 'Txfonts Multimap Dot Both Symbol Cycle', 'multimapdotboth Cycle'], runCycleTxmultimapdotboth360),
  cmd('audit-txfonts-multimap-dot-both-symbol-notation', 'Audit Txfonts Multimap Dot Both Symbol Notation',
    'Check math for pasted Unicode ⧟, and spelled-out "txfonts multimap dot both symbol" / "txfonts multimap dot both", with Jump buttons (read-only)',
    ['Unicode Txfonts Multimap Dot Both Symbol Check', 'Spelled Txfonts Multimap Dot Both Symbol Check', 'multimapdotboth Check'], runAuditTxmultimapdotboth360),
]);

export const methods = {};
