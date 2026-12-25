// Power-user UI/UX wave 361 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. txfonts multimap dot both a symbol notation ergonomics (src/ui/txmultimapdotbotha361.js)
// 2. txfonts multimap dot both b symbol notation ergonomics (src/ui/txmultimapdotbothb361.js)
// 3. txfonts multimap inverse symbol notation ergonomics (src/ui/txmultimapinv361.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { inserttxmultimapdotbotha361Edits, cycletxmultimapdotbotha361Edits, opentxmultimapdotbotha361Audit } from '../ui/txmultimapdotbotha361.js';
import { inserttxmultimapdotbothb361Edits, cycletxmultimapdotbothb361Edits, opentxmultimapdotbothb361Audit } from '../ui/txmultimapdotbothb361.js';
import { insertTxmultimapinv361Edits, cycleTxmultimapinv361Edits, openTxmultimapinv361Audit } from '../ui/txmultimapinv361.js';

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
















// ---- 1. Txfonts Multimap Dot Both A Symbol --------------------

function runInserttxmultimapdotbotha361(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = inserttxmultimapdotbotha361Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-txfonts-multimap-dot-both-a-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\multimapdotbothA' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycletxmultimapdotbotha361(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycletxmultimapdotbotha361Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a txfonts multimap dot both a symbol such as \\multimapdotbothA or \\multimapdotbothB.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-txfonts-multimap-dot-both-a-symbol-at-caret', res.pos)) return false;
  toast(app, 'Txfonts Multimap Dot Both A Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAudittxmultimapdotbotha361(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return opentxmultimapdotbotha361Audit(app, ctx.f);
}


// ---- 2. Txfonts Multimap Dot Both B Symbol --------------------

function runInserttxmultimapdotbothb361(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = inserttxmultimapdotbothb361Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-txfonts-multimap-dot-both-b-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\multimapdotbothB' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycletxmultimapdotbothb361(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycletxmultimapdotbothb361Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a txfonts multimap dot both b symbol such as \\multimapdotbothB or \\multimapdotbothA.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-txfonts-multimap-dot-both-b-symbol-at-caret', res.pos)) return false;
  toast(app, 'Txfonts Multimap Dot Both B Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAudittxmultimapdotbothb361(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return opentxmultimapdotbothb361Audit(app, ctx.f);
}


// ---- 3. Txfonts Multimap Inverse Symbol --------------------

function runInsertTxmultimapinv361(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertTxmultimapinv361Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-txfonts-multimap-inverse-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\multimapinv' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleTxmultimapinv361(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleTxmultimapinv361Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a txfonts multimap inverse symbol such as \\multimapinv or \\multimap.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-txfonts-multimap-inverse-symbol-at-caret', res.pos)) return false;
  toast(app, 'Txfonts Multimap Inverse Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditTxmultimapinv361(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openTxmultimapinv361Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-txfonts-multimap-dot-both-a-symbol', 'Insert Txfonts Multimap Dot Both A Symbol',
    'Insert \\multimapdotbothA at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['multimapdotbothA Insert', 'Txfonts Multimap Dot Both A Symbol Insert', 'multimapdotbothA Insert'], runInserttxmultimapdotbotha361),
  cmd('cycle-txfonts-multimap-dot-both-a-symbol-at-caret', 'Cycle Txfonts Multimap Dot Both A Symbol at Caret',
    'Cycle the txfonts multimap dot both a symbol at the caret between \\multimapdotbothA and \\multimapdotbothB (adds \\usepackage{amssymb} when needed)',
    ['multimapdotbothA multimapdotbothB Cycle', 'Txfonts Multimap Dot Both A Symbol Cycle', 'multimapdotbothA Cycle'], runCycletxmultimapdotbotha361),
  cmd('audit-txfonts-multimap-dot-both-a-symbol-notation', 'Audit Txfonts Multimap Dot Both A Symbol Notation',
    'Check math for pasted Unicode ⧟, and spelled-out "txfonts multimap dot both a symbol" / "txfonts multimap dot both a", with Jump buttons (read-only)',
    ['Unicode Txfonts Multimap Dot Both A Symbol Check', 'Spelled Txfonts Multimap Dot Both A Symbol Check', 'multimapdotbothA Check'], runAudittxmultimapdotbotha361),
  cmd('insert-txfonts-multimap-dot-both-b-symbol', 'Insert Txfonts Multimap Dot Both B Symbol',
    'Insert \\multimapdotbothB at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['multimapdotbothB Insert', 'Txfonts Multimap Dot Both B Symbol Insert', 'multimapdotbothB Insert'], runInserttxmultimapdotbothb361),
  cmd('cycle-txfonts-multimap-dot-both-b-symbol-at-caret', 'Cycle Txfonts Multimap Dot Both B Symbol at Caret',
    'Cycle the txfonts multimap dot both b symbol at the caret between \\multimapdotbothB and \\multimapdotbothA (adds \\usepackage{amssymb} when needed)',
    ['multimapdotbothB multimapdotbothA Cycle', 'Txfonts Multimap Dot Both B Symbol Cycle', 'multimapdotbothB Cycle'], runCycletxmultimapdotbothb361),
  cmd('audit-txfonts-multimap-dot-both-b-symbol-notation', 'Audit Txfonts Multimap Dot Both B Symbol Notation',
    'Check math for pasted Unicode ⧟, and spelled-out "txfonts multimap dot both b symbol" / "txfonts multimap dot both b", with Jump buttons (read-only)',
    ['Unicode Txfonts Multimap Dot Both B Symbol Check', 'Spelled Txfonts Multimap Dot Both B Symbol Check', 'multimapdotbothB Check'], runAudittxmultimapdotbothb361),
  cmd('insert-txfonts-multimap-inverse-symbol', 'Insert Txfonts Multimap Inverse Symbol',
    'Insert \\multimapinv at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['multimapinv Insert', 'Txfonts Multimap Inverse Symbol Insert', 'multimapinv Insert'], runInsertTxmultimapinv361),
  cmd('cycle-txfonts-multimap-inverse-symbol-at-caret', 'Cycle Txfonts Multimap Inverse Symbol at Caret',
    'Cycle the txfonts multimap inverse symbol at the caret between \\multimapinv and \\multimap (adds \\usepackage{amssymb} when needed)',
    ['multimapinv multimap Cycle', 'Txfonts Multimap Inverse Symbol Cycle', 'multimapinv Cycle'], runCycleTxmultimapinv361),
  cmd('audit-txfonts-multimap-inverse-symbol-notation', 'Audit Txfonts Multimap Inverse Symbol Notation',
    'Check math for pasted Unicode ⟜, and spelled-out "txfonts multimap inverse symbol" / "txfonts multimap inverse", with Jump buttons (read-only)',
    ['Unicode Txfonts Multimap Inverse Symbol Check', 'Spelled Txfonts Multimap Inverse Symbol Check', 'multimapinv Check'], runAuditTxmultimapinv361),
]);

export const methods = {};
