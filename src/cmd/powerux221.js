// Power-user UI/UX wave 221 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. manfnt quarter circle symbol notation ergonomics (src/ui/manquartercircle221.js)
// 2. manfnt filled quarter circle symbol notation ergonomics (src/ui/manfilledquartercircle221.js)
// 3. manfnt quadrifolium symbol notation ergonomics (src/ui/manquadrifolium221.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertManquartercircle221Edits, cycleManquartercircle221Edits, openManquartercircle221Audit } from '../ui/manquartercircle221.js';
import { insertManfilledquartercircle221Edits, cycleManfilledquartercircle221Edits, openManfilledquartercircle221Audit } from '../ui/manfilledquartercircle221.js';
import { insertManquadrifolium221Edits, cycleManquadrifolium221Edits, openManquadrifolium221Audit } from '../ui/manquadrifolium221.js';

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
















// ---- 1. Manfnt Quarter Circle Symbol --------------------

function runInsertManquartercircle221(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertManquartercircle221Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-manfnt-quarter-circle-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\manquartercircle' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleManquartercircle221(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleManquartercircle221Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a manfnt quarter circle symbol such as \\manquartercircle or \\manrotatedquartercircle.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-manfnt-quarter-circle-symbol-at-caret', res.pos)) return false;
  toast(app, 'Manfnt Quarter Circle Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditManquartercircle221(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openManquartercircle221Audit(app, ctx.f);
}


// ---- 2. Manfnt Filled Quarter Circle Symbol --------------------

function runInsertManfilledquartercircle221(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertManfilledquartercircle221Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-manfnt-filled-quarter-circle-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\manfilledquartercircle' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleManfilledquartercircle221(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleManfilledquartercircle221Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a manfnt filled quarter circle symbol such as \\manfilledquartercircle or \\manquartercircle.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-manfnt-filled-quarter-circle-symbol-at-caret', res.pos)) return false;
  toast(app, 'Manfnt Filled Quarter Circle Symbol: ' + res.from + ' ◕ ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditManfilledquartercircle221(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openManfilledquartercircle221Audit(app, ctx.f);
}


// ---- 3. Manfnt Quadrifolium Symbol --------------------

function runInsertManquadrifolium221(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertManquadrifolium221Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-manfnt-quadrifolium-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\manquadrifolium' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleManquadrifolium221(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleManquadrifolium221Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a manfnt quadrifolium symbol such as \\manquadrifolium or \\manrotatedquadrifolium.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-manfnt-quadrifolium-symbol-at-caret', res.pos)) return false;
  toast(app, 'Manfnt Quadrifolium Symbol: ' + res.from + ' ❖ ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditManquadrifolium221(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openManquadrifolium221Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-manfnt-quarter-circle-symbol', 'Insert Manfnt Quarter Circle Symbol',
    'Insert \\manquartercircle at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['manquartercircle Insert', 'Manfnt Quarter Circle Symbol Insert', 'manquartercircle Insert'], runInsertManquartercircle221),
  cmd('cycle-manfnt-quarter-circle-symbol-at-caret', 'Cycle Manfnt Quarter Circle Symbol at Caret',
    'Cycle the manfnt quarter circle symbol at the caret between \\manquartercircle and \\manrotatedquartercircle (adds \\usepackage{amssymb} when needed)',
    ['manquartercircle manrotatedquartercircle Cycle', 'Manfnt Quarter Circle Symbol Cycle', 'manquartercircle Cycle'], runCycleManquartercircle221),
  cmd('audit-manfnt-quarter-circle-symbol-notation', 'Audit Manfnt Quarter Circle Symbol Notation',
    'Check math for pasted Unicode ◔, and spelled-out "manfnt quarter circle symbol" / "manfnt quarter circle", with Jump buttons (read-only)',
    ['Unicode Manfnt Quarter Circle Symbol Check', 'Spelled Manfnt Quarter Circle Symbol Check', 'manquartercircle Check'], runAuditManquartercircle221),
  cmd('insert-manfnt-filled-quarter-circle-symbol', 'Insert Manfnt Filled Quarter Circle Symbol',
    'Insert \\manfilledquartercircle at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['manfilledquartercircle Insert', 'Manfnt Filled Quarter Circle Symbol Insert', 'manfilledquartercircle Insert'], runInsertManfilledquartercircle221),
  cmd('cycle-manfnt-filled-quarter-circle-symbol-at-caret', 'Cycle Manfnt Filled Quarter Circle Symbol at Caret',
    'Cycle the manfnt filled quarter circle symbol at the caret between \\manfilledquartercircle and \\manquartercircle (adds \\usepackage{amssymb} when needed)',
    ['manfilledquartercircle manquartercircle Cycle', 'Manfnt Filled Quarter Circle Symbol Cycle', 'manfilledquartercircle Cycle'], runCycleManfilledquartercircle221),
  cmd('audit-manfnt-filled-quarter-circle-symbol-notation', 'Audit Manfnt Filled Quarter Circle Symbol Notation',
    'Check math for pasted Unicode ◕, and spelled-out "manfnt filled quarter circle symbol" / "manfnt filled quarter circle", with Jump buttons (read-only)',
    ['Unicode Manfnt Filled Quarter Circle Symbol Check', 'Spelled Manfnt Filled Quarter Circle Symbol Check', 'manfilledquartercircle Check'], runAuditManfilledquartercircle221),
  cmd('insert-manfnt-quadrifolium-symbol', 'Insert Manfnt Quadrifolium Symbol',
    'Insert \\manquadrifolium at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['manquadrifolium Insert', 'Manfnt Quadrifolium Symbol Insert', 'manquadrifolium Insert'], runInsertManquadrifolium221),
  cmd('cycle-manfnt-quadrifolium-symbol-at-caret', 'Cycle Manfnt Quadrifolium Symbol at Caret',
    'Cycle the manfnt quadrifolium symbol at the caret between \\manquadrifolium and \\manrotatedquadrifolium (adds \\usepackage{amssymb} when needed)',
    ['manquadrifolium manrotatedquadrifolium Cycle', 'Manfnt Quadrifolium Symbol Cycle', 'manquadrifolium Cycle'], runCycleManquadrifolium221),
  cmd('audit-manfnt-quadrifolium-symbol-notation', 'Audit Manfnt Quadrifolium Symbol Notation',
    'Check math for pasted Unicode ❖, and spelled-out "manfnt quadrifolium symbol" / "manfnt quadrifolium", with Jump buttons (read-only)',
    ['Unicode Manfnt Quadrifolium Symbol Check', 'Spelled Manfnt Quadrifolium Symbol Check', 'manquadrifolium Check'], runAuditManquadrifolium221),
]);

export const methods = {};
