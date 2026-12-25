// Power-user UI/UX wave 219 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. manfnt star symbol notation ergonomics (src/ui/manstar219.js)
// 2. manfnt cube symbol notation ergonomics (src/ui/mancube219.js)
// 3. manfnt cone symbol notation ergonomics (src/ui/mancone219.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertManstar219Edits, cycleManstar219Edits, openManstar219Audit } from '../ui/manstar219.js';
import { insertMancube219Edits, cycleMancube219Edits, openMancube219Audit } from '../ui/mancube219.js';
import { insertMancone219Edits, cycleMancone219Edits, openMancone219Audit } from '../ui/mancone219.js';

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
















// ---- 1. Manfnt Star Symbol --------------------

function runInsertManstar219(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertManstar219Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-manfnt-star-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\manstar' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleManstar219(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleManstar219Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a manfnt star symbol such as \\manstar or \\bigstar.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-manfnt-star-symbol-at-caret', res.pos)) return false;
  toast(app, 'Manfnt Star Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditManstar219(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openManstar219Audit(app, ctx.f);
}


// ---- 2. Manfnt Cube Symbol --------------------

function runInsertMancube219(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertMancube219Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-manfnt-cube-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\mancube' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleMancube219(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleMancube219Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a manfnt cube symbol such as \\mancube or \\manimpossiblecube.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-manfnt-cube-symbol-at-caret', res.pos)) return false;
  toast(app, 'Manfnt Cube Symbol: ' + res.from + ' ◆ ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditMancube219(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openMancube219Audit(app, ctx.f);
}


// ---- 3. Manfnt Cone Symbol --------------------

function runInsertMancone219(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertMancone219Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-manfnt-cone-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\mancone' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleMancone219(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleMancone219Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a manfnt cone symbol such as \\mancone or \\triangledown.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-manfnt-cone-symbol-at-caret', res.pos)) return false;
  toast(app, 'Manfnt Cone Symbol: ' + res.from + ' ▽ ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditMancone219(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openMancone219Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-manfnt-star-symbol', 'Insert Manfnt Star Symbol',
    'Insert \\manstar at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['manstar Insert', 'Manfnt Star Symbol Insert', 'manstar Insert'], runInsertManstar219),
  cmd('cycle-manfnt-star-symbol-at-caret', 'Cycle Manfnt Star Symbol at Caret',
    'Cycle the manfnt star symbol at the caret between \\manstar and \\bigstar (adds \\usepackage{amssymb} when needed)',
    ['manstar bigstar Cycle', 'Manfnt Star Symbol Cycle', 'manstar Cycle'], runCycleManstar219),
  cmd('audit-manfnt-star-symbol-notation', 'Audit Manfnt Star Symbol Notation',
    'Check math for pasted Unicode ★, and spelled-out "manfnt star symbol" / "manfnt star", with Jump buttons (read-only)',
    ['Unicode Manfnt Star Symbol Check', 'Spelled Manfnt Star Symbol Check', 'manstar Check'], runAuditManstar219),
  cmd('insert-manfnt-cube-symbol', 'Insert Manfnt Cube Symbol',
    'Insert \\mancube at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['mancube Insert', 'Manfnt Cube Symbol Insert', 'mancube Insert'], runInsertMancube219),
  cmd('cycle-manfnt-cube-symbol-at-caret', 'Cycle Manfnt Cube Symbol at Caret',
    'Cycle the manfnt cube symbol at the caret between \\mancube and \\manimpossiblecube (adds \\usepackage{amssymb} when needed)',
    ['mancube manimpossiblecube Cycle', 'Manfnt Cube Symbol Cycle', 'mancube Cycle'], runCycleMancube219),
  cmd('audit-manfnt-cube-symbol-notation', 'Audit Manfnt Cube Symbol Notation',
    'Check math for pasted Unicode ◆, and spelled-out "manfnt cube symbol" / "manfnt cube", with Jump buttons (read-only)',
    ['Unicode Manfnt Cube Symbol Check', 'Spelled Manfnt Cube Symbol Check', 'mancube Check'], runAuditMancube219),
  cmd('insert-manfnt-cone-symbol', 'Insert Manfnt Cone Symbol',
    'Insert \\mancone at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['mancone Insert', 'Manfnt Cone Symbol Insert', 'mancone Insert'], runInsertMancone219),
  cmd('cycle-manfnt-cone-symbol-at-caret', 'Cycle Manfnt Cone Symbol at Caret',
    'Cycle the manfnt cone symbol at the caret between \\mancone and \\triangledown (adds \\usepackage{amssymb} when needed)',
    ['mancone triangledown Cycle', 'Manfnt Cone Symbol Cycle', 'mancone Cycle'], runCycleMancone219),
  cmd('audit-manfnt-cone-symbol-notation', 'Audit Manfnt Cone Symbol Notation',
    'Check math for pasted Unicode ▽, and spelled-out "manfnt cone symbol" / "manfnt cone", with Jump buttons (read-only)',
    ['Unicode Manfnt Cone Symbol Check', 'Spelled Manfnt Cone Symbol Check', 'mancone Check'], runAuditMancone219),
]);

export const methods = {};
