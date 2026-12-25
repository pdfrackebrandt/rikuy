// Power-user UI/UX wave 350 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. trsym vertical transform symbol notation ergonomics (src/ui/trsymtransformvert350.js)
// 2. trsym inverse vertical transform symbol notation ergonomics (src/ui/trsyminverstransformvert350.js)
// 3. txfonts variant blackboard bold k symbol notation ergonomics (src/ui/txfvarbbbk350.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { inserttrsymtransformvert350Edits, cycletrsymtransformvert350Edits, opentrsymtransformvert350Audit } from '../ui/trsymtransformvert350.js';
import { inserttrsyminverstransformvert350Edits, cycletrsyminverstransformvert350Edits, opentrsyminverstransformvert350Audit } from '../ui/trsyminverstransformvert350.js';
import { insertTxfvarbbbk350Edits, cycleTxfvarbbbk350Edits, openTxfvarbbbk350Audit } from '../ui/txfvarbbbk350.js';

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
















// ---- 1. Trsym Vertical Transform Symbol --------------------

function runInserttrsymtransformvert350(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = inserttrsymtransformvert350Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-trsym-vertical-transform-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\TransformVert' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycletrsymtransformvert350(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycletrsymtransformvert350Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a trsym vertical transform symbol such as \\TransformVert or \\InversTransformVert.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-trsym-vertical-transform-symbol-at-caret', res.pos)) return false;
  toast(app, 'Trsym Vertical Transform Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAudittrsymtransformvert350(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return opentrsymtransformvert350Audit(app, ctx.f);
}


// ---- 2. Trsym Inverse Vertical Transform Symbol --------------------

function runInserttrsyminverstransformvert350(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = inserttrsyminverstransformvert350Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-trsym-inverse-vertical-transform-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\InversTransformVert' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycletrsyminverstransformvert350(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycletrsyminverstransformvert350Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a trsym inverse vertical transform symbol such as \\InversTransformVert or \\TransformVert.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-trsym-inverse-vertical-transform-symbol-at-caret', res.pos)) return false;
  toast(app, 'Trsym Inverse Vertical Transform Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAudittrsyminverstransformvert350(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return opentrsyminverstransformvert350Audit(app, ctx.f);
}


// ---- 3. Txfonts Variant Blackboard Bold K Symbol --------------------

function runInsertTxfvarbbbk350(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertTxfvarbbbk350Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-txfonts-variant-blackboard-bold-k-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\varBbbk' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleTxfvarbbbk350(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleTxfvarbbbk350Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a txfonts variant blackboard bold k symbol such as \\varBbbk or \\Bbbk.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-txfonts-variant-blackboard-bold-k-symbol-at-caret', res.pos)) return false;
  toast(app, 'Txfonts Variant Blackboard Bold K Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditTxfvarbbbk350(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openTxfvarbbbk350Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-trsym-vertical-transform-symbol', 'Insert Trsym Vertical Transform Symbol',
    'Insert \\TransformVert at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['TransformVert Insert', 'Trsym Vertical Transform Symbol Insert', 'TransformVert Insert'], runInserttrsymtransformvert350),
  cmd('cycle-trsym-vertical-transform-symbol-at-caret', 'Cycle Trsym Vertical Transform Symbol at Caret',
    'Cycle the trsym vertical transform symbol at the caret between \\TransformVert and \\InversTransformVert (adds \\usepackage{amssymb} when needed)',
    ['TransformVert InversTransformVert Cycle', 'Trsym Vertical Transform Symbol Cycle', 'TransformVert Cycle'], runCycletrsymtransformvert350),
  cmd('audit-trsym-vertical-transform-symbol-notation', 'Audit Trsym Vertical Transform Symbol Notation',
    'Check math for pasted Unicode ↓, and spelled-out "trsym vertical transform symbol" / "trsym vertical transform", with Jump buttons (read-only)',
    ['Unicode Trsym Vertical Transform Symbol Check', 'Spelled Trsym Vertical Transform Symbol Check', 'TransformVert Check'], runAudittrsymtransformvert350),
  cmd('insert-trsym-inverse-vertical-transform-symbol', 'Insert Trsym Inverse Vertical Transform Symbol',
    'Insert \\InversTransformVert at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['InversTransformVert Insert', 'Trsym Inverse Vertical Transform Symbol Insert', 'InversTransformVert Insert'], runInserttrsyminverstransformvert350),
  cmd('cycle-trsym-inverse-vertical-transform-symbol-at-caret', 'Cycle Trsym Inverse Vertical Transform Symbol at Caret',
    'Cycle the trsym inverse vertical transform symbol at the caret between \\InversTransformVert and \\TransformVert (adds \\usepackage{amssymb} when needed)',
    ['InversTransformVert TransformVert Cycle', 'Trsym Inverse Vertical Transform Symbol Cycle', 'InversTransformVert Cycle'], runCycletrsyminverstransformvert350),
  cmd('audit-trsym-inverse-vertical-transform-symbol-notation', 'Audit Trsym Inverse Vertical Transform Symbol Notation',
    'Check math for pasted Unicode ↑, and spelled-out "trsym inverse vertical transform symbol" / "trsym inverse vertical transform", with Jump buttons (read-only)',
    ['Unicode Trsym Inverse Vertical Transform Symbol Check', 'Spelled Trsym Inverse Vertical Transform Symbol Check', 'InversTransformVert Check'], runAudittrsyminverstransformvert350),
  cmd('insert-txfonts-variant-blackboard-bold-k-symbol', 'Insert Txfonts Variant Blackboard Bold K Symbol',
    'Insert \\varBbbk at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['varBbbk Insert', 'Txfonts Variant Blackboard Bold K Symbol Insert', 'varBbbk Insert'], runInsertTxfvarbbbk350),
  cmd('cycle-txfonts-variant-blackboard-bold-k-symbol-at-caret', 'Cycle Txfonts Variant Blackboard Bold K Symbol at Caret',
    'Cycle the txfonts variant blackboard bold k symbol at the caret between \\varBbbk and \\Bbbk (adds \\usepackage{amssymb} when needed)',
    ['varBbbk Bbbk Cycle', 'Txfonts Variant Blackboard Bold K Symbol Cycle', 'varBbbk Cycle'], runCycleTxfvarbbbk350),
  cmd('audit-txfonts-variant-blackboard-bold-k-symbol-notation', 'Audit Txfonts Variant Blackboard Bold K Symbol Notation',
    'Check math for pasted Unicode 𝕜, and spelled-out "txfonts variant blackboard bold k symbol" / "txfonts variant blackboard bold k", with Jump buttons (read-only)',
    ['Unicode Txfonts Variant Blackboard Bold K Symbol Check', 'Spelled Txfonts Variant Blackboard Bold K Symbol Check', 'varBbbk Check'], runAuditTxfvarbbbk350),
]);

export const methods = {};
