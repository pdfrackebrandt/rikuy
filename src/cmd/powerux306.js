// Power-user UI/UX wave 306 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. stmaryrd left arrow triangle symbol notation ergonomics (src/ui/stmaryleftarrowtriangle306.js)
// 2. stmaryrd right arrow triangle symbol notation ergonomics (src/ui/stmaryrightarrowtriangle306.js)
// 3. stmaryrd left right arrow triangle symbol notation ergonomics (src/ui/stmaryleftrightarrowtriangle306.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertstmaryleftarrowtriangle306Edits, cyclestmaryleftarrowtriangle306Edits, openstmaryleftarrowtriangle306Audit } from '../ui/stmaryleftarrowtriangle306.js';
import { insertstmaryrightarrowtriangle306Edits, cyclestmaryrightarrowtriangle306Edits, openstmaryrightarrowtriangle306Audit } from '../ui/stmaryrightarrowtriangle306.js';
import { insertStmaryleftrightarrowtriangle306Edits, cycleStmaryleftrightarrowtriangle306Edits, openStmaryleftrightarrowtriangle306Audit } from '../ui/stmaryleftrightarrowtriangle306.js';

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
















// ---- 1. Stmaryrd Left Arrow Triangle Symbol --------------------

function runInsertstmaryleftarrowtriangle306(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertstmaryleftarrowtriangle306Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-stmaryrd-left-arrow-triangle-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\leftarrowtriangle' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCyclestmaryleftarrowtriangle306(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cyclestmaryleftarrowtriangle306Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a stmaryrd left arrow triangle symbol such as \\leftarrowtriangle or \\rightarrowtriangle.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-stmaryrd-left-arrow-triangle-symbol-at-caret', res.pos)) return false;
  toast(app, 'Stmaryrd Left Arrow Triangle Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditstmaryleftarrowtriangle306(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openstmaryleftarrowtriangle306Audit(app, ctx.f);
}


// ---- 2. Stmaryrd Right Arrow Triangle Symbol --------------------

function runInsertstmaryrightarrowtriangle306(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertstmaryrightarrowtriangle306Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-stmaryrd-right-arrow-triangle-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\rightarrowtriangle' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCyclestmaryrightarrowtriangle306(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cyclestmaryrightarrowtriangle306Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a stmaryrd right arrow triangle symbol such as \\rightarrowtriangle or \\leftarrowtriangle.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-stmaryrd-right-arrow-triangle-symbol-at-caret', res.pos)) return false;
  toast(app, 'Stmaryrd Right Arrow Triangle Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditstmaryrightarrowtriangle306(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openstmaryrightarrowtriangle306Audit(app, ctx.f);
}


// ---- 3. Stmaryrd Left Right Arrow Triangle Symbol --------------------

function runInsertStmaryleftrightarrowtriangle306(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertStmaryleftrightarrowtriangle306Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-stmaryrd-left-right-arrow-triangle-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\leftrightarrowtriangle' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleStmaryleftrightarrowtriangle306(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleStmaryleftrightarrowtriangle306Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a stmaryrd left right arrow triangle symbol such as \\leftrightarrowtriangle or \\leftarrowtriangle.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-stmaryrd-left-right-arrow-triangle-symbol-at-caret', res.pos)) return false;
  toast(app, 'Stmaryrd Left Right Arrow Triangle Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditStmaryleftrightarrowtriangle306(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openStmaryleftrightarrowtriangle306Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-stmaryrd-left-arrow-triangle-symbol', 'Insert Stmaryrd Left Arrow Triangle Symbol',
    'Insert \\leftarrowtriangle at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['leftarrowtriangle Insert', 'Stmaryrd Left Arrow Triangle Symbol Insert', 'leftarrowtriangle Insert'], runInsertstmaryleftarrowtriangle306),
  cmd('cycle-stmaryrd-left-arrow-triangle-symbol-at-caret', 'Cycle Stmaryrd Left Arrow Triangle Symbol at Caret',
    'Cycle the stmaryrd left arrow triangle symbol at the caret between \\leftarrowtriangle and \\rightarrowtriangle (adds \\usepackage{amssymb} when needed)',
    ['leftarrowtriangle rightarrowtriangle Cycle', 'Stmaryrd Left Arrow Triangle Symbol Cycle', 'leftarrowtriangle Cycle'], runCyclestmaryleftarrowtriangle306),
  cmd('audit-stmaryrd-left-arrow-triangle-symbol-notation', 'Audit Stmaryrd Left Arrow Triangle Symbol Notation',
    'Check math for pasted Unicode ⇽, and spelled-out "stmaryrd left arrow triangle symbol" / "stmaryrd left arrow triangle", with Jump buttons (read-only)',
    ['Unicode Stmaryrd Left Arrow Triangle Symbol Check', 'Spelled Stmaryrd Left Arrow Triangle Symbol Check', 'leftarrowtriangle Check'], runAuditstmaryleftarrowtriangle306),
  cmd('insert-stmaryrd-right-arrow-triangle-symbol', 'Insert Stmaryrd Right Arrow Triangle Symbol',
    'Insert \\rightarrowtriangle at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['rightarrowtriangle Insert', 'Stmaryrd Right Arrow Triangle Symbol Insert', 'rightarrowtriangle Insert'], runInsertstmaryrightarrowtriangle306),
  cmd('cycle-stmaryrd-right-arrow-triangle-symbol-at-caret', 'Cycle Stmaryrd Right Arrow Triangle Symbol at Caret',
    'Cycle the stmaryrd right arrow triangle symbol at the caret between \\rightarrowtriangle and \\leftarrowtriangle (adds \\usepackage{amssymb} when needed)',
    ['rightarrowtriangle leftarrowtriangle Cycle', 'Stmaryrd Right Arrow Triangle Symbol Cycle', 'rightarrowtriangle Cycle'], runCyclestmaryrightarrowtriangle306),
  cmd('audit-stmaryrd-right-arrow-triangle-symbol-notation', 'Audit Stmaryrd Right Arrow Triangle Symbol Notation',
    'Check math for pasted Unicode ⇾, and spelled-out "stmaryrd right arrow triangle symbol" / "stmaryrd right arrow triangle", with Jump buttons (read-only)',
    ['Unicode Stmaryrd Right Arrow Triangle Symbol Check', 'Spelled Stmaryrd Right Arrow Triangle Symbol Check', 'rightarrowtriangle Check'], runAuditstmaryrightarrowtriangle306),
  cmd('insert-stmaryrd-left-right-arrow-triangle-symbol', 'Insert Stmaryrd Left Right Arrow Triangle Symbol',
    'Insert \\leftrightarrowtriangle at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['leftrightarrowtriangle Insert', 'Stmaryrd Left Right Arrow Triangle Symbol Insert', 'leftrightarrowtriangle Insert'], runInsertStmaryleftrightarrowtriangle306),
  cmd('cycle-stmaryrd-left-right-arrow-triangle-symbol-at-caret', 'Cycle Stmaryrd Left Right Arrow Triangle Symbol at Caret',
    'Cycle the stmaryrd left right arrow triangle symbol at the caret between \\leftrightarrowtriangle and \\leftarrowtriangle (adds \\usepackage{amssymb} when needed)',
    ['leftrightarrowtriangle leftarrowtriangle Cycle', 'Stmaryrd Left Right Arrow Triangle Symbol Cycle', 'leftrightarrowtriangle Cycle'], runCycleStmaryleftrightarrowtriangle306),
  cmd('audit-stmaryrd-left-right-arrow-triangle-symbol-notation', 'Audit Stmaryrd Left Right Arrow Triangle Symbol Notation',
    'Check math for pasted Unicode ⇿, and spelled-out "stmaryrd left right arrow triangle symbol" / "stmaryrd left right arrow triangle", with Jump buttons (read-only)',
    ['Unicode Stmaryrd Left Right Arrow Triangle Symbol Check', 'Spelled Stmaryrd Left Right Arrow Triangle Symbol Check', 'leftrightarrowtriangle Check'], runAuditStmaryleftrightarrowtriangle306),
]);

export const methods = {};
