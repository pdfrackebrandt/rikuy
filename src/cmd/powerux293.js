// Power-user UI/UX wave 293 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. stmaryrd vartimes symbol notation ergonomics (src/ui/stmaryvartimes293.js)
// 2. stmaryrd fat slash symbol notation ergonomics (src/ui/stmaryfatslash293.js)
// 3. stmaryrd left slice symbol notation ergonomics (src/ui/stmaryleftslice293.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertstmaryvartimes293Edits, cyclestmaryvartimes293Edits, openstmaryvartimes293Audit } from '../ui/stmaryvartimes293.js';
import { insertstmaryfatslash293Edits, cyclestmaryfatslash293Edits, openstmaryfatslash293Audit } from '../ui/stmaryfatslash293.js';
import { insertStmaryleftslice293Edits, cycleStmaryleftslice293Edits, openStmaryleftslice293Audit } from '../ui/stmaryleftslice293.js';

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
















// ---- 1. Stmaryrd Vartimes Symbol --------------------

function runInsertstmaryvartimes293(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertstmaryvartimes293Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-stmaryrd-vartimes-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\vartimes' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCyclestmaryvartimes293(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cyclestmaryvartimes293Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a stmaryrd vartimes symbol such as \\vartimes or \\ltimes.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-stmaryrd-vartimes-symbol-at-caret', res.pos)) return false;
  toast(app, 'Stmaryrd Vartimes Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditstmaryvartimes293(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openstmaryvartimes293Audit(app, ctx.f);
}


// ---- 2. Stmaryrd Fat Slash Symbol --------------------

function runInsertstmaryfatslash293(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertstmaryfatslash293Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-stmaryrd-fat-slash-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\fatslash' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCyclestmaryfatslash293(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cyclestmaryfatslash293Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a stmaryrd fat slash symbol such as \\fatslash or \\fatbslash.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-stmaryrd-fat-slash-symbol-at-caret', res.pos)) return false;
  toast(app, 'Stmaryrd Fat Slash Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditstmaryfatslash293(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openstmaryfatslash293Audit(app, ctx.f);
}


// ---- 3. Stmaryrd Left Slice Symbol --------------------

function runInsertStmaryleftslice293(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertStmaryleftslice293Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-stmaryrd-left-slice-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\leftslice' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleStmaryleftslice293(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleStmaryleftslice293Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a stmaryrd left slice symbol such as \\leftslice or \\rightslice.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-stmaryrd-left-slice-symbol-at-caret', res.pos)) return false;
  toast(app, 'Stmaryrd Left Slice Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditStmaryleftslice293(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openStmaryleftslice293Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-stmaryrd-vartimes-symbol', 'Insert Stmaryrd Vartimes Symbol',
    'Insert \\vartimes at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['vartimes Insert', 'Stmaryrd Vartimes Symbol Insert', 'vartimes Insert'], runInsertstmaryvartimes293),
  cmd('cycle-stmaryrd-vartimes-symbol-at-caret', 'Cycle Stmaryrd Vartimes Symbol at Caret',
    'Cycle the stmaryrd vartimes symbol at the caret between \\vartimes and \\ltimes (adds \\usepackage{amssymb} when needed)',
    ['vartimes ltimes Cycle', 'Stmaryrd Vartimes Symbol Cycle', 'vartimes Cycle'], runCyclestmaryvartimes293),
  cmd('audit-stmaryrd-vartimes-symbol-notation', 'Audit Stmaryrd Vartimes Symbol Notation',
    'Check math for pasted Unicode ⋉, and spelled-out "stmaryrd vartimes symbol" / "stmaryrd vartimes", with Jump buttons (read-only)',
    ['Unicode Stmaryrd Vartimes Symbol Check', 'Spelled Stmaryrd Vartimes Symbol Check', 'vartimes Check'], runAuditstmaryvartimes293),
  cmd('insert-stmaryrd-fat-slash-symbol', 'Insert Stmaryrd Fat Slash Symbol',
    'Insert \\fatslash at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['fatslash Insert', 'Stmaryrd Fat Slash Symbol Insert', 'fatslash Insert'], runInsertstmaryfatslash293),
  cmd('cycle-stmaryrd-fat-slash-symbol-at-caret', 'Cycle Stmaryrd Fat Slash Symbol at Caret',
    'Cycle the stmaryrd fat slash symbol at the caret between \\fatslash and \\fatbslash (adds \\usepackage{amssymb} when needed)',
    ['fatslash fatbslash Cycle', 'Stmaryrd Fat Slash Symbol Cycle', 'fatslash Cycle'], runCyclestmaryfatslash293),
  cmd('audit-stmaryrd-fat-slash-symbol-notation', 'Audit Stmaryrd Fat Slash Symbol Notation',
    'Check math for pasted Unicode ∕, and spelled-out "stmaryrd fat slash symbol" / "stmaryrd fat slash", with Jump buttons (read-only)',
    ['Unicode Stmaryrd Fat Slash Symbol Check', 'Spelled Stmaryrd Fat Slash Symbol Check', 'fatslash Check'], runAuditstmaryfatslash293),
  cmd('insert-stmaryrd-left-slice-symbol', 'Insert Stmaryrd Left Slice Symbol',
    'Insert \\leftslice at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['leftslice Insert', 'Stmaryrd Left Slice Symbol Insert', 'leftslice Insert'], runInsertStmaryleftslice293),
  cmd('cycle-stmaryrd-left-slice-symbol-at-caret', 'Cycle Stmaryrd Left Slice Symbol at Caret',
    'Cycle the stmaryrd left slice symbol at the caret between \\leftslice and \\rightslice (adds \\usepackage{amssymb} when needed)',
    ['leftslice rightslice Cycle', 'Stmaryrd Left Slice Symbol Cycle', 'leftslice Cycle'], runCycleStmaryleftslice293),
  cmd('audit-stmaryrd-left-slice-symbol-notation', 'Audit Stmaryrd Left Slice Symbol Notation',
    'Check math for pasted Unicode ⪦, and spelled-out "stmaryrd left slice symbol" / "stmaryrd left slice", with Jump buttons (read-only)',
    ['Unicode Stmaryrd Left Slice Symbol Check', 'Spelled Stmaryrd Left Slice Symbol Check', 'leftslice Check'], runAuditStmaryleftslice293),
]);

export const methods = {};
