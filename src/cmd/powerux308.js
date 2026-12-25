// Power-user UI/UX wave 308 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. stmaryrd big lbag symbol notation ergonomics (src/ui/stmaryLbag308.js)
// 2. stmaryrd big rbag symbol notation ergonomics (src/ui/stmaryRbag308.js)
// 3. stmaryrd arrow not symbol notation ergonomics (src/ui/stmaryarrownot308.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertstmaryLbag308Edits, cyclestmaryLbag308Edits, openstmaryLbag308Audit } from '../ui/stmaryLbag308.js';
import { insertstmaryRbag308Edits, cyclestmaryRbag308Edits, openstmaryRbag308Audit } from '../ui/stmaryRbag308.js';
import { insertStmaryarrownot308Edits, cycleStmaryarrownot308Edits, openStmaryarrownot308Audit } from '../ui/stmaryarrownot308.js';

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
















// ---- 1. Stmaryrd Big Lbag Symbol --------------------

function runInsertstmaryLbag308(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertstmaryLbag308Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-stmaryrd-big-lbag-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\Lbag' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCyclestmaryLbag308(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cyclestmaryLbag308Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a stmaryrd big lbag symbol such as \\Lbag or \\Rbag.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-stmaryrd-big-lbag-symbol-at-caret', res.pos)) return false;
  toast(app, 'Stmaryrd Big Lbag Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditstmaryLbag308(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openstmaryLbag308Audit(app, ctx.f);
}


// ---- 2. Stmaryrd Big Rbag Symbol --------------------

function runInsertstmaryRbag308(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertstmaryRbag308Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-stmaryrd-big-rbag-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\Rbag' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCyclestmaryRbag308(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cyclestmaryRbag308Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a stmaryrd big rbag symbol such as \\Rbag or \\Lbag.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-stmaryrd-big-rbag-symbol-at-caret', res.pos)) return false;
  toast(app, 'Stmaryrd Big Rbag Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditstmaryRbag308(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openstmaryRbag308Audit(app, ctx.f);
}


// ---- 3. Stmaryrd Arrow Not Symbol --------------------

function runInsertStmaryarrownot308(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertStmaryarrownot308Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-stmaryrd-arrow-not-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\arrownot' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleStmaryarrownot308(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleStmaryarrownot308Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a stmaryrd arrow not symbol such as \\arrownot or \\Arrownot.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-stmaryrd-arrow-not-symbol-at-caret', res.pos)) return false;
  toast(app, 'Stmaryrd Arrow Not Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditStmaryarrownot308(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openStmaryarrownot308Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-stmaryrd-big-lbag-symbol', 'Insert Stmaryrd Big Lbag Symbol',
    'Insert \\Lbag at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Lbag Insert', 'Stmaryrd Big Lbag Symbol Insert', 'Lbag Insert'], runInsertstmaryLbag308),
  cmd('cycle-stmaryrd-big-lbag-symbol-at-caret', 'Cycle Stmaryrd Big Lbag Symbol at Caret',
    'Cycle the stmaryrd big lbag symbol at the caret between \\Lbag and \\Rbag (adds \\usepackage{amssymb} when needed)',
    ['Lbag Rbag Cycle', 'Stmaryrd Big Lbag Symbol Cycle', 'Lbag Cycle'], runCyclestmaryLbag308),
  cmd('audit-stmaryrd-big-lbag-symbol-notation', 'Audit Stmaryrd Big Lbag Symbol Notation',
    'Check math for pasted Unicode ⟅, and spelled-out "stmaryrd big lbag symbol" / "stmaryrd big lbag", with Jump buttons (read-only)',
    ['Unicode Stmaryrd Big Lbag Symbol Check', 'Spelled Stmaryrd Big Lbag Symbol Check', 'Lbag Check'], runAuditstmaryLbag308),
  cmd('insert-stmaryrd-big-rbag-symbol', 'Insert Stmaryrd Big Rbag Symbol',
    'Insert \\Rbag at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Rbag Insert', 'Stmaryrd Big Rbag Symbol Insert', 'Rbag Insert'], runInsertstmaryRbag308),
  cmd('cycle-stmaryrd-big-rbag-symbol-at-caret', 'Cycle Stmaryrd Big Rbag Symbol at Caret',
    'Cycle the stmaryrd big rbag symbol at the caret between \\Rbag and \\Lbag (adds \\usepackage{amssymb} when needed)',
    ['Rbag Lbag Cycle', 'Stmaryrd Big Rbag Symbol Cycle', 'Rbag Cycle'], runCyclestmaryRbag308),
  cmd('audit-stmaryrd-big-rbag-symbol-notation', 'Audit Stmaryrd Big Rbag Symbol Notation',
    'Check math for pasted Unicode ⟆, and spelled-out "stmaryrd big rbag symbol" / "stmaryrd big rbag", with Jump buttons (read-only)',
    ['Unicode Stmaryrd Big Rbag Symbol Check', 'Spelled Stmaryrd Big Rbag Symbol Check', 'Rbag Check'], runAuditstmaryRbag308),
  cmd('insert-stmaryrd-arrow-not-symbol', 'Insert Stmaryrd Arrow Not Symbol',
    'Insert \\arrownot at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['arrownot Insert', 'Stmaryrd Arrow Not Symbol Insert', 'arrownot Insert'], runInsertStmaryarrownot308),
  cmd('cycle-stmaryrd-arrow-not-symbol-at-caret', 'Cycle Stmaryrd Arrow Not Symbol at Caret',
    'Cycle the stmaryrd arrow not symbol at the caret between \\arrownot and \\Arrownot (adds \\usepackage{amssymb} when needed)',
    ['arrownot Arrownot Cycle', 'Stmaryrd Arrow Not Symbol Cycle', 'arrownot Cycle'], runCycleStmaryarrownot308),
  cmd('audit-stmaryrd-arrow-not-symbol-notation', 'Audit Stmaryrd Arrow Not Symbol Notation',
    'Check math for pasted Unicode ↚, and spelled-out "stmaryrd arrow not symbol" / "stmaryrd arrow not", with Jump buttons (read-only)',
    ['Unicode Stmaryrd Arrow Not Symbol Check', 'Spelled Stmaryrd Arrow Not Symbol Check', 'arrownot Check'], runAuditStmaryarrownot308),
]);

export const methods = {};
